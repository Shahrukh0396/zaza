const DEFAULT_BASE_URL = process.env.BLOWNER_API_BASE_URL ?? 'http://192.168.18.56:3000';

// API Configuration
export const API_CONFIG = {
  // Backend server URL (override with env variable BLOWNER_API_BASE_URL)
  BASE_URL: DEFAULT_BASE_URL,
  
  // Alternative URLs for different environments
  // BASE_URL: 'http://192.168.1.100:3000', // For local network testing
  // BASE_URL: 'https://your-backend-domain.com', // For production
  
  // API endpoints
  ENDPOINTS: {
    AUTH: {
      REGISTER: '/auth/register',
      LOGIN: '/auth/login',
      LOGOUT: '/auth/logout',
      REFRESH: '/auth/refresh',
      PROFILE: '/auth/profile',
      CHANGE_PASSWORD: '/auth/change-password',
      BIOMETRIC_LOGIN: '/auth/login/biometric',
      FACE_UNLOCK_LOGIN: '/auth/login/face-unlock',
      SETUP_BIOMETRIC: '/auth/setup/biometric',
      SETUP_FACE_UNLOCK: '/auth/setup/face-unlock',
      AUTH_METHODS: '/auth/auth-methods',
      HEALTH: '/auth/health',
    },
    SIGNALING: {
      WEBSOCKET: '/signaling',
    },
    BROADCAST: {
      // WebSocket events (handled via socket.io on /signaling namespace)
      // Events: start-broadcast, broadcast-answer, join-broadcast, end-broadcast, 
      //         incoming-broadcast, receiver-joined, renegotiate, broadcast-ended
      START: 'start-broadcast',
      ANSWER: 'broadcast-answer',
      JOIN: 'join-broadcast',
      END: 'end-broadcast',
      GET_ACTIVE: 'get-active-broadcasts',
    },
  },
  
  // Request timeout in milliseconds
  TIMEOUT: 10000,
  
  // Retry configuration
  RETRY: {
    MAX_ATTEMPTS: 3,
    DELAY: 1000,
  },
};

// Helper function to get full API URL
export const getApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};

// Helper function to check if backend is reachable
export const checkBackendHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${API_CONFIG.BASE_URL}/auth/health`, {
      method: 'GET',
      timeout: 5000,
    });
    return response.ok;
  } catch (error) {
    console.log('Backend health check failed:', error);
    return false;
  }
};
