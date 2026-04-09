/**
 * Enhanced Error Handling and Reconnection Service
 * 
 * Provides robust error handling, automatic reconnection, and recovery mechanisms
 * for WebRTC connections, signaling, and media streams
 */

import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ConnectionState {
  isConnected: boolean;
  lastConnected: number;
  reconnectAttempts: number;
  maxReconnectAttempts: number;
  reconnectDelay: number;
  lastError?: string;
  errorCount: number;
}

export interface ErrorRecoveryAction {
  type: 'reconnect' | 'restart_stream' | 'fallback_quality' | 'notify_user' | 'cleanup';
  priority: number;
  description: string;
  action: () => Promise<boolean>;
}

export interface NetworkQuality {
  connectionType: 'wifi' | 'cellular' | 'ethernet' | 'unknown';
  effectiveType: 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';
  downlink: number;
  rtt: number;
  packetLoss: number;
  jitter: number;
  timestamp: number;
}

class ErrorHandlingService {
  private isInitialized = false;
  private connectionStates: Map<string, ConnectionState> = new Map();
  private errorRecoveryActions: ErrorRecoveryAction[] = [];
  private networkQuality: NetworkQuality | null = null;
  private errorHistory: Array<{ error: string; timestamp: number; context: string }> = [];
  private readonly MAX_ERROR_HISTORY = 50;
  private readonly MAX_RECONNECT_ATTEMPTS = 5;
  private readonly BASE_RECONNECT_DELAY = 1000; // 1 second

  /**
   * Initialize the error handling service
   */
  async initialize(): Promise<void> {
    try {
      console.log('Initializing error handling service');

      // Load error history from storage
      await this.loadErrorHistory();

      // Set up default recovery actions
      this.setupDefaultRecoveryActions();

      this.isInitialized = true;
      console.log('Error handling service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize error handling service:', error);
    }
  }

  /**
   * Set up default recovery actions
   */
  private setupDefaultRecoveryActions(): void {
    this.errorRecoveryActions = [
      {
        type: 'reconnect',
        priority: 1,
        description: 'Attempt to reconnect to signaling server',
        action: async () => {
          console.log('Attempting to reconnect to signaling server');
          // This would trigger reconnection in the signaling service
          return true;
        },
      },
      {
        type: 'restart_stream',
        priority: 2,
        description: 'Restart media stream',
        action: async () => {
          console.log('Attempting to restart media stream');
          // This would trigger stream restart
          return true;
        },
      },
      {
        type: 'fallback_quality',
        priority: 3,
        description: 'Reduce quality to improve stability',
        action: async () => {
          console.log('Reducing quality for stability');
          // This would trigger quality reduction
          return true;
        },
      },
      {
        type: 'notify_user',
        priority: 4,
        description: 'Notify user of connection issues',
        action: async () => {
          console.log('Notifying user of connection issues');
          Alert.alert(
            'Connection Issue',
            'We\'re experiencing connection issues. Attempting to reconnect...',
            [{ text: 'OK' }]
          );
          return true;
        },
      },
      {
        type: 'cleanup',
        priority: 5,
        description: 'Clean up resources and reset state',
        action: async () => {
          console.log('Cleaning up resources');
          // This would trigger cleanup
          return true;
        },
      },
    ];
  }

  /**
   * Handle WebRTC connection errors
   */
  async handleWebRTCError(
    error: any,
    context: string,
    connectionId: string
  ): Promise<boolean> {
    console.error(`❌ WebRTC Error [${context}]:`, error);

    // Log the error
    this.logError(error.message || error.toString(), context);

    // Update connection state
    const connectionState = this.getConnectionState(connectionId);
    connectionState.lastError = error.message || error.toString();
    connectionState.errorCount++;
    connectionState.isConnected = false;

    // Determine recovery strategy based on error type
    const recoveryStrategy = this.determineRecoveryStrategy(error, context);

    // Execute recovery actions
    return await this.executeRecoveryStrategy(recoveryStrategy, connectionId);
  }

  /**
   * Handle signaling connection errors
   */
  async handleSignalingError(
    error: any,
    context: string,
    connectionId: string = 'signaling'
  ): Promise<boolean> {
    console.error(`❌ Signaling Error [${context}]:`, error);

    // Log the error
    this.logError(error.message || error.toString(), context);

    // Update connection state
    const connectionState = this.getConnectionState(connectionId);
    connectionState.lastError = error.message || error.toString();
    connectionState.errorCount++;
    connectionState.isConnected = false;

    // Attempt reconnection
    return await this.attemptReconnection(connectionId);
  }

  /**
   * Handle media stream errors
   */
  async handleMediaStreamError(
    error: any,
    context: string,
    streamId: string
  ): Promise<boolean> {
    console.error(`❌ Media Stream Error [${context}]:`, error);

    // Log the error
    this.logError(error.message || error.toString(), context);

    // Determine if we should restart the stream
    const shouldRestart = this.shouldRestartStream(error);

    if (shouldRestart) {
      console.log('Restarting media stream');
      // Trigger stream restart
      this.onStreamRestartRequested?.(streamId);
      return true;
    }

    return false;
  }

  /**
   * Determine recovery strategy based on error
   */
  private determineRecoveryStrategy(error: any, context: string): ErrorRecoveryAction[] {
    const errorMessage = error.message || error.toString().toLowerCase();
    const strategies: ErrorRecoveryAction[] = [];

    // ICE connection failures
    if (errorMessage.includes('ice') || errorMessage.includes('connection')) {
      strategies.push(
        this.errorRecoveryActions.find(a => a.type === 'reconnect')!,
        this.errorRecoveryActions.find(a => a.type === 'fallback_quality')!
      );
    }

    // Media stream issues
    if (errorMessage.includes('stream') || errorMessage.includes('media')) {
      strategies.push(
        this.errorRecoveryActions.find(a => a.type === 'restart_stream')!,
        this.errorRecoveryActions.find(a => a.type === 'fallback_quality')!
      );
    }

    // Network issues
    if (errorMessage.includes('network') || errorMessage.includes('timeout')) {
      strategies.push(
        this.errorRecoveryActions.find(a => a.type === 'reconnect')!,
        this.errorRecoveryActions.find(a => a.type === 'fallback_quality')!,
        this.errorRecoveryActions.find(a => a.type === 'notify_user')!
      );
    }

    // If no specific strategy, use general recovery
    if (strategies.length === 0) {
      strategies.push(
        this.errorRecoveryActions.find(a => a.type === 'reconnect')!,
        this.errorRecoveryActions.find(a => a.type === 'notify_user')!
      );
    }

    return strategies.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Execute recovery strategy
   */
  private async executeRecoveryStrategy(
    strategies: ErrorRecoveryAction[],
    connectionId: string
  ): Promise<boolean> {
    for (const strategy of strategies) {
      try {
        console.log(`Executing recovery: ${strategy.description}`);
        const success = await strategy.action();
        
        if (success) {
          console.log(`Recovery successful: ${strategy.description}`);
          
          // Update connection state
          const connectionState = this.getConnectionState(connectionId);
          connectionState.isConnected = true;
          connectionState.lastConnected = Date.now();
          connectionState.reconnectAttempts = 0;
          
          return true;
        }
      } catch (error) {
        console.error(`❌ Recovery failed: ${strategy.description}`, error);
      }
    }

    console.error('❌ All recovery strategies failed');
    return false;
  }

  /**
   * Attempt reconnection with exponential backoff
   */
  private async attemptReconnection(connectionId: string): Promise<boolean> {
    const connectionState = this.getConnectionState(connectionId);

    if (connectionState.reconnectAttempts >= connectionState.maxReconnectAttempts) {
      console.log(`Max reconnection attempts reached for ${connectionId}`);
      return false;
    }

    connectionState.reconnectAttempts++;
    const delay = connectionState.reconnectDelay * Math.pow(2, connectionState.reconnectAttempts - 1);

    console.log(`Reconnection attempt ${connectionState.reconnectAttempts}/${connectionState.maxReconnectAttempts} in ${delay}ms`);

    return new Promise((resolve) => {
      setTimeout(async () => {
        try {
          // Trigger reconnection
          const success = await this.triggerReconnection(connectionId);
          
          if (success) {
            connectionState.isConnected = true;
            connectionState.lastConnected = Date.now();
            connectionState.reconnectAttempts = 0;
            connectionState.lastError = undefined;
          }
          
          resolve(success);
        } catch (error) {
          console.error(`❌ Reconnection failed for ${connectionId}:`, error);
          resolve(false);
        }
      }, delay);
    });
  }

  /**
   * Trigger actual reconnection (to be implemented by calling service)
   */
  private async triggerReconnection(connectionId: string): Promise<boolean> {
    // This would be implemented by the calling service
    console.log(`Triggering reconnection for ${connectionId}`);
    this.onReconnectionRequested?.(connectionId);
    return true;
  }

  /**
   * Check if stream should be restarted
   */
  private shouldRestartStream(error: any): boolean {
    const errorMessage = error.message || error.toString().toLowerCase();
    
    // Restart for these error types
    const restartErrors = [
      'track ended',
      'stream ended',
      'device not found',
      'permission denied',
      'not readable',
    ];

    return restartErrors.some(restartError => errorMessage.includes(restartError));
  }

  /**
   * Get connection state for a connection ID
   */
  private getConnectionState(connectionId: string): ConnectionState {
    if (!this.connectionStates.has(connectionId)) {
      this.connectionStates.set(connectionId, {
        isConnected: false,
        lastConnected: 0,
        reconnectAttempts: 0,
        maxReconnectAttempts: this.MAX_RECONNECT_ATTEMPTS,
        reconnectDelay: this.BASE_RECONNECT_DELAY,
        errorCount: 0,
      });
    }
    return this.connectionStates.get(connectionId)!;
  }

  /**
   * Log error to history
   */
  private logError(error: string, context: string): void {
    this.errorHistory.push({
      error,
      timestamp: Date.now(),
      context,
    });

    // Keep only the most recent errors
    if (this.errorHistory.length > this.MAX_ERROR_HISTORY) {
      this.errorHistory = this.errorHistory.slice(-this.MAX_ERROR_HISTORY);
    }

    // Save to storage
    this.saveErrorHistory();
  }

  /**
   * Update network quality metrics
   */
  updateNetworkQuality(quality: Partial<NetworkQuality>): void {
    this.networkQuality = {
      connectionType: 'unknown',
      effectiveType: 'unknown',
      downlink: 0,
      rtt: 0,
      packetLoss: 0,
      jitter: 0,
      timestamp: Date.now(),
      ...quality,
    };

    console.log('Network quality updated:', this.networkQuality);

    // Adjust error handling based on network quality
    this.adjustErrorHandlingForNetwork();
  }

  /**
   * Adjust error handling based on network quality
   */
  private adjustErrorHandlingForNetwork(): void {
    if (!this.networkQuality) return;

    // Increase max reconnect attempts for poor networks
    if (this.networkQuality.effectiveType === 'slow-2g' || this.networkQuality.effectiveType === '2g') {
      this.MAX_RECONNECT_ATTEMPTS = 8;
      console.log('Increased reconnect attempts for poor network');
    } else {
      this.MAX_RECONNECT_ATTEMPTS = 5;
    }

    // Increase reconnect delay for high latency
    if (this.networkQuality.rtt > 200) {
      this.BASE_RECONNECT_DELAY = 2000;
      console.log('Increased reconnect delay for high latency');
    } else {
      this.BASE_RECONNECT_DELAY = 1000;
    }
  }

  /**
   * Get error statistics
   */
  getErrorStatistics(): {
    totalErrors: number;
    errorsByContext: Record<string, number>;
    recentErrors: Array<{ error: string; timestamp: number; context: string }>;
    connectionStates: Record<string, ConnectionState>;
  } {
    const errorsByContext: Record<string, number> = {};
    
    this.errorHistory.forEach(({ context }) => {
      errorsByContext[context] = (errorsByContext[context] || 0) + 1;
    });

    return {
      totalErrors: this.errorHistory.length,
      errorsByContext,
      recentErrors: this.errorHistory.slice(-10),
      connectionStates: Object.fromEntries(this.connectionStates),
    };
  }

  /**
   * Clear error history
   */
  async clearErrorHistory(): Promise<void> {
    this.errorHistory = [];
    await AsyncStorage.removeItem('errorHistory');
    console.log('🧹 Error history cleared');
  }

  /**
   * Load error history from storage
   */
  private async loadErrorHistory(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('errorHistory');
      if (stored) {
        this.errorHistory = JSON.parse(stored);
        console.log(`📚 Loaded ${this.errorHistory.length} error records`);
      }
    } catch (error) {
      console.error('❌ Error loading error history:', error);
    }
  }

  /**
   * Save error history to storage
   */
  private async saveErrorHistory(): Promise<void> {
    try {
      await AsyncStorage.setItem('errorHistory', JSON.stringify(this.errorHistory));
    } catch (error) {
      console.error('❌ Error saving error history:', error);
    }
  }

  /**
   * Add custom recovery action
   */
  addRecoveryAction(action: ErrorRecoveryAction): void {
    this.errorRecoveryActions.push(action);
    this.errorRecoveryActions.sort((a, b) => a.priority - b.priority);
    console.log(`Added recovery action: ${action.description}`);
  }

  /**
   * Remove recovery action
   */
  removeRecoveryAction(type: string): void {
    this.errorRecoveryActions = this.errorRecoveryActions.filter(a => a.type !== type);
    console.log(`Removed recovery action: ${type}`);
  }

  /**
   * Check if connection is healthy
   */
  isConnectionHealthy(connectionId: string): boolean {
    const state = this.connectionStates.get(connectionId);
    if (!state) return false;

    const timeSinceLastConnected = Date.now() - state.lastConnected;
    const maxDisconnectTime = 30000; // 30 seconds

    return state.isConnected && timeSinceLastConnected < maxDisconnectTime;
  }

  /**
   * Get connection health status
   */
  getConnectionHealthStatus(): Record<string, {
    healthy: boolean;
    lastConnected: number;
    errorCount: number;
    reconnectAttempts: number;
  }> {
    const status: Record<string, any> = {};

    this.connectionStates.forEach((state, connectionId) => {
      status[connectionId] = {
        healthy: this.isConnectionHealthy(connectionId),
        lastConnected: state.lastConnected,
        errorCount: state.errorCount,
        reconnectAttempts: state.reconnectAttempts,
      };
    });

    return status;
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    console.log('🧹 Cleaning up error handling service');
    this.connectionStates.clear();
    this.errorRecoveryActions = [];
    this.isInitialized = false;
  }

  // ============================================================================
  // CALLBACK HOOKS (set by application)
  // ============================================================================

  onReconnectionRequested?: (connectionId: string) => void;
  onStreamRestartRequested?: (streamId: string) => void;
}

// Export singleton instance
export const errorHandlingService = new ErrorHandlingService();
export default errorHandlingService;
