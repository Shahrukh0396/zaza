# Backend Integration Setup Guide

## Overview
Your React Native app has been successfully integrated with the NestJS backend. The authentication system now uses JWT tokens and connects to a real backend server.

## What's Been Integrated

### 1. API Service (`src/services/api.service.ts`)
- Complete API client with axios
- Automatic token management and refresh
- Error handling and retry logic
- All authentication endpoints integrated

### 2. Updated Authentication Screen (`src/screens/AuthScreen.tsx`)
- Now connects to backend for login/register
- Shows loading states during API calls
- Proper error handling with user-friendly messages
- JWT token storage and management

### 3. App Configuration (`App.tsx`)
- Initializes API service on app start
- Handles authentication state properly
- Logout functionality integrated with backend

### 4. Configuration (`src/config/api.config.ts`)
- Centralized API configuration
- Easy to change backend URL
- Health check functionality

## Setup Instructions

### 1. Start Your Backend Server
```bash
cd ~/Desktop/linton-projects/blowner-backend
npm install
npm run start:dev
```

The backend should start on `http://localhost:3000`

### 2. Configure Backend URL (if needed)
If your backend is running on a different URL, update `src/config/api.config.ts`:

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://your-backend-url:3000',
  // ... rest of config
};
```

### 3. Test the Integration
1. Run your React Native app
2. Try registering a new account
3. Try logging in with the registered account
4. Check that tokens are stored and user data is retrieved

## Available Authentication Methods

The backend supports multiple authentication methods:

### 1. Password Authentication (Implemented)
- Standard email/password login
- User registration
- Password change functionality

### 2. Biometric Authentication (Available)
- Fingerprint/Face ID login
- Setup biometric authentication
- Challenge-response verification

### 3. Face Unlock (Available)
- Face recognition login
- Face image validation
- Face descriptor storage

## API Endpoints Integrated

- `POST /auth/register` - User registration
- `POST /auth/login` - Password login
- `POST /auth/login/biometric` - Biometric login
- `POST /auth/login/face-unlock` - Face unlock login
- `POST /auth/refresh` - Token refresh
- `POST /auth/logout` - User logout
- `GET /auth/profile` - Get user profile
- `POST /auth/change-password` - Change password
- `GET /auth/health` - Backend health check

## Security Features

- JWT tokens with automatic refresh
- Secure token storage in AsyncStorage
- Request/response interceptors
- Error handling and retry logic
- Rate limiting (handled by backend)
- CORS configuration

## Next Steps

1. **Test the basic authentication flow**
2. **Implement biometric authentication** (optional)
3. **Add face unlock functionality** (optional)
4. **Test on different devices/networks**
5. **Configure production backend URL**

## Troubleshooting

### Common Issues

1. **Network Error**: Make sure backend is running and accessible
2. **CORS Error**: Check backend CORS configuration
3. **Token Expired**: Tokens auto-refresh, but check refresh token storage
4. **Connection Timeout**: Increase timeout in API config if needed

### Debug Tips

- Check React Native logs for API errors
- Verify backend logs for incoming requests
- Test API endpoints directly with Postman/curl
- Check AsyncStorage for stored tokens

## Files Modified/Created

- ✅ `src/services/api.service.ts` (new)
- ✅ `src/config/api.config.ts` (new)
- ✅ `src/screens/AuthScreen.tsx` (updated)
- ✅ `App.tsx` (updated)
- ✅ `package.json` (axios added)

The integration is complete and ready for testing!
