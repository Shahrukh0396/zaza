import messaging from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

export interface DeviceInfoPayload {
  deviceId: string;
  deviceName?: string;
  deviceType: 'mobile' | 'web' | 'desktop' | 'tablet';
  deviceOS: 'ios' | 'android' | 'web' | 'windows' | 'macos' | 'linux';
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  fcmToken?: string;
}

class FirebaseService {
  private fcmToken: string | null = null;

  /**
   * Initialize Firebase services
   */
  async initialize(): Promise<void> {
    try {
      // Request permission for notifications
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        console.log('Firebase messaging authorization status:', authStatus);
      }

      // Get FCM token
      await this.getFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

    } catch (error) {
      console.error('Failed to initialize Firebase:', error);
    }
  }

  /**
   * Get Firebase Cloud Messaging token
   */
  async getFCMToken(): Promise<string | null> {
    try {
      // Check if we already have a cached token
      const cachedToken = await AsyncStorage.getItem('fcmToken');
      if (cachedToken) {
        this.fcmToken = cachedToken;
        return cachedToken;
      }

      // Get new token
      const token = await messaging().getToken();
      if (token) {
        this.fcmToken = token;
        await AsyncStorage.setItem('fcmToken', token);
        console.log('FCM Token:', token);
        return token;
      }

      return null;
    } catch (error) {
      console.error('Failed to get FCM token:', error);
      return null;
    }
  }

  /**
   * Refresh FCM token
   */
  async refreshFCMToken(): Promise<string | null> {
    try {
      // Delete the current token
      await messaging().deleteToken();

      // Get new token
      const newToken = await messaging().getToken();
      if (newToken) {
        this.fcmToken = newToken;
        await AsyncStorage.setItem('fcmToken', newToken);
        console.log('Refreshed FCM Token:', newToken);
        return newToken;
      }

      return null;
    } catch (error) {
      console.error('Failed to refresh FCM token:', error);
      return null;
    }
  }

  /**
   * Get device information
   */
  async getDeviceInfo(): Promise<DeviceInfoPayload> {
    const deviceId = await this.getDeviceId();
    const fcmToken = await this.getFCMToken();

    return {
      deviceId,
      deviceName: `${Platform.OS === 'ios' ? 'iOS' : 'Android'} Device`,
      deviceType: 'mobile',
      deviceOS: Platform.OS as 'ios' | 'android',
      deviceModel: DeviceInfo.getModel(),
      osVersion: DeviceInfo.getSystemVersion(),
      appVersion: DeviceInfo.getVersion(),
      fcmToken,
    };
  }

  /**
   * Get unique device identifier
   */
  private async getDeviceId(): Promise<string> {
    try {
      // Use device unique ID
      return await DeviceInfo.getUniqueId();
    } catch (error) {
      console.error('Failed to get device ID:', error);
      // Fallback to a random ID if device info fails
      return `device-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
  }

  /**
   * Set up message handlers for foreground/background messages
   */
  private setupMessageHandlers(): void {
    // Handle messages when app is in foreground
    messaging().onMessage(async remoteMessage => {
      console.log('FCM Message received in foreground:', remoteMessage);
      // Handle foreground message (show local notification, etc.)
    });

    // Handle messages when app is opened from background
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('FCM Notification opened app:', remoteMessage);
      // Handle notification tap
    });

    // Handle messages when app is opened from quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('FCM App opened from quit state:', remoteMessage);
          // Handle initial notification
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh(async token => {
      console.log('FCM Token refreshed:', token);
      this.fcmToken = token;
      await AsyncStorage.setItem('fcmToken', token);
      // You might want to update the token on your backend here
    });
  }

  /**
   * Subscribe to topic
   */
  async subscribeToTopic(topic: string): Promise<void> {
    try {
      await messaging().subscribeToTopic(topic);
      console.log(`Subscribed to topic: ${topic}`);
    } catch (error) {
      console.error(`Failed to subscribe to topic ${topic}:`, error);
    }
  }

  /**
   * Unsubscribe from topic
   */
  async unsubscribeFromTopic(topic: string): Promise<void> {
    try {
      await messaging().unsubscribeFromTopic(topic);
      console.log(`Unsubscribed from topic: ${topic}`);
    } catch (error) {
      console.error(`Failed to unsubscribe from topic ${topic}:`, error);
    }
  }
}

export default new FirebaseService();