# Call Ringing System - Flow Diagram

## Complete Call Flow Visualization

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CALL RINGING SYSTEM FLOW                           │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐                                                 ┌──────────────┐
│   User A     │                                                 │   User B     │
│  (Caller)    │                                                 │  (Receiver)  │
└──────┬───────┘                                                 └──────┬───────┘
       │                                                                │
       │ 1. Opens "Call a Friend"                                      │
       │    Selects User B from list                                   │
       │                                                                │
       │ 2. handleStartCallWithFriend()                                │
       ├─────────────────────────────────┐                             │
       │                                 │                             │
       │  - Generate roomId              │                             │
       │  - Get userName                 │                             │
       │                                 │                             │
       │ 3. signalingService.initiateCall()                            │
       ├──────────────────────────────────────────────┐                │
       │                                              │                │
       │  Event: "initiate-call"                     │                │
       │  Payload: {                                 │                │
       │    targetUserId: "user-b-id",               │                │
       │    roomId: "ABC123",                        │                │
       │    callerName: "Alice"                      │                │
       │  }                                          │                │
       │                                              ▼                │
       │                                    ┌──────────────────┐       │
       │                                    │  Signaling       │       │
       │                                    │  Server          │       │
       │                                    │  (Socket.IO)     │       │
       │                                    └────────┬─────────┘       │
       │                                             │                 │
       │                                             │ 4. Find User B  │
       │                                             │    socket       │
       │                                             │                 │
       │                                             │ 5. Emit event   │
       │                                             │                 │
       │                                             ▼                 │
       │                                    Event: "incoming-call"     │
       │                                    Payload: {                 │
       │                                      callerId: "user-a-id",   │
       │                                      callerName: "Alice",     │
       │                                      roomId: "ABC123"         │
       │                                    }                          │
       │                                             │                 │
       │ 6. Server responds                          │                 │
       │    { success: true }                        │                 │
       │◄────────────────────────────────────────────┤                 │
       │                                             │                 │
       │ 7. Alert: "Calling Alice..."                │                 ▼
       │    Enter video call room                    │      ┌─────────────────────┐
       │                                             │      │ IncomingCallScreen  │
       │ ┌───────────────────┐                      │      │                     │
       │ │ VideoCall Screen  │                      │      │  📞 Incoming Call   │
       │ │                   │                      │      │                     │
       │ │ [Waiting...]      │                      │      │     [Avatar]        │
       │ │                   │                      │      │      Alice          │
       │ └───────────────────┘                      │      │                     │
       │                                             │      │  [Ringing...]       │
       │                                             │      │   📳 Vibrating      │
       │                                             │      │                     │
       │                                             │      │  [Reject] [Accept]  │
       │                                             │      └──────────┬──────────┘
       │                                             │                 │
       │                                             │                 │
       │                      ┌──────────────────────┴─────────────────┴────┐
       │                      │                                              │
       │                      ▼                                              ▼
       │              User B Clicks REJECT                        User B Clicks ACCEPT
       │                      │                                              │
       │                      │                                              │
       │              8a. signalingService                          8b. signalingService
       │                  .rejectCall()                                 .acceptCall()
       │                      │                                              │
       │                      ▼                                              ▼
       │              Event: "reject-call"                        Event: "accept-call"
       │              Payload: {                                  Payload: {
       │                callerId: "user-a-id",                      callerId: "user-a-id",
       │                roomId: "ABC123"                             roomId: "ABC123"
       │              }                                            }
       │                      │                                              │
       │                      ▼                                              ▼
       │              ┌──────────────────┐                         ┌──────────────────┐
       │              │  Signaling       │                         │  Signaling       │
       │              │  Server          │                         │  Server          │
       │              └────────┬─────────┘                         └────────┬─────────┘
       │                       │                                            │
       │                       │ 9a. Find User A socket                     │ 9b. Find User A socket
       │                       │                                            │
       │                       ▼                                            ▼
       │              Event: "call-rejected"                       Event: "call-accepted"
       │              Payload: {                                   Payload: {
       │                userId: "user-b-id",                         userId: "user-b-id",
       │                roomId: "ABC123",                            roomId: "ABC123"
       │                reason: "User declined"                    }
       │              }                                                     │
       │                       │                                            │
       │◄──────────────────────┘                                            │
       │                                                                    │
       │ 10a. Alert: "Call Declined"                                       │
       │      Return to HomeScreen                                         │
       │                                                                    │
       │◄───────────────────────────────────────────────────────────────────┘
       │
       │ 10b. Alert: "Call Accepted"
       │      Both users in same room
       │
       │                          11. WebRTC Connection
       │◄──────────────────────────────────────────────────────────────────┐
       │                                                                    │
       │  - Exchange SDP offers/answers                                    │
       │  - Exchange ICE candidates                                        │
       │  - Establish peer-to-peer connection                              │
       │                                                                    │
       │ ┌───────────────────┐                          ┌───────────────────┐
       │ │ VideoCall Screen  │                          │ VideoCall Screen  │
       │ │                   │                          │                   │
       │ │ [User B's Video]  │◄────────────────────────►│ [User A's Video]  │
       │ │                   │   Video/Audio Stream     │                   │
       │ │ [User A Preview]  │                          │ [User B Preview]  │
       │ │                   │                          │                   │
       │ │ [🎤] [📞] [📹] [🔄]│                          │ [🎤] [📞] [📹] [🔄]│
       │ └───────────────────┘                          └───────────────────┘
       │                                                                    │
       ▼                                                                    ▼
   [Call Active]                                                      [Call Active]
```

## State Transitions

### User A (Caller) States

```
HomeScreen
    ↓ (Click "Call a Friend")
FriendsListScreen
    ↓ (Select friend)
[Initiating call...]
    ↓ (Call sent)
VideoCallScreen (Waiting)
    ├─→ (Call accepted) → VideoCallScreen (Connected)
    └─→ (Call rejected) → HomeScreen (Alert shown)
```

### User B (Receiver) States

```
HomeScreen
    ↓ (Incoming call received)
IncomingCallScreen (Ringing + Vibrating)
    ├─→ (Accept) → VideoCallScreen (Connected)
    └─→ (Reject) → HomeScreen
```

## Component Interaction Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                          App.tsx                                │
│                                                                 │
│  States:                                                        │
│  - currentScreen                                                │
│  - incomingCallConfig                                           │
│  - callConfig                                                   │
│  - isSignalingServiceReady                                      │
│                                                                 │
│  Services:                                                      │
│  - signalingService (connected on login)                        │
│                                                                 │
│  Event Listeners:                                               │
│  - signalingService.onIncomingCall() → Show IncomingCallScreen │
│  - signalingService.onCallAccepted() → Show alert              │
│  - signalingService.onCallRejected() → Show alert + go home    │
└────────────┬──────────────────────────────┬─────────────────────┘
             │                              │
             ▼                              ▼
┌────────────────────────┐    ┌────────────────────────────┐
│  IncomingCallScreen    │    │  VideoCall                 │
│                        │    │                            │
│  Props:                │    │  Props:                    │
│  - callerName          │    │  - roomId                  │
│  - callerId            │    │  - userId                  │
│  - roomId              │    │  - onLeave                 │
│  - onAccept            │    │                            │
│  - onReject            │    │  Features:                 │
│                        │    │  - WebRTC connection       │
│  Features:             │    │  - Video/audio streams     │
│  - Animated UI         │    │  - Controls (mute/video)   │
│  - Vibration           │    └────────────────────────────┘
│  - Accept/Reject       │
└────────┬───────────────┘
         │
         ▼
┌────────────────────────┐
│  signalingService      │
│                        │
│  Methods:              │
│  - initiateCall()      │
│  - acceptCall()        │
│  - rejectCall()        │
│                        │
│  Listeners:            │
│  - onIncomingCall()    │
│  - onCallAccepted()    │
│  - onCallRejected()    │
│  - onCallCancelled()   │
└────────┬───────────────┘
         │
         ▼
┌────────────────────────┐
│  Socket.IO Client      │
│                        │
│  Events Emitted:       │
│  - initiate-call       │
│  - accept-call         │
│  - reject-call         │
│                        │
│  Events Received:      │
│  - incoming-call       │
│  - call-accepted       │
│  - call-rejected       │
└────────┬───────────────┘
         │
         │ WebSocket Connection
         │
         ▼
┌────────────────────────┐
│  Backend Server        │
│  (Socket.IO)           │
│                        │
│  Event Handlers:       │
│  - initiate-call       │
│  - accept-call         │
│  - reject-call         │
│                        │
│  Data Store:           │
│  - userSocketMap       │
│  (userId → socketId)   │
└────────────────────────┘
```

## Data Flow

### 1. Call Initiation
```javascript
Frontend (User A)
  ↓
signalingService.initiateCall(friendId, roomId, userName)
  ↓
Socket.emit('initiate-call', { targetUserId, roomId, callerName })
  ↓
Backend receives 'initiate-call'
  ↓
Backend finds User B's socket
  ↓
Backend emits 'incoming-call' to User B
  ↓
Frontend (User B) receives 'incoming-call'
  ↓
App.tsx updates state: incomingCallConfig
  ↓
Renders IncomingCallScreen
```

### 2. Call Acceptance
```javascript
Frontend (User B) clicks Accept
  ↓
signalingService.acceptCall(callerId, roomId)
  ↓
Socket.emit('accept-call', { callerId, roomId })
  ↓
Backend receives 'accept-call'
  ↓
Backend finds User A's socket
  ↓
Backend emits 'call-accepted' to User A
  ↓
Frontend (User A) receives 'call-accepted'
  ↓
App.tsx shows alert
  ↓
Both users join VideoCall with same roomId
  ↓
WebRTC peer connection established
```

### 3. Call Rejection
```javascript
Frontend (User B) clicks Reject
  ↓
signalingService.rejectCall(callerId, roomId)
  ↓
Socket.emit('reject-call', { callerId, roomId })
  ↓
Backend receives 'reject-call'
  ↓
Backend finds User A's socket
  ↓
Backend emits 'call-rejected' to User A
  ↓
Frontend (User A) receives 'call-rejected'
  ↓
App.tsx shows "Call Declined" alert
  ↓
User A returns to HomeScreen
```

## Timing Diagram

```
Time →

User A:    [Home] ─→ [Call] ──────────────→ [Video] ───────────────────────→
           
User B:    [Home] ────────→ [Ringing] ─→ [Video] ───────────────────────→

Server:    [Idle] ─→ [Forward] ─→ [Forward] ─→ [Relay] ───────────────→
                      initiate     accept      WebRTC signals

Events:       │          │           │            │
              │          │           │            │
          initiate   incoming    accept      call-accepted
           -call      -call       -call
```

## Error Handling

```
Call Initiation Failed
├─→ User not found → Alert: "User not found or offline"
├─→ User offline → Alert: "User is not available"
├─→ Network error → Alert: "Failed to initiate call"
└─→ Server error → Alert: "Server error"

Call Acceptance Failed
├─→ Caller disconnected → Alert: "Caller disconnected"
├─→ Caller not found → Alert: "Caller not found"
└─→ Server error → Alert: "Failed to accept call"

Call Rejection
└─→ Always returns to HomeScreen (graceful)
```

## Network Protocol

```
WebSocket (Socket.IO) over TCP
├─→ Transport: WebSocket (fallback to polling)
├─→ Port: 3000 (configurable)
├─→ Namespace: /signaling
└─→ Events:
    ├─→ Client → Server
    │   ├─ initiate-call
    │   ├─ accept-call
    │   ├─ reject-call
    │   ├─ offer (WebRTC)
    │   ├─ answer (WebRTC)
    │   └─ ice-candidate (WebRTC)
    │
    └─→ Server → Client
        ├─ incoming-call
        ├─ call-accepted
        ├─ call-rejected
        ├─ offer (WebRTC)
        ├─ answer (WebRTC)
        └─ ice-candidate (WebRTC)
```

## Summary

This call ringing system provides a complete, production-ready solution for:
- **Notifying users** of incoming calls
- **User interaction** with accept/reject options
- **Real-time signaling** between caller and receiver
- **Graceful error handling** for all edge cases
- **Visual feedback** with animations and vibrations

The system is modular, maintainable, and ready for production use! 🚀

