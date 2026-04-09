import axios, { AxiosInstance, AxiosResponse } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api.config';

// Types for API responses
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    _id: string;
    email: string;
    username: string;
    firstName?: string;
    lastName?: string;
    role: string;
    preferredAuthMethod: string;
    isActive: boolean;
    isEmailVerified: boolean;
    createdAt: string;
    updatedAt: string;
  };
  authMethod: string;
  requiresTwoFactor?: boolean;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  firstName?: string;
  lastName?: string;
  preferredAuthMethod?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceFingerprint?: string;
  deviceId: string;
  deviceName?: string;
  deviceType: 'mobile' | 'web' | 'desktop' | 'tablet';
  deviceOS: 'ios' | 'android' | 'web' | 'windows' | 'macos' | 'linux';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  fcmToken?: string;
}

export interface BiometricLoginRequest {
  email: string;
  biometricData: string;
  deviceFingerprint?: string;
  deviceId: string;
  deviceName?: string;
  deviceType: 'mobile' | 'web' | 'desktop' | 'tablet';
  deviceOS: 'ios' | 'android' | 'web' | 'windows' | 'macos' | 'linux';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  fcmToken?: string;
}

export interface FaceUnlockRequest {
  email: string;
  faceImage: string;
  deviceFingerprint?: string;
  deviceId: string;
  deviceName?: string;
  deviceType: 'mobile' | 'web' | 'desktop' | 'tablet';
  deviceOS: 'ios' | 'android' | 'web' | 'windows' | 'macos' | 'linux';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  fcmToken?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface SetupBiometricRequest {
  biometricData: string;
  password: string;
}

export interface SetupFaceUnlockRequest {
  faceImage: string;
  password: string;
}

export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
}

class ApiService {
  private api: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: API_CONFIG.BASE_URL,
      timeout: API_CONFIG.TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      (config) => {
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle token refresh
    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const refreshToken = await AsyncStorage.getItem('refreshToken');
            if (refreshToken) {
              const response = await this.refreshToken({ refreshToken });
              this.setAccessToken(response.accessToken);
              await AsyncStorage.setItem('refreshToken', response.refreshToken);
              
              // Retry the original request
              originalRequest.headers.Authorization = `Bearer ${response.accessToken}`;
              return this.api(originalRequest);
            }
          } catch (refreshError) {
            // Refresh failed, redirect to login
            await this.logout();
            throw refreshError;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  // Set access token
  setAccessToken(token: string) {
    this.accessToken = token;
  }

  // Clear tokens
  clearTokens() {
    this.accessToken = null;
  }

  // Auth endpoints
  async register(data: RegisterRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<AuthResponse> = await this.api.post('/auth/register', data);
      this.setAccessToken(response.data.accessToken);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<AuthResponse> = await this.api.post('/auth/login', data);
      this.setAccessToken(response.data.accessToken);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async loginWithBiometric(data: BiometricLoginRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<AuthResponse> = await this.api.post('/auth/login/biometric', data);
      this.setAccessToken(response.data.accessToken);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async loginWithFaceUnlock(data: FaceUnlockRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<AuthResponse> = await this.api.post('/auth/login/face-unlock', data);
      this.setAccessToken(response.data.accessToken);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async refreshToken(data: RefreshTokenRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<AuthResponse> = await this.api.post('/auth/refresh', data);
      this.setAccessToken(response.data.accessToken);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async logout(refreshToken?: string): Promise<{ success: boolean }> {
    try {
      const response: AxiosResponse<{ success: boolean }> = await this.api.post('/auth/logout', {
        refreshToken: refreshToken || await AsyncStorage.getItem('refreshToken')
      });
      
      // Clear local tokens
      this.clearTokens();
      await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'userData']);
      
      return response.data;
    } catch (error: any) {
      // Even if logout fails on server, clear local tokens
      this.clearTokens();
      await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'userData']);
      throw this.handleError(error);
    }
  }

  async changePassword(data: ChangePasswordRequest): Promise<{ success: boolean }> {
    try {
      const response: AxiosResponse<{ success: boolean }> = await this.api.post('/auth/change-password', data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async setupBiometric(data: SetupBiometricRequest): Promise<{ success: boolean }> {
    try {
      const response: AxiosResponse<{ success: boolean }> = await this.api.post('/auth/setup/biometric', data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async setupFaceUnlock(data: SetupFaceUnlockRequest): Promise<{ success: boolean }> {
    try {
      const response: AxiosResponse<{ success: boolean }> = await this.api.post('/auth/setup/face-unlock', data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getProfile(): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.get('/auth/profile');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getAvailableAuthMethods(): Promise<{
    password: boolean;
    biometric: boolean;
    faceUnlock: boolean;
  }> {
    try {
      const response: AxiosResponse<{
        password: boolean;
        biometric: boolean;
        faceUnlock: boolean;
      }> = await this.api.get('/auth/auth-methods');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getFaceRecognitionStatus(): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.get('/auth/face-recognition/status');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // Face image validation (public endpoint)
  async validateFaceImage(faceImage: string): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.post('/auth/validate/face-image', { faceImage });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async generateBiometricChallenge(): Promise<{ challenge: string }> {
    try {
      const response: AxiosResponse<{ challenge: string }> = await this.api.post('/auth/biometric/challenge');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async generateFaceUnlockChallenge(): Promise<{ challenge: string }> {
    try {
      const response: AxiosResponse<{ challenge: string }> = await this.api.post('/auth/face-unlock/challenge');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async healthCheck(): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.get('/auth/health');
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // ============================================================================
  // GENERIC HTTP METHODS (for use by other services)
  // ============================================================================

  /**
   * Generic GET request
   */
  async get(url: string): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.get(url);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * Generic POST request
   */
  async post(url: string, data: any = {}): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.post(url, data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * Generic PUT request
   */
  async put(url: string, data: any = {}): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.put(url, data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * Generic DELETE request
   */
  async delete(url: string): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.delete(url);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * Generic PATCH request
   */
  async patch(url: string, data: any = {}): Promise<any> {
    try {
      const response: AxiosResponse<any> = await this.api.patch(url, data);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // Helper method to handle API errors
  private handleError(error: any): ApiError {
    if (error.response) {
      // Server responded with error status
      return {
        message: error.response.data?.message || 'An error occurred',
        statusCode: error.response.status,
        error: error.response.data?.error,
      };
    } else if (error.request) {
      // Request was made but no response received
      return {
        message: 'Network error. Please check your connection.',
        statusCode: 0,
      };
    } else {
      // Something else happened
      return {
        message: error.message || 'An unexpected error occurred',
        statusCode: 0,
      };
    }
  }

  // Initialize API service with stored tokens
  async initialize(): Promise<void> {
    try {
      const [accessToken, refreshToken] = await AsyncStorage.multiGet(['accessToken', 'refreshToken']);
      
      if (accessToken[1]) {
        this.setAccessToken(accessToken[1]);
      }
    } catch (error) {
      console.log('Failed to initialize API service:', error);
    }
  }
}

// Export singleton instance
export const apiService = new ApiService();
export default apiService;
