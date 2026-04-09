# API Integration Quick Fix Guide

This guide provides step-by-step instructions to fix the API integration issues identified in the verification report.

---

## Quick Fixes Required

### Fix 1: Update Friends List Endpoint

**File:** `src/services/friends.service.ts`  
**Line:** ~64

**Current Code:**
```typescript
async getFriends(): Promise<FriendsListResponse> {
  try {
    const response = await apiService.get('/friends');
    return {
      friends: response.friends || [],
      total: response.total || 0,
    };
  } catch (error) {
    this.handleError('Failed to load friends', error);
    throw error;
  }
}
```

**Fixed Code:**
```typescript
async getFriends(): Promise<FriendsListResponse> {
  try {
    const response = await apiService.get('/friends/list');
    return {
      friends: response.friends || [],
      total: response.total || 0,
    };
  } catch (error) {
    this.handleError('Failed to load friends', error);
    throw error;
  }
}
```

---

### Fix 2: Update Accept Friend Request Endpoint

**File:** `src/services/friends.service.ts`  
**Line:** ~137

**Current Code:**
```typescript
async acceptFriendRequest(requestId: string): Promise<{ success: boolean; friend: Friend }> {
  try {
    const response = await apiService.post(`/friends/request/${requestId}/accept`, {});
    return response;
  } catch (error) {
    this.handleError('Failed to accept friend request', error);
    throw error;
  }
}
```

**Fixed Code:**
```typescript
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
```

---

### Fix 3: Update Reject Friend Request Endpoint

**File:** `src/services/friends.service.ts`  
**Line:** ~150

**Current Code:**
```typescript
async rejectFriendRequest(requestId: string): Promise<{ success: boolean }> {
  try {
    const response = await apiService.post(`/friends/request/${requestId}/reject`, {});
    return response;
  } catch (error) {
    this.handleError('Failed to reject friend request', error);
    throw error;
  }
}
```

**Fixed Code:**
```typescript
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
```

---

### Fix 4: Update Friendship Status Check Endpoint

**File:** `src/services/friends.service.ts`  
**Line:** ~193

**Current Code:**
```typescript
async isFriend(userId: string): Promise<boolean> {
  try {
    const response = await apiService.get(`/friends/check/${userId}`);
    return response.isFriend || false;
  } catch (error) {
    console.log('Error checking friend status:', error);
    return false;
  }
}
```

**Fixed Code:**
```typescript
async isFriend(userId: string): Promise<boolean> {
  try {
    const response = await apiService.get(`/friends/status/${userId}`);
    return response.status === 'friends';
  } catch (error) {
    console.log('Error checking friend status:', error);
    return false;
  }
}
```

---

## Optional Improvements

### Enhancement 1: Add Real-time Friend Notifications

**File:** Create new file `src/services/friends-realtime.service.ts`

```typescript
import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api.config';

class FriendsRealtimeService {
  private socket: Socket | null = null;

  async connect() {
    const token = await AsyncStorage.getItem('accessToken');
    if (!token) return;

    this.socket = io(API_CONFIG.BASE_URL + '/signaling', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    this.setupListeners();
  }

  private setupListeners() {
    if (!this.socket) return;

    // Friend request received
    this.socket.on('friend-request-received', (data) => {
      console.log('Friend request received:', data);
      this.onFriendRequestReceived?.(data);
    });

    // Friend request responded
    this.socket.on('friend-request-responded', (data) => {
      console.log('Friend request responded:', data);
      this.onFriendRequestResponded?.(data);
    });

    // Friend added
    this.socket.on('friend-added', (data) => {
      console.log('Friend added:', data);
      this.onFriendAdded?.(data);
    });

    // Friend removed
    this.socket.on('friend-removed', (data) => {
      console.log('Friend removed:', data);
      this.onFriendRemoved?.(data);
    });

    // Friend status changed
    this.socket.on('friend-status-changed', (data) => {
      console.log('Friend status changed:', data);
      this.onFriendStatusChanged?.(data);
    });
  }

  // Callback hooks (set by application)
  onFriendRequestReceived?: (data: any) => void;
  onFriendRequestResponded?: (data: any) => void;
  onFriendAdded?: (data: any) => void;
  onFriendRemoved?: (data: any) => void;
  onFriendStatusChanged?: (data: any) => void;

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const friendsRealtimeService = new FriendsRealtimeService();
export default friendsRealtimeService;
```

---

### Enhancement 2: Remove Unused getFriend Method

**File:** `src/services/friends.service.ts`  
**Line:** ~180

**Current Code:**
```typescript
async getFriend(friendId: string): Promise<Friend> {
  try {
    const response = await apiService.get(`/friends/${friendId}`);
    return response.friend;
  } catch (error) {
    this.handleError('Failed to load friend details', error);
    throw error;
  }
}
```

**Action:** Remove this method entirely since:
1. The backend doesn't implement this endpoint
2. It's likely not being used in the app
3. Friend details can be obtained from the friends list

If you need this functionality, add it to the backend instead:

**Backend File:** `src/friends/controllers/friends.controller.ts`

```typescript
@Get(':friendId')
@ApiOperation({ summary: 'Get friend details', description: 'Get details of a specific friend' })
async getFriend(@Request() req, @Param('friendId') friendId: string) {
  return this.friendsService.getFriend(req.user.userId, friendId);
}
```

---

## Testing the Fixes

After applying the fixes, test the following flows:

### Test 1: Friends List
```bash
# Should now work
GET http://192.168.18.52:3000/friends/list
Authorization: Bearer <your_token>
```

### Test 2: Accept Friend Request
```bash
# Should now work
POST http://192.168.18.52:3000/friends/request/respond
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "requestId": "actual_request_id",
  "action": "accepted"
}
```

### Test 3: Reject Friend Request
```bash
# Should now work
POST http://192.168.18.52:3000/friends/request/respond
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "requestId": "actual_request_id",
  "action": "rejected"
}
```

### Test 4: Check Friendship Status
```bash
# Should now work
GET http://192.168.18.52:3000/friends/status/<user_id>
Authorization: Bearer <your_token>
```

---

## Complete Updated friends.service.ts

Here's the complete updated version of the friends service:

```typescript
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
      const response = await apiService.post('/friends/request', data);
      return response;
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
      const response = await apiService.get('/friends/requests');
      return {
        incoming: response.incoming || [],
        outgoing: response.outgoing || [],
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
```

---

## Apply These Fixes

Run these commands to apply the fixes:

```bash
# 1. Navigate to your project
cd /Users/linton/Desktop/linton-projects/blowner

# 2. Make a backup
cp src/services/friends.service.ts src/services/friends.service.ts.backup

# 3. Apply the fixes manually (open in your editor)
# OR use the complete updated version above

# 4. Restart your app
npm start
```

---

## Verification

After applying fixes, verify by:

1. **Testing Friends List:**
   - Open Friends screen
   - Should load without errors

2. **Testing Friend Requests:**
   - Send a friend request
   - Accept/reject from another account
   - Should work without errors

3. **Testing Friendship Status:**
   - Check if user is friend
   - Should return correct status

---

## Summary

**Files to Modify:**
- ✅ `src/services/friends.service.ts` - Apply all 4 fixes

**Optional Files to Create:**
- 🔄 `src/services/friends-realtime.service.ts` - For real-time notifications

**Total Changes:** 4 critical fixes in 1 file

**Estimated Time:** 10-15 minutes

**Risk Level:** Low (simple endpoint changes)

---

**Last Updated:** October 16, 2025

