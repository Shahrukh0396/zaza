# WebRTC Broadcast Quick Start Guide

## ✅ What's Been Implemented

Your React Native app now has a complete WebRTC broadcasting system integrated! Here's what you can do:

### 🎬 Broadcasting Features
- **Instant Broadcasting**: Start streaming to users immediately
- **Passive Receiving**: Auto-connect when receiving broadcasts
- **Interactive Mode**: Receivers can join for two-way communication
- **Media Controls**: Toggle audio/video, switch cameras
- **Notifications**: Get alerts for incoming broadcasts

## 🚀 Quick Start

### 1. Backend Setup

Make sure your backend is running with the updated WebRTC broadcast features:

```bash
cd ~/Desktop/linton-projects/blowner-backend
npm install
npm run start:dev
```

The backend should be running on `http://localhost:3000` (or your configured URL).

### 2. Update Backend URL (if needed)

Edit `src/config/api.config.ts`:

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://YOUR_IP:3000', // Update this
  // ...
};
```

### 3. Run the App

```bash
# Install dependencies (if not already done)
npm install

# For Android
npm run android

# For iOS
npm run ios
```

## 📱 How to Use

### Starting a Broadcast

1. **Log in** to the app
2. On the **Home Screen**, scroll to the "BROADCAST" section
3. **Enter target user ID** in the text field
4. Click **"📡 Start Broadcast"**
5. Your camera will activate and you'll start broadcasting!

### Receiving a Broadcast

1. When someone broadcasts to you, you'll get a **notification alert**
2. Click **"Watch"** to view the broadcast
3. You'll see their live stream
4. (Optional) Click **"🎤 Join Broadcast"** to enable two-way communication

### Interactive Mode

1. As a **receiver**, click **"Join Broadcast"** button
2. Grant **camera/microphone permissions**
3. Wait for connection upgrade
4. Now both users can see and hear each other!

## 🎨 UI Overview

### Home Screen
- **Regular Video Call Section** (existing)
  - Join Room / Create New Room
  
- **NEW: Broadcast Section**
  - Input field for target user ID
  - "Start Broadcast" button
  - "View Active Broadcasts" button

### Broadcast Screen (Broadcaster)
- Full-screen view of your camera
- **LIVE** indicator badge
- Status bar showing connection state
- Viewer info when receiver connects
- Small window showing receiver's video (in interactive mode)
- Control buttons:
  - 🎤 Mute/Unmute
  - 📴 End Broadcast (red button)
  - 📹 Video On/Off
  - 🔄 Switch Camera

### Receive Broadcast Screen (Receiver)
- Full-screen view of broadcaster's stream
- **LIVE** indicator badge
- **"Join Broadcast"** button (for interactive mode)
- Small window showing your video (in interactive mode)
- Control buttons:
  - 🎤 Mute/Unmute (interactive mode only)
  - 📹 Video On/Off (interactive mode only)
  - 🔄 Switch Camera (interactive mode only)
  - 👋 Leave Broadcast (red button)

## 🔧 Important Notes

### Authentication Required
The broadcast service requires:
- User must be **logged in**
- Valid **JWT token** in AsyncStorage
- Backend must accept the token for WebSocket connections

### User IDs
To broadcast to someone, you need their **user ID**. This is typically:
- MongoDB `_id` field
- User's database ID
- Can be found in the user profile

**Note**: In a production app, you'd typically have:
- User search functionality
- Contact list
- Recent users list
- User selection UI

For testing, you can:
- Use MongoDB Compass to get user IDs
- Add a user list screen
- Log user IDs during login

### Network Requirements
- Both users should be on accessible networks
- STUN servers are configured for NAT traversal
- For production, add **TURN servers** for better connectivity

### Permissions
Make sure these permissions are granted:
- **Camera** access
- **Microphone** access
- **Internet** access

## 🧪 Testing the Integration

### Test Checklist

1. **Authentication**
   - [ ] Login works
   - [ ] JWT token is stored
   - [ ] Broadcast service initializes after login

2. **Start Broadcast**
   - [ ] Enter target user ID
   - [ ] Click "Start Broadcast"
   - [ ] Camera activates
   - [ ] Connection establishes

3. **Receive Broadcast**
   - [ ] Notification appears
   - [ ] Click "Watch"
   - [ ] Broadcaster's stream displays
   - [ ] LIVE indicator shows

4. **Interactive Mode**
   - [ ] Click "Join Broadcast"
   - [ ] Camera/mic permissions granted
   - [ ] Local stream appears
   - [ ] Broadcaster sees receiver's stream
   - [ ] Two-way audio/video works

5. **Controls**
   - [ ] Mute/unmute audio
   - [ ] Enable/disable video
   - [ ] Switch camera (front/back)
   - [ ] End/leave broadcast

6. **Edge Cases**
   - [ ] Handle network disconnection
   - [ ] Handle permissions denial
   - [ ] Handle invalid user ID
   - [ ] Handle backend unavailable

## 🐛 Troubleshooting

### "Broadcast service is initializing"
**Problem**: Broadcast buttons don't appear

**Solutions**:
- Make sure you're logged in
- Check if backend is running
- Verify JWT token exists in AsyncStorage
- Check console logs for connection errors

### No notification for incoming broadcasts
**Problem**: Receiver doesn't get notified

**Solutions**:
- Ensure both users are connected to backend
- Check Socket.IO connection in logs
- Verify user IDs are correct
- Check backend is forwarding events properly

### Video doesn't show
**Problem**: Black screen or no video

**Solutions**:
- Check camera permissions
- Verify tracks are added to peer connection
- Check if video is enabled
- Look for errors in console

### Can't join interactive mode
**Problem**: Join button doesn't work

**Solutions**:
- Grant camera/microphone permissions
- Check network connection
- Verify backend supports renegotiation
- Check console for errors

## 📁 New Files Created

```
src/
├── services/
│   └── broadcast.service.ts         # Core broadcast service
├── screens/
│   ├── BroadcastScreen.tsx          # Broadcaster view
│   └── ReceiveBroadcastScreen.tsx   # Receiver view
└── config/
    └── api.config.ts                # Updated with broadcast endpoints

BROADCAST_INTEGRATION.md             # Detailed documentation
BROADCAST_QUICKSTART.md              # This file
```

## 📄 Modified Files

- `App.tsx` - Added broadcast navigation and handlers
- `src/screens/HomeScreen.tsx` - Added broadcast UI section
- `src/config/api.config.ts` - Added broadcast endpoints

## 🔗 Backend Integration

### Required Backend Events

Your backend should handle these Socket.IO events:

**Client → Server:**
- `start-broadcast`
- `broadcast-answer`
- `join-broadcast`
- `renegotiate`
- `end-broadcast`
- `ice-candidate`
- `get-active-broadcasts`

**Server → Client:**
- `connected`
- `incoming-broadcast`
- `broadcast-answer`
- `receiver-joined`
- `renegotiate`
- `broadcast-ended`
- `ice-candidate`

See `BROADCAST_INTEGRATION.md` for detailed event payloads.

## 🎯 Next Steps

1. **Test the integration** with your backend
2. **Add user selection UI** (search, contacts, etc.)
3. **Implement TURN servers** for production
4. **Add broadcast list screen** for better UX
5. **Enhance notifications** (push notifications, etc.)
6. **Add analytics** (broadcast duration, viewers, etc.)

## 📚 Documentation

- **`BROADCAST_INTEGRATION.md`** - Complete technical documentation
- **`BACKEND_INTEGRATION.md`** - General backend integration guide
- **`AUTHENTICATION_SYSTEM.md`** - Authentication documentation

## 🎉 Ready to Go!

Your app now has a complete broadcast system. Start your backend, run the app, and try broadcasting!

For questions or issues, check the detailed documentation in `BROADCAST_INTEGRATION.md`.

---

**Happy Broadcasting! 📡🎥**


