# WebRTC Broadcast System Integration

## Overview

The broadcast system has been successfully integrated into your React Native app. This system allows users to start instant one-way broadcasts that receivers can watch and optionally join for interactive two-way communication.

## Features Implemented

### 1. **Instant Broadcasting**
- Users can start broadcasting to another user immediately
- No need to wait for the receiver to accept
- Broadcaster's stream starts flowing right away

### 2. **Passive Auto-Connect for Receivers**
- When a broadcast starts, the receiver automatically receives a notification
- Receiver can choose to watch or ignore
- Connection is established automatically when watching

### 3. **Lazy Join (Interactive Mode)**
- Receivers start in watch-only mode (receiving broadcaster's stream)
- Can upgrade to interactive mode by clicking "Join Broadcast"
- Enables two-way communication (both video and audio)

### 4. **WebRTC Renegotiation**
- Seamless transition from one-way to two-way communication
- Handled automatically by the broadcast service
- SDP renegotiation for adding/removing tracks

### 5. **Media Controls**
- Toggle audio on/off
- Toggle video on/off
- Switch between front/back camera
- End broadcast/leave broadcast

## Files Created/Modified

### New Files

1. **`src/services/broadcast.service.ts`**
   - Core broadcast service with WebRTC and Socket.IO integration
   - Handles all broadcast lifecycle events
   - Manages peer connections and media streams
   - React Native WebRTC compatible

2. **`src/screens/BroadcastScreen.tsx`**
   - Screen for starting and managing broadcasts
   - Shows broadcaster's local stream
   - Displays receiver info when connected
   - Supports interactive mode with remote stream

3. **`src/screens/ReceiveBroadcastScreen.tsx`**
   - Screen for receiving and watching broadcasts
   - Auto-connects to incoming broadcasts
   - "Join Broadcast" button for interactive mode
   - Shows both local and remote streams in interactive mode

4. **`BROADCAST_INTEGRATION.md`**
   - This comprehensive documentation file

### Modified Files

1. **`App.tsx`**
   - Added broadcast service initialization
   - Integrated broadcast screens into navigation
   - Added incoming broadcast notification handler
   - Added broadcast state management

2. **`src/screens/HomeScreen.tsx`**
   - Added broadcast section with input for target user ID
   - "Start Broadcast" button
   - "View Active Broadcasts" button
   - Conditional rendering based on broadcast service availability

3. **`src/config/api.config.ts`**
   - Added broadcast WebSocket events documentation
   - Listed all broadcast-related events

## Architecture

### Broadcast Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    BROADCASTER FLOW                          │
└─────────────────────────────────────────────────────────────┘

1. User enters target user ID and clicks "Start Broadcast"
2. App.tsx → BroadcastScreen
3. BroadcastScreen initializes broadcast service
4. broadcast.service.ts:
   - Gets local media stream (video + audio)
   - Creates RTCPeerConnection
   - Adds local tracks with SENDONLY direction
   - Creates SDP offer
   - Sends to backend via Socket.IO
5. Backend forwards offer to receiver
6. Receiver sends back SDP answer
7. ICE candidates exchanged
8. Connection established - broadcaster is live!

┌─────────────────────────────────────────────────────────────┐
│                     RECEIVER FLOW                            │
└─────────────────────────────────────────────────────────────┘

1. Backend sends 'incoming-broadcast' event
2. App.tsx shows alert notification
3. User chooses to "Watch"
4. App.tsx → ReceiveBroadcastScreen
5. ReceiveBroadcastScreen (auto-connect):
   - Creates RTCPeerConnection
   - Sets up ontrack handler for remote stream
   - Sets remote description (broadcaster's offer)
   - Creates SDP answer with RECVONLY
   - Sends answer to broadcaster
6. ICE candidates exchanged
7. Connection established - watching broadcast!

┌─────────────────────────────────────────────────────────────┐
│              INTERACTIVE MODE (JOIN) FLOW                    │
└─────────────────────────────────────────────────────────────┘

RECEIVER SIDE:
1. User clicks "Join Broadcast" button
2. broadcast.service.ts sends 'join-broadcast' event
3. Backend notifies broadcaster with 'receiver-joined'
4. Waits for renegotiation offer from broadcaster

BROADCASTER SIDE:
1. Receives 'receiver-joined' event
2. Updates peer connection:
   - Changes transceiver direction to SENDRECV
   - Sets up ontrack handler for receiver's stream
3. Creates new SDP offer
4. Sends 'renegotiate' event with offer

RECEIVER SIDE (cont.):
1. Receives 'renegotiate' event with offer
2. Gets local media stream (camera + microphone)
3. Adds local tracks to peer connection
4. Sets remote description (new offer)
5. Creates SDP answer
6. Sends 'renegotiate' event with answer

BOTH SIDES:
- New ICE candidates exchanged
- Both can now see and hear each other
- Mode changed to 'interactive'
```

## Backend Events

### Events Emitted by Client

| Event | Direction | Description | Payload |
|-------|-----------|-------------|---------|
| `start-broadcast` | Client → Server | Start a new broadcast | `{ targetUserId, callType, sdp }` |
| `broadcast-answer` | Client → Server | Receiver's answer to broadcast offer | `{ callId, targetUserId, sdp }` |
| `join-broadcast` | Client → Server | Receiver wants to join interactively | `{ callId, broadcasterId }` |
| `renegotiate` | Client → Server | Renegotiation offer/answer | `{ callId, targetUserId, sdp, newMode }` |
| `end-broadcast` | Client → Server | End an active broadcast | `{ callId }` |
| `ice-candidate` | Client → Server | ICE candidate for connection | `{ target, candidate, sender }` |
| `get-active-broadcasts` | Client → Server | Query active broadcasts | `{}` |

### Events Received by Client

| Event | Direction | Description | Payload |
|-------|-----------|-------------|---------|
| `connected` | Server → Client | Authentication successful | `{ user }` |
| `incoming-broadcast` | Server → Client | Someone is broadcasting to you | `{ callId, broadcasterId, broadcasterEmail, broadcasterUsername, sdp, callType }` |
| `broadcast-answer` | Server → Client | Receiver answered your broadcast | `{ callId, sdp, receiverEmail, receiverUsername }` |
| `receiver-joined` | Server → Client | Receiver wants to join interactively | `{ callId, receiverId, receiverEmail, receiverUsername, requestRenegotiation }` |
| `renegotiate` | Server → Client | Renegotiation request | `{ callId, sdp, senderId, senderEmail, newMode }` |
| `broadcast-ended` | Server → Client | Broadcast has ended | `{ callId, reason, endedBy }` |
| `ice-candidate` | Server → Client | ICE candidate from peer | `{ sender, candidate }` |

## Usage Guide

### For Broadcasters

1. **Navigate to Home Screen**
   - Enter the target user's ID in the "Start a Broadcast" field
   - Click "📡 Start Broadcast"

2. **Broadcasting Screen**
   - Your video stream will appear
   - Wait for the receiver to connect
   - When connected, you'll see a notification
   - Control audio/video with the buttons at the bottom

3. **Interactive Mode**
   - If the receiver joins, you'll get an alert
   - Their video will appear in a small window
   - You can now have a two-way conversation

4. **End Broadcast**
   - Click the red "📴" button
   - Confirm to end the broadcast

### For Receivers

1. **Incoming Broadcast Notification**
   - You'll get an alert when someone broadcasts to you
   - Choose "Watch" to view the broadcast
   - Or "Ignore" to dismiss

2. **Watching Broadcast**
   - Broadcaster's video stream will appear
   - You're in watch-only mode (they can't see/hear you)
   - See the "LIVE" indicator

3. **Join Interactive Mode**
   - Click "🎤 Join Broadcast" button
   - Grant camera/microphone permissions
   - Wait for connection upgrade
   - Now you can communicate back!

4. **Leave Broadcast**
   - Click the red "👋" button
   - Confirm to leave

### View Active Broadcasts

1. From Home Screen, click "📺 View Active Broadcasts"
2. See how many broadcasts you have:
   - **Incoming**: Broadcasts you're receiving
   - **Outgoing**: Broadcasts you're sending

## Configuration

### Backend URL

Update the backend URL in `src/config/api.config.ts`:

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://192.168.18.52:3000', // Change to your backend URL
  // ...
};
```

### Authentication

The broadcast service requires authentication. Make sure:
1. User is logged in
2. Valid JWT token is stored in AsyncStorage
3. Backend accepts the token for WebSocket connections

### WebRTC Configuration

Default configuration in `broadcast.service.ts`:

```typescript
private rtcConfig: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    // Add TURN servers for production
  ],
  iceCandidatePoolSize: 10,
};
```

**For Production:**
- Add TURN servers for better connectivity
- Update ICE server configuration
- Consider using your own STUN/TURN servers

## Permissions

### Android

Required in `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.INTERNET" />
```

### iOS

Required in `ios/blowner/Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>We need access to your camera for video broadcasting</string>
<key>NSMicrophoneUsageDescription</key>
<string>We need access to your microphone for audio broadcasting</string>
```

## Troubleshooting

### Broadcast Service Not Ready

**Problem**: Broadcast buttons don't appear on Home Screen

**Solution**:
- Check if user is logged in
- Verify JWT token exists in AsyncStorage
- Check backend connection in logs
- Ensure backend WebSocket server is running

### Connection Failed

**Problem**: Broadcast starts but doesn't connect

**Solution**:
- Check ICE server configuration
- Verify backend is forwarding signaling messages
- Check network connectivity
- Try adding TURN servers for NAT traversal

### No Video/Audio

**Problem**: Broadcast connects but no media

**Solution**:
- Check camera/microphone permissions
- Verify media tracks are added to peer connection
- Check if tracks are enabled
- Look for errors in console logs

### Renegotiation Fails

**Problem**: Can't join broadcast for interactive mode

**Solution**:
- Check if broadcaster supports renegotiation
- Verify SDP offer/answer exchange
- Check ICE candidate exchange
- Ensure both peers support the same codecs

## API Integration with Backend

### Expected Backend Endpoints

The backend should have a WebSocket namespace at `/signaling` that handles:

1. **Authentication**
   - Socket.IO auth middleware
   - Validates JWT token
   - Attaches user info to socket

2. **Broadcast Management**
   - Stores active broadcasts
   - Forwards signaling messages
   - Handles user joins/leaves
   - Manages broadcast lifecycle

3. **Events Handling**
   - All events listed in "Backend Events" section above
   - Proper room management
   - Error handling and validation

### Backend Requirements

- **NestJS** backend with Socket.IO Gateway
- **WebRTC signaling** support
- **JWT authentication** for WebSocket connections
- **User management** for targeting broadcasts
- **Call/Broadcast state** management

## Testing Checklist

- [ ] User can start a broadcast
- [ ] Receiver gets notification
- [ ] Receiver can watch broadcast
- [ ] Broadcaster sees when receiver connects
- [ ] Receiver can join for interactive mode
- [ ] Both see/hear each other in interactive mode
- [ ] Audio toggle works
- [ ] Video toggle works
- [ ] Camera switch works
- [ ] Broadcaster can end broadcast
- [ ] Receiver can leave broadcast
- [ ] Multiple broadcasts can coexist
- [ ] Reconnection works after network issues
- [ ] Proper cleanup on disconnect

## Next Steps

1. **Test with Backend**
   - Ensure backend implements all required events
   - Test with real users on different networks
   - Verify ICE candidate exchange

2. **Add TURN Servers**
   - Configure production TURN servers
   - Test NAT traversal
   - Improve connection reliability

3. **Enhance UI**
   - Add user search/selection
   - Create broadcast list screen
   - Show active broadcast indicators
   - Add broadcast statistics (viewers, duration, etc.)

4. **Add Features**
   - Screen sharing
   - Multiple receivers (group broadcast)
   - Recording broadcasts
   - Broadcast scheduling
   - Chat during broadcasts

5. **Performance Optimization**
   - Bandwidth management
   - Quality adaptation
   - Battery optimization
   - Background mode handling

## Security Considerations

1. **Authentication**
   - Always validate JWT tokens
   - Check user permissions before broadcasting
   - Implement rate limiting

2. **Privacy**
   - Only allow broadcasts to users who have consented
   - Add block/report functionality
   - Respect user privacy settings

3. **Data Protection**
   - Use DTLS-SRTP for media encryption (WebRTC default)
   - Secure WebSocket connections (WSS in production)
   - Don't expose sensitive user data

## Performance Tips

1. **Video Quality**
   - Start with lower resolution for faster connection
   - Implement adaptive bitrate
   - Monitor bandwidth and adjust

2. **Battery Life**
   - Use hardware encoding when available
   - Reduce frame rate if needed
   - Implement background mode properly

3. **Network**
   - Handle network changes gracefully
   - Implement reconnection logic
   - Show connection quality indicators

## Support and Documentation

For more information about the WebRTC implementation:
- React Native WebRTC: https://github.com/react-native-webrtc/react-native-webrtc
- Socket.IO Client: https://socket.io/docs/v4/client-api/
- WebRTC API: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API

---

**Integration completed successfully! 🎉**

The broadcast system is now ready to use. Make sure your backend is running and properly configured to handle the WebSocket events.


