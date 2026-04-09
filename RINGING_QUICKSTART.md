# Call Ringing System - Quick Start Guide

## 🎯 What Was Implemented

A complete call ringing system that shows an incoming call screen with:
- 📱 Full-screen incoming call UI
- 📳 Vibration notifications
- ✅ Accept/Reject buttons
- 🎭 Animated caller avatar
- 📞 Real-time call signaling

## 📁 Files Created/Modified

### New Files
1. **`src/screens/IncomingCallScreen.tsx`** - Incoming call UI component
2. **`CALL_RINGING_SYSTEM.md`** - Complete documentation
3. **`BACKEND_CALL_SIGNALING.js`** - Ready-to-use backend code
4. **`RINGING_QUICKSTART.md`** - This file

### Modified Files
1. **`src/services/signaling.service.ts`** - Added call signaling methods
2. **`App.tsx`** - Integrated incoming call handling

## 🚀 How to Use (Frontend)

### 1. Call a Friend
```typescript
// From HomeScreen, click "📞 Call a Friend"
// Select a friend from the list
// The friend will receive an incoming call notification
```

### 2. Receive a Call
When someone calls you:
1. **Incoming call screen appears automatically**
2. **Device vibrates continuously**
3. **Choose to Accept ✅ or Reject ❌**

### 3. Accept Call
- Click the green "Accept" button
- You'll enter the video call with the caller

### 4. Reject Call
- Click the red "Reject" button
- The caller is notified that you declined
- You return to the home screen

## ⚙️ Backend Setup

### Quick Setup (Copy-Paste)

1. **Copy the backend code:**
   ```bash
   cp BACKEND_CALL_SIGNALING.js your-backend-folder/
   ```

2. **Or add to your existing Socket.IO server:**
   - Open `BACKEND_CALL_SIGNALING.js`
   - Copy the event handlers for:
     - `initiate-call`
     - `accept-call`
     - `reject-call`
   - Paste into your signaling namespace

3. **Install dependencies (if needed):**
   ```bash
   npm install socket.io express
   ```

4. **Run your server:**
   ```bash
   node your-server.js
   ```

## 🔧 Configuration

### Update Server URL

In **`App.tsx`** (line ~188), update to your server address:

```typescript
const SERVER_URL = 'http://YOUR_SERVER_IP:3000';
```

Example:
```typescript
const SERVER_URL = 'http://192.168.18.52:3000';  // Local network
const SERVER_URL = 'https://api.yourapp.com';    // Production
```

## 📋 Backend Events Reference

### Events Your Server Must Handle

| Event | Direction | Purpose |
|-------|-----------|---------|
| `initiate-call` | Client → Server | User A wants to call User B |
| `incoming-call` | Server → Client | Notify User B of incoming call |
| `accept-call` | Client → Server | User B accepts the call |
| `call-accepted` | Server → Client | Notify User A that call was accepted |
| `reject-call` | Client → Server | User B rejects the call |
| `call-rejected` | Server → Client | Notify User A that call was rejected |

### Example Flow

```
User A (Caller)                Server                User B (Receiver)
      |                          |                          |
      |--- initiate-call ------->|                          |
      |                          |--- incoming-call ------->|
      |                          |                    [Ringing Screen]
      |                          |                          |
      |                          |<---- accept-call --------|
      |<--- call-accepted -------|                          |
      |                          |                          |
   [Join Room]                                        [Join Room]
      |<-------------- WebRTC Connection ------------->|
```

## 🧪 Testing Checklist

- [ ] Two users can log in simultaneously
- [ ] User A can see User B in friends list
- [ ] User A clicks "Call a Friend" → selects User B
- [ ] User B sees incoming call screen
- [ ] User B's device vibrates
- [ ] User B can accept call → both enter video call
- [ ] User B can reject call → User A sees "Call Declined"
- [ ] Server logs show all events correctly

## 🐛 Troubleshooting

### Incoming Call Not Showing

**Check:**
```javascript
// In browser/app console, look for:
"✅ Signaling service connected"
"📞 Incoming call received: { ... }"
```

**Fix:**
- Ensure backend is running and accessible
- Check server URL in App.tsx is correct
- Verify both users are logged in

### No Vibration

**Check:**
- Device vibration is enabled in settings
- App has vibration permissions (Android)

**Note:**
- iOS has limited vibration patterns (single vibration only)
- Android supports custom patterns

### Call Doesn't Connect After Accept

**Check:**
```javascript
// Look for WebRTC connection logs:
"🔗 Creating optimized PeerConnection"
"🎥 Remote track received"
```

**Fix:**
- Verify both users join the same room ID
- Check STUN servers are accessible
- Ensure camera/mic permissions granted

### User Not Found Error

**Check:**
- User B is logged in and online
- Backend has correct user-socket mapping
- User IDs match between caller and backend

## 📱 UI Features

### IncomingCallScreen Components

1. **Pulsing Avatar** - Animated circle with caller's initial
2. **Caller Info** - Name and call type
3. **Ringing Indicator** - Animated dot + "Ringing..." text
4. **Action Buttons** - Large, easy-to-tap Accept/Reject buttons
5. **Room ID Display** - Shows the call room ID

### Animations

- **Pulse Animation** - Avatar scales from 1.0 to 1.2
- **Fade In** - Screen fades in over 300ms
- **Vibration Pattern** - 500ms on, 500ms off, repeat

## 🔒 Security Considerations

1. **Validate User IDs** - Ensure sender can call target
2. **Rate Limiting** - Prevent spam calling
3. **Authentication** - Verify socket connections
4. **Privacy** - Check user privacy settings

### Example Backend Validation

```javascript
socket.on('initiate-call', async ({ targetUserId, roomId, callerName }, callback) => {
  // 1. Check if caller is authenticated
  if (!currentUserId) {
    return callback({ success: false, message: 'Not authenticated' });
  }
  
  // 2. Check if users are friends (optional)
  const areFriends = await checkFriendship(currentUserId, targetUserId);
  if (!areFriends) {
    return callback({ success: false, message: 'Not friends' });
  }
  
  // 3. Check rate limiting
  const recentCalls = await getRecentCalls(currentUserId);
  if (recentCalls > 10) {
    return callback({ success: false, message: 'Too many calls' });
  }
  
  // 4. Proceed with call
  // ...
});
```

## 🎨 Customization

### Change Vibration Pattern

In **`IncomingCallScreen.tsx`**:

```typescript
// Current: 500ms on, 500ms off
const vibrationPattern = [0, 500, 500];

// Longer vibrations
const vibrationPattern = [0, 1000, 500];

// Multiple short bursts
const vibrationPattern = [0, 200, 100, 200, 100, 200];
```

### Change Colors

```typescript
// Avatar color
backgroundColor: '#2196F3',  // Blue (default)
backgroundColor: '#9C27B0',  // Purple
backgroundColor: '#4CAF50',  // Green

// Accept button
backgroundColor: '#4CAF50',  // Green (default)

// Reject button
backgroundColor: '#d32f2f',  // Red (default)
```

### Add Ringtone

```typescript
import Sound from 'react-native-sound';

// In IncomingCallScreen.tsx
useEffect(() => {
  const ringtone = new Sound('ringtone.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (!error) {
      ringtone.setNumberOfLoops(-1); // Loop forever
      ringtone.play();
    }
  });
  
  return () => {
    ringtone.stop();
    ringtone.release();
  };
}, []);
```

## 📚 Additional Resources

- **Full Documentation**: See `CALL_RINGING_SYSTEM.md`
- **Backend Code**: See `BACKEND_CALL_SIGNALING.js`
- **WebRTC Docs**: https://webrtc.org/
- **Socket.IO Docs**: https://socket.io/docs/

## 🎯 Next Steps

### Recommended Enhancements

1. **Call Timeout** - Auto-reject after 30 seconds
2. **Push Notifications** - Alert user when app is closed
3. **Call History** - Track missed/completed calls
4. **Caller Profile Pic** - Show real avatar instead of initial
5. **Ringtone** - Add custom sound
6. **Group Calls** - Support multiple participants

### Implementation Priority

1. ✅ **Done**: Basic ringing system
2. 🔄 **Next**: Call timeout (prevents infinite ringing)
3. 🔄 **Next**: Push notifications (for background calls)
4. 🔄 **Later**: Call history
5. 🔄 **Later**: Custom ringtones

## 📞 Support

If you encounter issues:

1. Check the console logs (both frontend and backend)
2. Review `CALL_RINGING_SYSTEM.md` for detailed docs
3. Test with two devices on same network first
4. Verify all dependencies are installed

## ✅ Summary

**Frontend**: ✅ Complete and ready to use
**Backend**: ⚠️ Requires implementation (code provided)
**Testing**: 🔄 Ready for testing once backend is deployed

The ringing system is fully functional on the frontend. Simply implement the backend events using the provided code, and you'll have a complete call invitation system with a polished UI! 🎉

