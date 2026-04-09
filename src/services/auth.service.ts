import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService, { 
  AuthResponse, 
  RegisterRequest, 
  LoginRequest, 
  BiometricLoginRequest, 
  FaceUnlockRequest,
  SetupBiometricRequest,
  SetupFaceUnlockRequest,
  ChangePasswordRequest,
  ApiError 
} from './api.service';
import firebaseService from './firebase.service';

// Re-export types from api.service for convenience
export type { 
  AuthResponse, 
  RegisterRequest, 
  LoginRequest, 
  BiometricLoginRequest, 
  FaceUnlockRequest,
  SetupBiometricRequest,
  SetupFaceUnlockRequest,
  ChangePasswordRequest,
  ApiError 
} from './api.service';

export interface User {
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
}

export interface AuthMethods {
  password: boolean;
  biometric: boolean;
  faceUnlock: boolean;
}

export interface BiometricChallenge {
  challenge: string;
}

export interface FaceUnlockChallenge {
  challenge: string;
}

export interface FaceValidation {
  isValid: boolean;
  issues: string[];
  confidence?: number;
}

class AuthService {
  private currentUser: User | null = null;

  // Basic Authentication
  async register(userData: RegisterRequest): Promise<AuthResponse> {
    try {
      const response = await apiService.register(userData);
      await this.storeAuthData(response);
      this.currentUser = response.user;
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async login(credentials: { email: string; password: string; deviceFingerprint?: string }): Promise<AuthResponse> {
    try {
      // Get device information including FCM token
      const deviceInfo = await firebaseService.getDeviceInfo();
      
      // Merge credentials with device info
      const loginData: LoginRequest = {
        ...credentials,
        ...deviceInfo,
      };

      const response = await apiService.login(loginData);
      await this.storeAuthData(response);
      this.currentUser = response.user;
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async logout(): Promise<void> {
    try {
      await apiService.logout();
      await this.clearAuthData();
      this.currentUser = null;
    } catch (error) {
      console.log('Logout error:', error);
      // Clear local data even if server logout fails
      await this.clearAuthData();
      this.currentUser = null;
    }
  }

  // Biometric Authentication
  async loginWithBiometric(biometricData: { email: string; biometricData: string; deviceFingerprint?: string }): Promise<AuthResponse> {
    try {
      // Get device information including FCM token
      const deviceInfo = await firebaseService.getDeviceInfo();
      
      // Merge biometric data with device info
      const loginData: BiometricLoginRequest = {
        ...biometricData,
        ...deviceInfo,
      };

      const response = await apiService.loginWithBiometric(loginData);
      await this.storeAuthData(response);
      this.currentUser = response.user;
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async setupBiometric(setupData: SetupBiometricRequest): Promise<{ success: boolean }> {
    try {
      const response = await apiService.setupBiometric(setupData);
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async generateBiometricChallenge(): Promise<BiometricChallenge> {
    try {
      return await apiService.generateBiometricChallenge();
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  // Face Unlock Authentication
  async loginWithFaceUnlock(faceData: { email: string; faceImage: string; deviceFingerprint?: string }): Promise<AuthResponse> {
    try {
      // Get device information including FCM token
      const deviceInfo = await firebaseService.getDeviceInfo();
      
      // Merge face data with device info
      const loginData: FaceUnlockRequest = {
        ...faceData,
        ...deviceInfo,
      };

      const response = await apiService.loginWithFaceUnlock(loginData);
      await this.storeAuthData(response);
      this.currentUser = response.user;
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async setupFaceUnlock(setupData: SetupFaceUnlockRequest): Promise<{ success: boolean }> {
    try {
      const response = await apiService.setupFaceUnlock(setupData);
      return response;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async generateFaceUnlockChallenge(): Promise<FaceUnlockChallenge> {
    try {
      return await apiService.generateFaceUnlockChallenge();
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async validateFaceImage(faceImage: string): Promise<FaceValidation> {
    try {
      return await apiService.validateFaceImage(faceImage);
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  // User Management
  async getProfile(): Promise<User> {
    try {
      const user = await apiService.getProfile();
      this.currentUser = user;
      return user;
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async changePassword(passwordData: ChangePasswordRequest): Promise<{ success: boolean }> {
    try {
      return await apiService.changePassword(passwordData);
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async getAvailableAuthMethods(): Promise<AuthMethods> {
    try {
      return await apiService.getAvailableAuthMethods();
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  // System Status
  async getFaceRecognitionStatus(): Promise<any> {
    try {
      return await apiService.getFaceRecognitionStatus();
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  async healthCheck(): Promise<any> {
    try {
      return await apiService.healthCheck();
    } catch (error) {
      this.handleAuthError(error);
      throw error;
    }
  }

  // Session Management
  async initializeSession(): Promise<User | null> {
    try {
      await apiService.initialize();
      
      const [userData, accessToken] = await AsyncStorage.multiGet(['userData', 'accessToken']);
      
      if (userData[1] && accessToken[1]) {
        const user = JSON.parse(userData[1]);
        this.currentUser = user;
        return user;
      }
      
      return null;
    } catch (error) {
      console.log('Session initialization error:', error);
      return null;
    }
  }

  getCurrentUser(): User | null {
    return this.currentUser;
  }

  isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  // Private helper methods
  private async storeAuthData(authResponse: AuthResponse): Promise<void> {
    await AsyncStorage.multiSet([
      ['accessToken', authResponse.accessToken],
      ['refreshToken', authResponse.refreshToken],
      ['userData', JSON.stringify(authResponse.user)]
    ]);
  }

  private async clearAuthData(): Promise<void> {
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'userData']);
  }

  private handleAuthError(error: any): void {
    console.error('Authentication error:', error);
    
    let errorMessage = 'Authentication failed. Please try again.';
    
    if (error && typeof error === 'object' && 'statusCode' in error) {
      const apiError = error as ApiError;
      
      switch (apiError.statusCode) {
        case 401:
          errorMessage = 'Invalid credentials. Please check your email and password.';
          break;
        case 403:
          errorMessage = 'Access denied. Your account may be locked or inactive.';
          break;
        case 409:
          errorMessage = 'An account with this email already exists.';
          break;
        case 429:
          errorMessage = 'Too many attempts. Please try again later.';
          break;
        case 0:
          errorMessage = 'Network error. Please check your connection.';
          break;
        default:
          errorMessage = apiError.message || errorMessage;
      }
    }
    
    // Show user-friendly error message
    Alert.alert('Authentication Error', errorMessage);
  }
}

// Export singleton instance
export const authService = new AuthService();
export default authService;
