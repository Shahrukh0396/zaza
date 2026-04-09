/**
 * Friends Service
 * 
 * Manages friendships, friend requests, and friend-related operations
 */

import { Alert } from 'react-native';
import apiService from './api.service';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface Friend {
  _id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  avatar?: string;
  status?: 'online' | 'offline' | 'busy';
  lastSeen?: string;
}

export interface FriendRequest {
  _id: string;
  from: Friend;
  to: Friend;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface SendFriendRequestData {
  email?: string;
  username?: string;
  userId?: string;
}

export interface FriendsListResponse {
  friends: Friend[];
  total: number;
}

export interface FriendRequestsResponse {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

// ============================================================================
// FRIENDS SERVICE CLASS
// ============================================================================

class FriendsService {
  // ============================================================================
  // FRIENDS MANAGEMENT
  // ============================================================================

  /**
   * Get all friends
   */
  async getFriends(): Promise<FriendsListResponse> {
    try {
      const response = await apiService.get('/friends/list');
      // Backend returns array directly with 'id' field, map to '_id' for consistency
      if (Array.isArray(response)) {
        const friends = response.map(friend => ({
          ...friend,
          _id: friend.id || friend._id,
        }));
        return {
          friends,
          total: friends.length,
        };
      }
      return {
        friends: response.friends || [],
        total: response.total || 0,
      };
    } catch (error) {
      this.handleError('Failed to load friends', error);
      throw error;
    }
  }

  /**
   * Search for users to add as friends
   */
  async searchUsers(query: string): Promise<Friend[]> {
    try {
      const response = await apiService.get(`/friends/search?query=${encodeURIComponent(query)}`);
      // Backend returns array directly, not wrapped in object
      // Also map 'id' to '_id' for consistency with Friend interface
      if (Array.isArray(response)) {
        return response.map(user => ({
          ...user,
          _id: user.id || user._id,
        }));
      }
      return response.users || [];
    } catch (error) {
      this.handleError('Failed to search users', error);
      throw error;
    }
  }

  /**
   * Remove a friend
   */
  async removeFriend(friendId: string): Promise<{ success: boolean }> {
    try {
      const response = await apiService.delete(`/friends/${friendId}`);
      return response;
    } catch (error) {
      this.handleError('Failed to remove friend', error);
      throw error;
    }
  }

  // ============================================================================
  // FRIEND REQUESTS
  // ============================================================================

  /**
   * Send a friend request
   */
  async sendFriendRequest(data: SendFriendRequestData): Promise<{ success: boolean; request: FriendRequest }> {
    try {
      // Backend expects 'receiverId' (user ID) and optional 'message'
      console.log('data', data);
      const requestData = {
        receiverId: data.userId,
        message: (data as any).message,
      };
      
      if (!requestData.receiverId) {
        throw new Error('User ID is required to send friend request');
      }
      
      const response = await apiService.post('/friends/request', requestData);
      
      // Backend returns the friend request object directly, not wrapped
      // Wrap it in the expected format
      return {
        success: true,
        request: response,
      };
    } catch (error) {
      this.handleError('Failed to send friend request', error);
      throw error;
    }
  }

  /**
   * Get all friend requests (incoming and outgoing)
   */
  async getFriendRequests(): Promise<FriendRequestsResponse> {
    try {
      // Backend returns requests based on 'type' parameter
      // We need to make two separate calls for incoming and outgoing
      const [incomingResponse, outgoingResponse] = await Promise.all([
        apiService.get('/friends/requests?type=received'),
        apiService.get('/friends/requests?type=sent'),
      ]);
      
      // Backend returns arrays directly, not wrapped in objects
      const incoming = Array.isArray(incomingResponse) ? incomingResponse : [];
      const outgoing = Array.isArray(outgoingResponse) ? outgoingResponse : [];
      
      // Map to expected format
      return {
        incoming: incoming.map(req => ({
          ...req,
          from: req.senderId,
          to: req.receiverId,
        })),
        outgoing: outgoing.map(req => ({
          ...req,
          from: req.senderId,
          to: req.receiverId,
        })),
      };
    } catch (error) {
      this.handleError('Failed to load friend requests', error);
      throw error;
    }
  }

  /**
   * Accept a friend request
   */
  async acceptFriendRequest(requestId: string): Promise<{ success: boolean; friend: Friend }> {
    try {
      const response = await apiService.post('/friends/request/respond', {
        requestId,
        action: 'accepted'
      });
      return response;
    } catch (error) {
      this.handleError('Failed to accept friend request', error);
      throw error;
    }
  }

  /**
   * Reject a friend request
   */
  async rejectFriendRequest(requestId: string): Promise<{ success: boolean }> {
    try {
      const response = await apiService.post('/friends/request/respond', {
        requestId,
        action: 'rejected'
      });
      return response;
    } catch (error) {
      this.handleError('Failed to reject friend request', error);
      throw error;
    }
  }

  /**
   * Cancel an outgoing friend request
   */
  async cancelFriendRequest(requestId: string): Promise<{ success: boolean }> {
    try {
      const response = await apiService.delete(`/friends/request/${requestId}`);
      return response;
    } catch (error) {
      this.handleError('Failed to cancel friend request', error);
      throw error;
    }
  }

  // ============================================================================
  // FRIEND STATUS
  // ============================================================================

  /**
   * Get a specific friend's details
   * NOTE: This endpoint is not implemented on the backend
   * Use getFriends() and filter by ID instead
   */
  // async getFriend(friendId: string): Promise<Friend> {
  //   try {
  //     const response = await apiService.get(`/friends/${friendId}`);
  //     return response.friend;
  //   } catch (error) {
  //     this.handleError('Failed to load friend details', error);
  //     throw error;
  //   }
  // }

  /**
   * Check if a user is a friend
   */
  async isFriend(userId: string): Promise<boolean> {
    try {
      const response = await apiService.get(`/friends/status/${userId}`);
      return response.status === 'friends';
    } catch (error) {
      console.log('Error checking friend status:', error);
      return false;
    }
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Get friend's display name
   */
  getFriendDisplayName(friend: Friend): string {
    if (friend.firstName && friend.lastName) {
      return `${friend.firstName} ${friend.lastName}`;
    }
    if (friend.firstName) {
      return friend.firstName;
    }
    if (friend.username) {
      return friend.username;
    }
    return friend.email;
  }

  /**
   * Get friend's initials for avatar
   */
  getFriendInitials(friend: Friend): string {
    const displayName = this.getFriendDisplayName(friend);
    const parts = displayName.split(' ');
    
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    
    return displayName.substring(0, 2).toUpperCase();
  }

  /**
   * Format last seen time
   */
  formatLastSeen(lastSeen?: string): string {
    if (!lastSeen) return 'Never';

    const now = new Date();
    const lastSeenDate = new Date(lastSeen);
    const diffMs = now.getTime() - lastSeenDate.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return lastSeenDate.toLocaleDateString();
  }

  /**
   * Get status color
   */
  getStatusColor(status?: 'online' | 'offline' | 'busy'): string {
    switch (status) {
      case 'online':
        return '#4CAF50';
      case 'busy':
        return '#FF9800';
      case 'offline':
      default:
        return '#999';
    }
  }

  /**
   * Handle errors
   */
  private handleError(message: string, error: any): void {
    console.error(`Friends Service - ${message}:`, error);
    
    let errorMessage = message;
    
    if (error && typeof error === 'object') {
      if ('message' in error) {
        errorMessage = error.message;
      } else if ('statusCode' in error) {
        switch (error.statusCode) {
          case 404:
            errorMessage = 'User not found';
            break;
          case 409:
            errorMessage = 'Friend request already exists';
            break;
          case 400:
            errorMessage = 'Invalid request';
            break;
          default:
            errorMessage = message;
        }
      }
    }
    
    Alert.alert('Error', errorMessage);
  }
}

// Export singleton instance
export const friendsService = new FriendsService();
export default friendsService;


