/**
 * Friends Real-time Service
 * 
 * Handles real-time WebSocket events for friend-related updates
 * - Friend request notifications
 * - Friend status changes (online/offline)
 * - Friend additions/removals
 */

import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api.config';
import { Friend, FriendRequest } from './friends.service';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface FriendRequestReceivedData {
  requestId: string;
  sender: {
    _id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  message?: string;
  createdAt: string;
}

export interface FriendRequestRespondedData {
  requestId: string;
  receiver: string;
  accepted: boolean;
  respondedAt: string;
}

export interface FriendAddedData {
  friendId: string;
  friendshipId: string;
  createdAt: string;
}

export interface FriendRemovedData {
  friendId: string;
}

export interface FriendStatusChangedData {
  friendId: string;
  isOnline: boolean;
  timestamp: string;
}

export interface OnlineFriendsResponse {
  success: boolean;
  onlineFriends: Array<{
    id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
  }>;
  count: number;
}

// ============================================================================
// FRIENDS REALTIME SERVICE CLASS
// ============================================================================

class FriendsRealtimeService {
  private socket: Socket | null = null;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;

  // ============================================================================
  // CONNECTION MANAGEMENT
  // ============================================================================

  /**
   * Connect to the signaling server for real-time friend updates
   */
  async connect(): Promise<boolean> {
    try {
      const token = await AsyncStorage.getItem('accessToken');
      
      if (!token) {
        console.warn('No access token found, cannot connect to real-time service');
        return false;
      }

      console.log('🔌 Connecting to friends real-time service...');

      this.socket = io(API_CONFIG.BASE_URL + '/signaling', {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: this.maxReconnectAttempts,
      });

      this.setupConnectionHandlers();
      this.setupFriendEventHandlers();

      return new Promise((resolve, reject) => {
        this.socket?.once('connected', (data) => {
          console.log('Connected to friends real-time service:', data.user.username);
          this.isConnected = true;
          this.reconnectAttempts = 0;
          resolve(true);
        });

        this.socket?.once('auth_error', (data) => {
          console.error('❌ Authentication failed:', data.message);
          this.disconnect();
          reject(new Error(data.message));
        });

        this.socket?.once('connect_error', (error) => {
          console.error('❌ Connection error:', error);
          reject(error);
        });

        // Timeout after 10 seconds
        setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('Connection timeout'));
          }
        }, 10000);
      });
    } catch (error) {
      console.error('❌ Error connecting to friends real-time service:', error);
      return false;
    }
  }

  /**
   * Disconnect from the signaling server
   */
  disconnect(): void {
    if (this.socket) {
      console.log('🔌 Disconnecting from friends real-time service...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  /**
   * Check if connected to real-time service
   */
  isConnectedToService(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  // ============================================================================
  // CONNECTION EVENT HANDLERS
  // ============================================================================

  private setupConnectionHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Reconnected to friends real-time service');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.onReconnected?.();
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Disconnected from friends real-time service:', reason);
      this.isConnected = false;
      this.onDisconnected?.(reason);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('Reconnected after', attemptNumber, 'attempts');
      this.reconnectAttempts = 0;
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('Reconnection attempt', attemptNumber);
      this.reconnectAttempts = attemptNumber;
    });

    this.socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed after max attempts');
      this.onReconnectFailed?.();
    });

    this.socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      this.onError?.(error);
    });
  }

  // ============================================================================
  // FRIEND EVENT HANDLERS
  // ============================================================================

  private setupFriendEventHandlers(): void {
    if (!this.socket) return;

    // Friend request received
    this.socket.on('friend-request-received', (data: FriendRequestReceivedData) => {
      console.log('📬 Friend request received from:', data.sender.username);
      this.onFriendRequestReceived?.(data);
    });

    // Friend request responded (accepted/rejected)
    this.socket.on('friend-request-responded', (data: FriendRequestRespondedData) => {
      console.log('Friend request responded:', data.accepted ? 'accepted' : 'rejected');
      this.onFriendRequestResponded?.(data);
    });

    // Friend added (when request is accepted)
    this.socket.on('friend-added', (data: FriendAddedData) => {
      console.log('Friend added:', data.friendId);
      this.onFriendAdded?.(data);
    });

    // Friend removed
    this.socket.on('friend-removed', (data: FriendRemovedData) => {
      console.log('Friend removed:', data.friendId);
      this.onFriendRemoved?.(data);
    });

    // Friend status changed (online/offline)
    this.socket.on('friend-status-changed', (data: FriendStatusChangedData) => {
      console.log('Friend status changed:', data.friendId, data.isOnline ? 'online' : 'offline');
      this.onFriendStatusChanged?.(data);
    });
  }

  // ============================================================================
  // PUBLIC API METHODS
  // ============================================================================

  /**
   * Get list of currently online friends
   */
  async getOnlineFriends(): Promise<OnlineFriendsResponse> {
    return new Promise((resolve) => {
      if (!this.socket || !this.isConnected) {
        resolve({ success: false, onlineFriends: [], count: 0 });
        return;
      }

      this.socket.emit('get-online-friends', {}, (response: OnlineFriendsResponse) => {
        resolve(response);
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        resolve({ success: false, onlineFriends: [], count: 0 });
      }, 5000);
    });
  }

  // ============================================================================
  // CALLBACK HOOKS (Set by application)
  // ============================================================================

  /**
   * Called when a friend request is received
   */
  onFriendRequestReceived?: (data: FriendRequestReceivedData) => void;

  /**
   * Called when your friend request is responded to
   */
  onFriendRequestResponded?: (data: FriendRequestRespondedData) => void;

  /**
   * Called when a friend is added (request accepted)
   */
  onFriendAdded?: (data: FriendAddedData) => void;

  /**
   * Called when a friend is removed
   */
  onFriendRemoved?: (data: FriendRemovedData) => void;

  /**
   * Called when a friend's status changes (online/offline)
   */
  onFriendStatusChanged?: (data: FriendStatusChangedData) => void;

  /**
   * Called when successfully reconnected
   */
  onReconnected?: () => void;

  /**
   * Called when disconnected
   */
  onDisconnected?: (reason: string) => void;

  /**
   * Called when reconnection fails
   */
  onReconnectFailed?: () => void;

  /**
   * Called on socket error
   */
  onError?: (error: any) => void;
}

// Export singleton instance
export const friendsRealtimeService = new FriendsRealtimeService();
export default friendsRealtimeService;

