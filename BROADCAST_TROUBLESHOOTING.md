# Broadcast to Friend - Troubleshooting Guide

**Issue:** Authentication fails when trying to broadcast to a friend

---

## ✅ What Was Fixed

### 1. **Authentication Token Issue** 
The BroadcastScreen was using a placeholder token `'your-auth-token'` instead of the real JWT token.

**Fixed in:** `src/screens/BroadcastScreen.tsx` (Line 100)

**Before:**
```typescript
const authToken = 'your-auth-token'; // TODO: Get from auth service
```

**After:**
```typescript
const authToken = await AsyncStorage.getItem('accessToken');

if (!authToken) {
  throw new Error('Not authenticated. Please login first.');
}
```

### 2. **Added Connection State Management**
The broadcast service now properly handles reconnection scenarios.

**Fixed in:** `src/services/broadcast.service.ts` (Line 91-95)

```typescript
// If already connected, disconnect first
if (this.socket && this.socket.connected) {
  console.log('⚠️ Already connected, disconnecting first...');
  this.socket.disconnect();
  this.socket = null;
}
```

### 3. **Enhanced Error Logging**
Added detailed logging to help diagnose authentication issues.

**Added:**
- Token existence check
- Token length validation
- Detailed connection error messages
- Authentication error details

---

## 🔍 How to Debug

When you try to broadcast to a friend, check the console for these logs:

### 1. **Check Token Status**
```
🔑 Auth token exists: true
🔑 Auth token length: 236  (or similar)
🔑 Server URL: http://192.168.18.52:3000
```

**Problem:** If token doesn't exist or length is 0
**Solution:** User needs to login again

### 2. **Check Connection Attempt**
```
🔌 Attempting to connect to broadcast server...
🔌 Creating socket connection...
🔌 Socket created, waiting for connection...
```

**Problem:** If it stops here without success
**Solution:** Server might be down or unreachable

### 3. **Check Connection Success**
```
✅ Successfully connected to broadcast server
✅ Connected to broadcast server: { id: '...', email: '...', username: '...' }
```

**Problem:** If you see authentication errors instead
**Solution:** See authentication error section below

---

## 🚨 Common Error Messages

### Error 1: "Not authenticated. Please login first."

**Cause:** No JWT token found in AsyncStorage

**Solution:**
1. Make sure user has logged in
2. Check that login successfully stored the token
3. Try logging out and logging in again

**Verify:**
```typescript
// Check if token exists
const token = await AsyncStorage.getItem('accessToken');
console.log('Token exists:', !!token);
```

### Error 2: "Authentication failed: Invalid token"

**Causes:**
- Token is expired
- Token format is incorrect
- Backend JWT secret doesn't match

**Solutions:**

#### A. Check Token Expiration
```typescript
// Tokens typically expire after 15 minutes (900 seconds)
// User needs to refresh token or login again
```

#### B. Verify Token Format
The token should be a valid JWT (3 parts separated by dots):
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
```

#### C. Check Backend JWT Secret
Make sure the backend `.env` file has the correct JWT_SECRET:
```bash
# In backend/.env
JWT_SECRET=your-secret-key-here
JWT_EXPIRATION=15m
```

### Error 3: "Connection error: Unable to connect"

**Causes:**
- Backend server is not running
- Wrong server URL
- Network/firewall issues

**Solutions:**

#### A. Verify Backend is Running
```bash
cd ~/Desktop/linton-projects/blowner-backend
npm run start:dev
```

Backend should show:
```
[Nest] INFO [SignalingGateway] SignalingGateway initialized
[Nest] INFO Application is running on: http://[::]:3000
```

#### B. Check Server URL
In `src/config/api.config.ts`:
```typescript
BASE_URL: 'http://192.168.18.52:3000',
```

Make sure this matches your backend server address.

#### C. Test Backend Connection
```bash
curl http://192.168.18.52:3000/auth/health
```

Should return:
```json
{
  "status": "ok",
  "timestamp": "...",
  "services": {...}
}
```

### Error 4: "Connection timeout"

**Cause:** Socket connection takes more than 10 seconds

**Solutions:**
1. Check network connection
2. Restart backend server
3. Increase timeout in broadcast.service.ts (line 152)

---

## 🧪 Testing Steps

### Test 1: Login and Check Token

```typescript
// After successful login
const token = await AsyncStorage.getItem('accessToken');
console.log('Token:', token);
// Should show a long JWT string
```

### Test 2: Check Backend is Accessible

```bash
# From terminal
curl http://192.168.18.52:3000/auth/health

# Should return { "status": "ok", ... }
```

### Test 3: Test Socket Connection Manually

```typescript
import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const token = await AsyncStorage.getItem('accessToken');
const socket = io('http://192.168.18.52:3000/signaling', {
  auth: { token },
  transports: ['websocket', 'polling'],
});

socket.on('connected', (data) => {
  console.log('✅ Socket connected!', data);
});

socket.on('auth_error', (data) => {
  console.log('❌ Auth error:', data);
});

socket.on('connect_error', (error) => {
  console.log('❌ Connection error:', error);
});
```

### Test 4: Try Broadcasting to Friend

1. Login to the app
2. Navigate to Friends list
3. Select a friend
4. Click "Broadcast"
5. Check console logs for errors

---

## 🔧 Quick Fixes

### Fix 1: Force Token Refresh

```typescript
// In App.tsx or wherever you handle auth
await authService.logout();
await authService.login({ email, password });
// This will get a fresh token
```

### Fix 2: Clear AsyncStorage

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

// Clear all auth data
await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'userData']);

// Then login again
```

### Fix 3: Restart Backend

```bash
# Kill the backend
Ctrl+C

# Start again
npm run start:dev
```

### Fix 4: Check Backend Logs

When authentication fails, the backend logs will show why:

```
[SignalingGateway] Authentication failed for client abc123: JsonWebTokenError: invalid token
```

or

```
[SignalingGateway] Authentication failed for client abc123: TokenExpiredError: jwt expired
```

---

## 📊 Verification Checklist

After fixes, verify:

- [ ] User can login successfully
- [ ] Token is stored in AsyncStorage
- [ ] Backend server is running
- [ ] Backend health check responds
- [ ] Can open Friends list
- [ ] Can select a friend
- [ ] Can click "Broadcast" button
- [ ] Sees "Connecting to server..." status
- [ ] Connection succeeds (no auth errors)
- [ ] Can see local video stream
- [ ] Broadcast starts successfully

---

## 🎯 Expected Flow

### Successful Broadcast Flow:

1. User clicks "Broadcast" on friend
2. **BroadcastScreen** loads
3. Gets token from AsyncStorage ✅
4. Requests camera/mic permissions ✅
5. Connects to signaling server ✅
6. Gets `connected` event from server ✅
7. Starts broadcast ✅
8. Gets local stream ✅
9. Creates peer connection ✅
10. Sends offer to friend ✅
11. Friend receives broadcast ✅

### Where It Fails (Before Fix):

3. ❌ Uses placeholder token `'your-auth-token'`
4. ❌ Server rejects authentication
5. ❌ Gets `auth_error` event
6. ❌ Connection fails

### After Fix:

3. ✅ Gets real JWT token from AsyncStorage
4. ✅ Server validates token
5. ✅ Gets `connected` event
6. ✅ Broadcast proceeds

---

## 💡 Additional Tips

### 1. Enable Debug Logging

The code now includes extensive logging. Check your React Native debugger console for:
- 🔑 Token status
- 🔌 Connection attempts
- ✅ Success messages
- ❌ Error details

### 2. Monitor Backend Logs

Keep the backend terminal open to see:
- Connection attempts
- Authentication successes/failures
- WebSocket events

### 3. Test with Simple Scenarios First

Before testing broadcasts:
1. Test simple API calls (get friends list)
2. Test WebSocket connection (friends real-time service)
3. Then test broadcasts

### 4. Use React Native Debugger

```bash
# In terminal
open "rndebugger://set-debugger-loc?host=localhost&port=8081"
```

This gives you better console output and network inspection.

---

## 📞 Still Having Issues?

If authentication still fails after these fixes, check:

1. **Token Format:**
   ```typescript
   const token = await AsyncStorage.getItem('accessToken');
   console.log('Token parts:', token?.split('.').length);
   // Should be 3 (header.payload.signature)
   ```

2. **Backend JWT Configuration:**
   ```typescript
   // backend/src/auth/auth.module.ts
   JwtModule.register({
     secret: process.env.JWT_SECRET,
     signOptions: { expiresIn: '15m' },
   })
   ```

3. **Token Expiration:**
   ```typescript
   // Decode JWT to check expiration
   const payload = JSON.parse(atob(token.split('.')[1]));
   console.log('Token expires:', new Date(payload.exp * 1000));
   console.log('Current time:', new Date());
   ```

4. **Network Issues:**
   - Try pinging the server
   - Check firewall settings
   - Verify WiFi connection
   - Test from same network

---

## ✅ Summary

**Fixed:**
1. ✅ BroadcastScreen now uses real JWT token
2. ✅ Added connection state management
3. ✅ Enhanced error logging and debugging
4. ✅ Better error messages

**Try now:**
1. Restart your app
2. Login
3. Go to Friends → Select friend → Broadcast
4. Check console for detailed logs
5. It should work! 🎉

**If still failing:**
- Check the console logs (they're now very detailed)
- Verify token exists and is valid
- Ensure backend is running
- Try logging out and back in

---

**Last Updated:** October 16, 2025  
**Status:** ✅ Fixed and Enhanced with Better Debugging


