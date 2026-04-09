/**
 * Messages Service
 * 
 * Handles text, audio, and video messaging between friends
 * Supports both REST API and real-time WebSocket messaging
 */

import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api.config';
import apiService from './api.service';
import { Alert } from 'react-native';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type MessageType = 'text' | 'audio' | 'video';
export type MessageStatus = 'sent' | 'delivered' | 'seen';

export interface Message {
  _id: string;
  senderId: {
    _id: string;
    username: string;
    email: string;
  };
  receiverId: {
    _id: string;
    username: string;
    email: string;
  };
  type: MessageType;
  status: MessageStatus;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  thumbnailUrl?: string;
  isEncrypted?: boolean;
  encryptionKey?: string;
  expiresAt?: string;
  createdAt: string;
  deliveredAt?: string;
  seenAt?: string;
}

export interface SendMessageData {
  receiverId: string;
  type: MessageType;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  thumbnailUrl?: string;
  isEncrypted?: boolean;
  encryptionKey?: string;
  expiresIn?: number;
}

export interface Conversation {
  user: {
    _id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  lastMessage: {
    _id: string;
    type: MessageType;
    content?: string;
    createdAt: string;
  };
  unreadCount: number;
}

export interface MessageReceivedData {
  messageId: string;
  senderId: string;
  senderUsername: string;
  type: MessageType;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  thumbnailUrl?: string;
  isEncrypted?: boolean;
  createdAt: string;
}

export interface MessageStatusUpdatedData {
  messageId: string;
  status: MessageStatus;
  updatedAt: string;
}

export interface TypingIndicatorData {
  userId: string;
  username: string;
  isTyping: boolean;
}

export interface MessageDeletedData {
  messageId: string;
  senderId: string;
  deletedAt: string;
}

// ============================================================================
// MESSAGES SERVICE CLASS
// ============================================================================

class MessagesService {
  private socket: Socket | null = null;
  private isConnected: boolean = false;

  // ============================================================================
  // CONNECTION MANAGEMENT
  // ============================================================================

  /**
   * Connect to WebSocket for real-time messaging
   */
  async connectRealtime(): Promise<boolean> {
    try {
      const token = await AsyncStorage.getItem('accessToken');
      
      if (!token) {
        console.warn('No access token found, cannot connect to messaging service');
        return false;
      }

      console.log('🔌 Connecting to messaging service...');

      this.socket = io(API_CONFIG.BASE_URL + '/signaling', {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
      });

      this.setupConnectionHandlers();
      this.setupMessageEventHandlers();

      return new Promise((resolve, reject) => {
        this.socket?.once('connected', () => {
          console.log('Connected to messaging service');
          this.isConnected = true;
          resolve(true);
        });

        this.socket?.once('auth_error', (data) => {
          console.error('❌ Authentication failed:', data.message);
          this.disconnectRealtime();
          reject(new Error(data.message));
        });

        this.socket?.once('connect_error', (error) => {
          console.error('❌ Connection error:', error);
          reject(error);
        });

        setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('Connection timeout'));
          }
        }, 10000);
      });
    } catch (error) {
      console.error('❌ Error connecting to messaging service:', error);
      return false;
    }
  }

  /**
   * Disconnect from WebSocket
   */
  disconnectRealtime(): void {
    if (this.socket) {
      console.log('🔌 Disconnecting from messaging service...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  /**
   * Check if connected to real-time messaging
   */
  isConnectedToRealtime(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  // ============================================================================
  // CONNECTION EVENT HANDLERS
  // ============================================================================

  private setupConnectionHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Reconnected to messaging service');
      this.isConnected = true;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Disconnected from messaging service:', reason);
      this.isConnected = false;
    });

    this.socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
    });
  }

  // ============================================================================
  // MESSAGE EVENT HANDLERS
  // ============================================================================

  private setupMessageEventHandlers(): void {
    if (!this.socket) return;

    // Message received
    this.socket.on('message-received', (data: MessageReceivedData) => {
      console.log('📨 Message received from:', data.senderUsername);
      this.onMessageReceived?.(data);
    });

    // Message status updated
    this.socket.on('message-status-updated', (data: MessageStatusUpdatedData) => {
      console.log('Message status updated:', data.messageId, data.status);
      this.onMessageStatusUpdated?.(data);
    });

    // Typing indicator
    this.socket.on('typing-indicator', (data: TypingIndicatorData) => {
      console.log('Typing indicator:', data.username, data.isTyping);
      this.onTypingIndicator?.(data);
    });

    // Message deleted
    this.socket.on('message-deleted', (data: MessageDeletedData) => {
      console.log('Message deleted:', data.messageId);
      this.onMessageDeleted?.(data);
    });
  }

  // ============================================================================
  // REST API METHODS
  // ============================================================================

  /**
   * Send a message via REST API
   */
  async sendMessage(data: SendMessageData): Promise<Message> {
    try {
      const response = await apiService.post('/messages/send', data);
      return response;
    } catch (error) {
      this.handleError('Failed to send message', error);
      throw error;
    }
  }

  /**
   * Get message history with a friend
   */
  async getMessages(friendId: string, limit: number = 50, before?: string): Promise<Message[]> {
    try {
      let url = `/messages/conversation/${friendId}?limit=${limit}`;
      if (before) {
        url += `&before=${before}`;
      }
      
      const response = await apiService.get(url);
      return response || [];
    } catch (error) {
      this.handleError('Failed to load messages', error);
      throw error;
    }
  }

  /**
   * Get all conversations
   */
  async getConversations(): Promise<Conversation[]> {
    try {
      const response = await apiService.get('/messages/conversations');
      return response || [];
    } catch (error) {
      this.handleError('Failed to load conversations', error);
      throw error;
    }
  }

  /**
   * Get unread message count
   */
  async getUnreadCount(): Promise<number> {
    try {
      const response = await apiService.get('/messages/unread-count');
      return response.unreadCount || 0;
    } catch (error) {
      this.handleError('Failed to get unread count', error);
      throw error;
    }
  }

  /**
   * Get a specific message by ID
   */
  async getMessageById(messageId: string): Promise<Message> {
    try {
      const response = await apiService.get(`/messages/${messageId}`);
      return response;
    } catch (error) {
      this.handleError('Failed to load message', error);
      throw error;
    }
  }

  /**
   * Update message status
   */
  async updateMessageStatus(messageId: string, status: MessageStatus): Promise<Message> {
    try {
      const response = await apiService.post('/messages/status', {
        messageId,
        status,
      });
      return response;
    } catch (error) {
      this.handleError('Failed to update message status', error);
      throw error;
    }
  }

  /**
   * Mark entire conversation as seen
   */
  async markConversationAsSeen(friendId: string): Promise<{ message: string; modifiedCount: number }> {
    try {
      const response = await apiService.post(`/messages/mark-seen/${friendId}`, {});
      return response;
    } catch (error) {
      this.handleError('Failed to mark conversation as seen', error);
      throw error;
    }
  }

  /**
   * Delete a message
   */
  async deleteMessage(messageId: string, deleteForBoth: boolean = false): Promise<{ message: string }> {
    try {
      const response = await apiService.delete(`/messages/${messageId}`, {
        deleteForBoth,
      });
      return response;
    } catch (error) {
      this.handleError('Failed to delete message', error);
      throw error;
    }
  }

  /**
   * Upload media file (audio/video)
   * NOTE: This is a placeholder - implement S3/cloud storage integration
   */
  async uploadMedia(file: any): Promise<{ fileUrl: string; fileName: string; fileSize: number }> {
    try {
      // TODO: Implement actual file upload to S3 or cloud storage
      // For now, return placeholder
      console.warn('File upload not yet implemented - needs S3/cloud storage integration');
      
      throw new Error('File upload not implemented yet');
    } catch (error) {
      this.handleError('Failed to upload media', error);
      throw error;
    }
  }

  // ============================================================================
  // REAL-TIME WEBSOCKET METHODS
  // ============================================================================

  /**
   * Send a message via WebSocket (real-time)
   */
  async sendMessageRealtime(data: SendMessageData): Promise<{ success: boolean; messageId: string; status: string }> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.isConnected) {
        reject(new Error('Not connected to messaging service'));
        return;
      }

      this.socket.emit('send-message', data, (response: any) => {
        if (response.success) {
          resolve(response);
        } else {
          reject(new Error(response.error || 'Failed to send message'));
        }
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        reject(new Error('Send message timeout'));
      }, 10000);
    });
  }

  /**
   * Update message status via WebSocket
   */
  async updateMessageStatusRealtime(messageId: string, status: MessageStatus): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.socket || !this.isConnected) {
        resolve(false);
        return;
      }

      this.socket.emit('update-message-status', {
        messageId,
        status,
      }, (response: any) => {
        resolve(response.success === true);
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        resolve(false);
      }, 5000);
    });
  }

  /**
   * Send typing indicator
   */
  sendTypingIndicator(receiverId: string, isTyping: boolean): void {
    if (!this.socket || !this.isConnected) {
      return;
    }

    this.socket.emit('typing-indicator', {
      receiverId,
      isTyping,
    });
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Format message timestamp
   */
  formatMessageTime(timestamp: string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  }

  /**
   * Format audio/video duration
   */
  formatDuration(seconds?: number): string {
    if (!seconds) return '0:00';
    
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Get message type icon
   */
  getMessageTypeIcon(type: MessageType): string {
    switch (type) {
      case 'text':
        return '💬';
      case 'audio':
        return '🎤';
      case 'video':
        return '🎥';
      default:
        return '📄';
    }
  }

  /**
   * Handle errors
   */
  private handleError(message: string, error: any): void {
    console.error(`Messages Service - ${message}:`, error);
    
    let errorMessage = message;
    
    if (error && typeof error === 'object') {
      if ('message' in error) {
        errorMessage = error.message;
      } else if ('statusCode' in error) {
        switch (error.statusCode) {
          case 403:
            errorMessage = 'Can only send messages to friends';
            break;
          case 404:
            errorMessage = 'Message or conversation not found';
            break;
          case 400:
            errorMessage = 'Invalid message data';
            break;
          default:
            errorMessage = message;
        }
      }
    }
    
    Alert.alert('Error', errorMessage);
  }

  // ============================================================================
  // CALLBACK HOOKS (Set by application)
  // ============================================================================

  /**
   * Called when a message is received
   */
  onMessageReceived?: (data: MessageReceivedData) => void;

  /**
   * Called when message status is updated
   */
  onMessageStatusUpdated?: (data: MessageStatusUpdatedData) => void;

  /**
   * Called when typing indicator is received
   */
  onTypingIndicator?: (data: TypingIndicatorData) => void;

  /**
   * Called when a message is deleted
   */
  onMessageDeleted?: (data: MessageDeletedData) => void;
}

// Export singleton instance
export const messagesService = new MessagesService();
export default messagesService;

