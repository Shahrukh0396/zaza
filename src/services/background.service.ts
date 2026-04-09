/**
 * Background Service
 * 
 * Handles incoming calls and broadcasts when the app is in background
 * Maintains WebRTC connections and processes notifications
 */

import { AppState, AppStateStatus, NativeEventSubscription } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import signalingService from './signaling.service';
import broadcastService from './broadcast.service';

export interface BackgroundCallData {
  callId: string;
  callerId: string;
  callerName: string;
  callerEmail: string;
  callType: string;
  roomId: string;
  timestamp: number;
}

export interface BackgroundBroadcastData {
  callId: string;
  broadcasterId: string;
  broadcasterName: string;
  broadcasterEmail: string;
  callType: string;
  timestamp: number;
}

class BackgroundService {
  private isInitialized = false;
  private appState: AppStateStatus = 'active';
  private backgroundCalls: Map<string, BackgroundCallData> = new Map();
  private backgroundBroadcasts: Map<string, BackgroundBroadcastData> = new Map();
  private keepAliveInterval: any = null;
  private readonly KEEP_ALIVE_INTERVAL = 30000; // 30 seconds
  private appStateSubscription: NativeEventSubscription | null = null;

  /**
   * Initialize the background service
   */
  async initialize(): Promise<void> {
    try {
      console.log('Initializing background service');

      // Set up app state listener
      if (!this.appStateSubscription) {
        this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);
      }

      // Start keep-alive mechanism
      this.startKeepAlive();

      this.isInitialized = true;
      console.log('Background service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize background service:', error);
    }
  }

  /**
   * Handle app state changes
   */
  private handleAppStateChange = async (nextAppState: AppStateStatus): Promise<void> => {
    console.log(`App state changed from ${this.appState} to ${nextAppState}`);
    
    const previousState = this.appState;
    this.appState = nextAppState;

    switch (nextAppState) {
      case 'active':
        await this.handleAppBecameActive(previousState);
        break;
      case 'background':
        await this.handleAppWentToBackground();
        break;
      case 'inactive':
        await this.handleAppBecameInactive();
        break;
    }
  };

  /**
   * Handle app becoming active
   */
  private async handleAppBecameActive(previousState: AppStateStatus): Promise<void> {
    console.log('App became active');

    // Clear background data
    this.backgroundCalls.clear();
    this.backgroundBroadcasts.clear();
  }

  /**
   * Handle app going to background
   */
  private async handleAppWentToBackground(): Promise<void> {
    console.log('App went to background');

    // Store current state for background processing
    await this.storeBackgroundState();

    // Continue processing incoming calls/broadcasts in background
    this.setupBackgroundHandlers();
  }

  /**
   * Handle app becoming inactive
   */
  private async handleAppBecameInactive(): Promise<void> {
    console.log('App became inactive');
    // Usually a brief transition state, no special handling needed
  }

  /**
   * Set up handlers for background processing
   */
  private setupBackgroundHandlers(): void {
    // Set up signaling service handlers for background calls
    signalingService.onIncomingCall((data) => {
      this.handleBackgroundIncomingCall(data);
    });

    // Set up broadcast service handlers for background broadcasts
    broadcastService.onIncomingBroadcast = (data) => {
      this.handleBackgroundIncomingBroadcast(data);
    };
  }

  /**
   * Handle incoming call in background
   */
  private async handleBackgroundIncomingCall(data: {
    callId: string;
    callerId: string;
    callerEmail: string;
    callerUsername: string;
    callType: string;
    roomId: string;
  }): Promise<void> {
    console.log('Background incoming call:', data);

    // Store call data
    const callData: BackgroundCallData = {
      ...data,
      callerName: data.callerUsername,
      timestamp: Date.now(),
    };
    this.backgroundCalls.set(data.callId, callData);

    // Note: Notifications are now handled by the backend
    // The backend will send push notifications when users are offline

    // Auto-answer for audio-only calls if user preference is set
    const autoAnswerAudio = await AsyncStorage.getItem('autoAnswerAudioCalls');
    if (autoAnswerAudio === 'true' && data.callType === 'audio') {
      console.log('Auto-answering audio call');
      setTimeout(() => {
        this.autoAnswerCall(data.callId);
      }, 1000);
    }
  }

  /**
   * Handle incoming broadcast in background
   */
  private async handleBackgroundIncomingBroadcast(data: {
    callId: string;
    broadcasterId: string;
    broadcasterEmail: string;
    broadcasterUsername: string;
    callType: string;
  }): Promise<void> {
    console.log('Background incoming broadcast:', data);

    // Store broadcast data
    const broadcastData: BackgroundBroadcastData = {
      ...data,
      broadcasterName: data.broadcasterUsername,
      timestamp: Date.now(),
    };
    this.backgroundBroadcasts.set(data.callId, broadcastData);

    // Note: Notifications are now handled by the backend
    // The backend will send push notifications when users are offline

    // Auto-connect to broadcasts if user preference is set
    const autoConnectBroadcasts = await AsyncStorage.getItem('autoConnectBroadcasts');
    if (autoConnectBroadcasts === 'true') {
      console.log('Auto-connecting to broadcast');
      setTimeout(() => {
        this.autoConnectBroadcast(data.callId);
      }, 1000);
    }
  }

  /**
   * Auto-answer a call
   */
  private async autoAnswerCall(callId: string): Promise<void> {
    try {
      const callData = this.backgroundCalls.get(callId);
      if (!callData) {
        console.log('Call data not found for auto-answer');
        return;
      }

      console.log('Auto-answering call:', callId);

      // Accept the call through signaling service
      signalingService.acceptCall(
        callData.callerId,
        callData.roomId,
        callId,
        (response) => {
          if (response?.success) {
            console.log('Call auto-answered successfully');
            // Store the answered call for when app becomes active
            this.storeAnsweredCall(callData);
          } else {
            console.error('❌ Failed to auto-answer call:', response?.error);
          }
        }
      );
    } catch (error) {
      console.error('❌ Error auto-answering call:', error);
    }
  }

  /**
   * Auto-connect to a broadcast
   */
  private async autoConnectBroadcast(callId: string): Promise<void> {
    try {
      const broadcastData = this.backgroundBroadcasts.get(callId);
      if (!broadcastData) {
        console.log('Broadcast data not found for auto-connect');
        return;
      }

      console.log('Auto-connecting to broadcast:', callId);

      // The broadcast service should already be handling the connection
      // We just need to store the connection for when app becomes active
      this.storeConnectedBroadcast(broadcastData);
    } catch (error) {
      console.error('❌ Error auto-connecting to broadcast:', error);
    }
  }

  /**
   * Process pending notification action
   */
  private async processPendingNotificationAction(pendingAction: {
    action: string;
    data: any;
  }): Promise<void> {
    console.log('Processing pending notification action:', pendingAction.action);

    switch (pendingAction.action) {
      case 'answer':
        await this.autoAnswerCall(pendingAction.data.callId);
        break;
      case 'watch':
        await this.autoConnectBroadcast(pendingAction.data.callId);
        break;
      case 'decline':
        // Handle call rejection
        signalingService.rejectCall(
          pendingAction.data.callerId,
          pendingAction.data.roomId,
          pendingAction.data.callId
        );
        break;
      case 'ignore':
        // Just ignore the broadcast
        break;
    }
  }

  /**
   * Store background state
   */
  private async storeBackgroundState(): Promise<void> {
    try {
      const state = {
        calls: Array.from(this.backgroundCalls.values()),
        broadcasts: Array.from(this.backgroundBroadcasts.values()),
        timestamp: Date.now(),
      };

      await AsyncStorage.setItem('backgroundState', JSON.stringify(state));
      console.log('💾 Background state stored');
    } catch (error) {
      console.error('❌ Error storing background state:', error);
    }
  }

  /**
   * Store answered call
   */
  private async storeAnsweredCall(callData: BackgroundCallData): Promise<void> {
    try {
      await AsyncStorage.setItem('answeredCall', JSON.stringify({
        ...callData,
        answeredAt: Date.now(),
      }));
      console.log('💾 Answered call stored');
    } catch (error) {
      console.error('❌ Error storing answered call:', error);
    }
  }

  /**
   * Store connected broadcast
   */
  private async storeConnectedBroadcast(broadcastData: BackgroundBroadcastData): Promise<void> {
    try {
      await AsyncStorage.setItem('connectedBroadcast', JSON.stringify({
        ...broadcastData,
        connectedAt: Date.now(),
      }));
      console.log('💾 Connected broadcast stored');
    } catch (error) {
      console.error('❌ Error storing connected broadcast:', error);
    }
  }

  /**
   * Get answered call when app becomes active
   */
  async getAnsweredCall(): Promise<BackgroundCallData | null> {
    try {
      const stored = await AsyncStorage.getItem('answeredCall');
      if (stored) {
        const parsed = JSON.parse(stored);
        await AsyncStorage.removeItem('answeredCall');
        return parsed;
      }
    } catch (error) {
      console.error('❌ Error reading answered call:', error);
    }
    return null;
  }

  /**
   * Get connected broadcast when app becomes active
   */
  async getConnectedBroadcast(): Promise<BackgroundBroadcastData | null> {
    try {
      const stored = await AsyncStorage.getItem('connectedBroadcast');
      if (stored) {
        const parsed = JSON.parse(stored);
        await AsyncStorage.removeItem('connectedBroadcast');
        return parsed;
      }
    } catch (error) {
      console.error('❌ Error reading connected broadcast:', error);
    }
    return null;
  }

  /**
   * Start keep-alive mechanism
   */
  private startKeepAlive(): void {
    this.keepAliveInterval = setInterval(() => {
      this.performKeepAlive();
    }, this.KEEP_ALIVE_INTERVAL);
  }

  /**
   * Perform keep-alive actions
   */
  private async performKeepAlive(): Promise<void> {
    try {
      // Send ping to signaling server to maintain connection
      if (signalingService.isConnected()) {
        signalingService.getSocket()?.emit('ping', { timestamp: Date.now() });
      }

      // Send ping to broadcast server
      if (broadcastService.isConnected()) {
        // Broadcast service doesn't have a direct ping method, but we can check connection
        console.log('Keep-alive: Services connected');
      }

      console.log('Keep-alive performed');
    } catch (error) {
      console.error('❌ Keep-alive error:', error);
    }
  }

  /**
   * Set auto-answer preference
   */
  async setAutoAnswerAudioCalls(enabled: boolean): Promise<void> {
    await AsyncStorage.setItem('autoAnswerAudioCalls', enabled.toString());
    console.log(`Auto-answer audio calls ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Set auto-connect broadcasts preference
   */
  async setAutoConnectBroadcasts(enabled: boolean): Promise<void> {
    await AsyncStorage.setItem('autoConnectBroadcasts', enabled.toString());
    console.log(`Auto-connect broadcasts ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    console.log('🧹 Cleaning up background service');

    // Remove app state listener
    // Note: In newer React Native versions, use AppState.removeEventListener
    // For now, we'll just clear the interval

    // Clear keep-alive interval
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }

    // Clear maps
    this.backgroundCalls.clear();
    this.backgroundBroadcasts.clear();

    this.isInitialized = false;
  }
}

// Export singleton instance
export const backgroundService = new BackgroundService();
export default backgroundService;
