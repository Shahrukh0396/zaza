# Call Ringing System Implementation

## Overview
This document describes the call ringing system that allows users to receive incoming call notifications with a ringing UI, sound, and vibration.

## Features
- ✅ Incoming call screen with animated UI
- ✅ Vibration pattern for incoming calls
- ✅ Accept/Reject call functionality
- ✅ Signaling service for call invitations
- ✅ Real-time call status updates

## Frontend Implementation (Completed)

### 1. IncomingCallScreen Component
**File**: `src/screens/IncomingCallScreen.tsx`

A full-screen modal that displays when receiving an incoming call:
- Pulsing avatar animation
- Caller name and room ID display
- Vibration pattern (continuous)
- Accept (green) and Reject (red) buttons
- Ringing indicator with animated dot

### 2. Signaling Service Updates
**File**: `src/services/signaling.service.ts`

New methods added:
- `initiateCall(targetUserId, roomId, callerName, callback)` - Send call invitation to a user
- `acceptCall(callerId, roomId, callback)` - Accept an incoming call
- `rejectCall(callerId, roomId, callback)` - Reject an incoming call

New event listeners:
- `onIncomingCall(callback)` - Listen for incoming call notifications
- `onCallAccepted(callback)` - Listen for call acceptance
- `onCallRejected(callback)` - Listen for call rejection
- `onCallCancelled(callback)` - Listen for cancelled calls

### 3. App.tsx Integration
**File**: `App.tsx`

Changes:
- Added `incomingCall` screen state
- Added `IncomingCallConfig` interface
- Added `isSignalingServiceReady` state
- Initialized signaling service on user login
- Listen for incoming calls and show IncomingCallScreen
- Updated `handleStartCallWithFriend` to notify the friend via signaling
- Added `handleAcceptCall` and `handleRejectCall` handlers
- Disconnect signaling service on logout

## Backend Implementation Required

### Server Events to Implement

Your signaling server needs to handle these events:

#### 1. **initiate-call** (Client → Server)
When a user wants to call someone.

**Request payload:**
```javascript
{
  targetUserId: string,  // The user ID to call
  roomId: string,        // The room ID for the call
  callerName: string     // The caller's display name
}
```

**Server actions:**
1. Validate that `targetUserId` exists and is online
2. Find the socket connection for `targetUserId`
3. Emit `incoming-call` event to the target user's socket
4. Send response to caller

**Response:**
```javascript
{
  success: boolean,
  message?: string
}
```

**Emit to target user:**
```javascript
socket.to(targetUserSocketId).emit('incoming-call', {
  callerId: callerSocketId,
  callerName: callerName,
  roomId: roomId
});
```

#### 2. **accept-call** (Client → Server)
When a user accepts an incoming call.

**Request payload:**
```javascript
{
  callerId: string,  // The caller's socket/user ID
  roomId: string     // The room ID for the call
}
```

**Server actions:**
1. Find the caller's socket connection
2. Emit `call-accepted` event to the caller
3. Send response to accepter

**Response:**
```javascript
{
  success: boolean
}
```

**Emit to caller:**
```javascript
socket.to(callerSocketId).emit('call-accepted', {
  userId: accepterUserId,
  roomId: roomId
});
```

#### 3. **reject-call** (Client → Server)
When a user rejects an incoming call.

**Request payload:**
```javascript
{
  callerId: string,  // The caller's socket/user ID
  roomId: string     // The room ID for the call
}
```

**Server actions:**
1. Find the caller's socket connection
2. Emit `call-rejected` event to the caller
3. Send response to rejecter

**Response:**
```javascript
{
  success: boolean
}
```

**Emit to caller:**
```javascript
socket.to(callerSocketId).emit('call-rejected', {
  userId: rejecterUserId,
  roomId: roomId,
  reason: 'User declined the call'
});
```

#### 4. **call-cancelled** (Optional - Server → Client)
If the caller hangs up before the receiver answers.

**Emit to receiver:**
```javascript
socket.to(receiverSocketId).emit('call-cancelled', {
  callerId: callerUserId,
  roomId: roomId
});
```

### Example Node.js/Socket.IO Implementation

```javascript
// In your signaling server (e.g., server.js)

io.of('/signaling').on('connection', (socket) => {
  console.log('User connected:', socket.id);
  
  // Store user ID mapping
  let currentUserId = null;
  
  socket.on('join-room', ({ roomId, userId }, callback) => {
    currentUserId = userId;
    socket.join(roomId);
    
    // Store user-socket mapping (you might use Redis or in-memory store)
    userSocketMap.set(userId, socket.id);
    
    callback({ success: true, roomSize: io.sockets.adapter.rooms.get(roomId)?.size || 1 });
  });
  
  // Handle call initiation
  socket.on('initiate-call', async ({ targetUserId, roomId, callerName }, callback) => {
    console.log(`📞 ${callerName} calling ${targetUserId}`);
    
    // Find target user's socket
    const targetSocketId = userSocketMap.get(targetUserId);
    
    if (targetSocketId) {
      // Send incoming call to target user
      io.of('/signaling').to(targetSocketId).emit('incoming-call', {
        callerId: currentUserId,
        callerName: callerName,
        roomId: roomId
      });
      
      callback({ success: true, message: 'Call initiated' });
    } else {
      callback({ success: false, message: 'User not available' });
    }
  });
  
  // Handle call acceptance
  socket.on('accept-call', ({ callerId, roomId }, callback) => {
    console.log(`✅ User ${currentUserId} accepted call from ${callerId}`);
    
    const callerSocketId = userSocketMap.get(callerId);
    
    if (callerSocketId) {
      io.of('/signaling').to(callerSocketId).emit('call-accepted', {
        userId: currentUserId,
        roomId: roomId
      });
      
      callback({ success: true });
    } else {
      callback({ success: false, message: 'Caller not found' });
    }
  });
  
  // Handle call rejection
  socket.on('reject-call', ({ callerId, roomId }, callback) => {
    console.log(`❌ User ${currentUserId} rejected call from ${callerId}`);
    
    const callerSocketId = userSocketMap.get(callerId);
    
    if (callerSocketId) {
      io.of('/signaling').to(callerSocketId).emit('call-rejected', {
        userId: currentUserId,
        roomId: roomId,
        reason: 'Call declined'
      });
      
      callback({ success: true });
    } else {
      callback({ success: false, message: 'Caller not found' });
    }
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    if (currentUserId) {
      userSocketMap.delete(currentUserId);
    }
  });
});
```

### User-Socket ID Mapping

You need to maintain a mapping between user IDs and socket IDs. Options:

1. **In-Memory Map** (simple, for single server):
```javascript
const userSocketMap = new Map();
```

2. **Redis** (recommended for multiple servers):
```javascript
// Store mapping
await redisClient.set(`user:socket:${userId}`, socketId, 'EX', 3600);

// Retrieve mapping
const socketId = await redisClient.get(`user:socket:${userId}`);
```

3. **Socket.IO Adapter** (for distributed systems):
Use the Socket.IO Redis adapter for multi-server setups.

## Testing the Implementation

### Test Case 1: Successful Call
1. User A logs in
2. User B logs in
3. User A goes to "Call a Friend" and selects User B
4. User B receives incoming call screen with vibration
5. User B clicks "Accept"
6. Both users enter the video call room

### Test Case 2: Rejected Call
1. User A initiates call to User B
2. User B receives incoming call screen
3. User B clicks "Reject"
4. User A sees "Call Declined" alert
5. Both users return to home screen

### Test Case 3: User Offline
1. User A tries to call User B (offline)
2. User A sees "User not available" message
3. Call is not initiated

## Configuration

Update your server URL in the app:

**File**: `App.tsx` (line 188)
```typescript
const SERVER_URL = 'http://192.168.18.52:3000';
```

Change to your actual server address.

## Future Enhancements

Potential improvements:
- [ ] Add ringing sound/audio
- [ ] Call timeout (auto-reject after 30 seconds)
- [ ] Push notifications for calls when app is in background
- [ ] Call history and missed calls
- [ ] Multiple simultaneous calls
- [ ] Group calls
- [ ] Caller profile picture
- [ ] Custom ringtones

## Troubleshooting

### Issue: Incoming call screen doesn't appear
- Check that signaling service is connected (look for "✅ Signaling service connected" in console)
- Verify server is handling `initiate-call` event
- Check that user ID mapping is correct

### Issue: Vibration doesn't work
- Ensure device vibration is enabled in settings
- iOS has limitations on vibration patterns (will use single vibration)
- Android supports custom vibration patterns

### Issue: Call doesn't connect after accepting
- Verify room ID is the same for both users
- Check WebRTC peer connection logs
- Ensure STUN/TURN servers are accessible

## Notes

- The frontend implementation is complete and ready to use
- Backend signaling server needs to implement the 4 events described above
- The system uses the same WebRTC infrastructure as existing calls
- User must be logged in for the signaling service to initialize
- Service disconnects automatically on logout

