/**
 * Auto-Play Media Service
 * 
 * Handles automatic playback of audio/video messages without ringing
 * Provides seamless media experience for instant communication
 */

import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MediaStream } from 'react-native-webrtc';

export interface AutoPlayMediaData {
  type: 'audio_message' | 'video_message' | 'voice_note' | 'video_note';
  senderId: string;
  senderName: string;
  mediaUrl?: string;
  mediaStream?: MediaStream;
  duration?: number;
  timestamp: number;
  callId?: string;
  roomId?: string;
}

export interface AutoPlaySettings {
  enabled: boolean;
  audioMessages: boolean;
  videoMessages: boolean;
  voiceNotes: boolean;
  videoNotes: boolean;
  maxDuration: number; // Maximum duration for auto-play (seconds)
  volume: number; // 0-1
  respectDoNotDisturb: boolean;
}

class AutoPlayMediaService {
  private isInitialized = false;
  private currentMedia: AutoPlayMediaData | null = null;
  private isPlaying = false;
  private settings: AutoPlaySettings = {
    enabled: true,
    audioMessages: true,
    videoMessages: false, // Video auto-play disabled by default
    voiceNotes: true,
    videoNotes: false,
    maxDuration: 30, // 30 seconds max
    volume: 0.8,
    respectDoNotDisturb: true,
  };

  /**
   * Initialize the auto-play service
   */
  async initialize(): Promise<void> {
    try {
      console.log('🎵 Initializing auto-play media service');

      // Load settings from storage
      await this.loadSettings();

      this.isInitialized = true;
      console.log('Auto-play media service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize auto-play service:', error);
    }
  }

  /**
   * Load settings from AsyncStorage
   */
  private async loadSettings(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('autoPlaySettings');
      if (stored) {
        this.settings = { ...this.settings, ...JSON.parse(stored) };
        console.log('Auto-play settings loaded:', this.settings);
      }
    } catch (error) {
      console.error('❌ Error loading auto-play settings:', error);
    }
  }

  /**
   * Save settings to AsyncStorage
   */
  private async saveSettings(): Promise<void> {
    try {
      await AsyncStorage.setItem('autoPlaySettings', JSON.stringify(this.settings));
      console.log('💾 Auto-play settings saved');
    } catch (error) {
      console.error('❌ Error saving auto-play settings:', error);
    }
  }

  /**
   * Handle incoming media message for auto-play
   */
  async handleIncomingMedia(data: AutoPlayMediaData): Promise<boolean> {
    if (!this.isInitialized) {
      console.log('🎵 Auto-play service not initialized');
      return false;
    }

    if (!this.settings.enabled) {
      console.log('🎵 Auto-play disabled');
      return false;
    }

    // Check if this media type should auto-play
    if (!this.shouldAutoPlay(data.type)) {
      console.log(`🎵 Auto-play disabled for ${data.type}`);
      return false;
    }

    // Check duration limit
    if (data.duration && data.duration > this.settings.maxDuration) {
      console.log(`🎵 Media too long (${data.duration}s > ${this.settings.maxDuration}s)`);
      return false;
    }

    // Check do not disturb
    if (this.settings.respectDoNotDisturb && await this.isDoNotDisturbEnabled()) {
      console.log('🎵 Do not disturb enabled, skipping auto-play');
      return false;
    }

    console.log(`🎵 Auto-playing ${data.type} from ${data.senderName}`);
    
    // Stop any currently playing media
    await this.stopCurrentMedia();

    // Start playing the new media
    return await this.playMedia(data);
  }

  /**
   * Check if a media type should auto-play
   */
  private shouldAutoPlay(type: AutoPlayMediaData['type']): boolean {
    switch (type) {
      case 'audio_message':
        return this.settings.audioMessages;
      case 'video_message':
        return this.settings.videoMessages;
      case 'voice_note':
        return this.settings.voiceNotes;
      case 'video_note':
        return this.settings.videoNotes;
      default:
        return false;
    }
  }

  /**
   * Play media automatically
   */
  private async playMedia(data: AutoPlayMediaData): Promise<boolean> {
    try {
      this.currentMedia = data;
      this.isPlaying = true;

      // Show subtle notification that media is playing
      this.showPlayingNotification(data);

      // For WebRTC streams, the media is already connected
      if (data.mediaStream) {
        console.log('🎵 Playing WebRTC stream');
        // The stream is already connected, just notify the UI
        this.onMediaStarted?.(data);
        return true;
      }

      // For URL-based media, you would implement actual playback here
      if (data.mediaUrl) {
        console.log('🎵 Playing media from URL:', data.mediaUrl);
        // Implement actual media playback using react-native-video or similar
        this.onMediaStarted?.(data);
        return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Error playing media:', error);
      this.isPlaying = false;
      this.currentMedia = null;
      return false;
    }
  }

  /**
   * Stop currently playing media
   */
  async stopCurrentMedia(): Promise<void> {
    if (this.currentMedia && this.isPlaying) {
      console.log('🛑 Stopping current media');
      
      this.isPlaying = false;
      this.onMediaStopped?.(this.currentMedia);
      this.currentMedia = null;
    }
  }

  /**
   * Show subtle notification that media is playing
   */
  private showPlayingNotification(data: AutoPlayMediaData): void {
    const mediaTypeEmoji = {
      'audio_message': '🎵',
      'video_message': '🎬',
      'voice_note': '🎤',
      'video_note': '📹',
    };

    const emoji = mediaTypeEmoji[data.type];
    const duration = data.duration ? ` (${data.duration}s)` : '';

    // Show a subtle toast-like notification
    // In a real app, you'd use a proper toast library
    console.log(`${emoji} Playing ${data.type} from ${data.senderName}${duration}`);
    
    // You could also show a small overlay or notification
    this.onMediaNotification?.({
      message: `${emoji} Playing from ${data.senderName}${duration}`,
      type: data.type,
    });
  }

  /**
   * Check if do not disturb is enabled
   */
  private async isDoNotDisturbEnabled(): Promise<boolean> {
    try {
      const dndEnabled = await AsyncStorage.getItem('doNotDisturbEnabled');
      return dndEnabled === 'true';
    } catch (error) {
      console.error('❌ Error checking do not disturb status:', error);
      return false;
    }
  }

  /**
   * Handle incoming call with auto-answer for audio-only calls
   */
  async handleIncomingCall(data: {
    callId: string;
    callerId: string;
    callerName: string;
    callType: string;
    roomId: string;
  }): Promise<boolean> {
    if (!this.settings.enabled) {
      return false;
    }

    // Auto-answer audio-only calls if enabled
    if (data.callType === 'audio' && this.settings.audioMessages) {
      console.log('Auto-answering audio call');
      
      // Show brief notification
      this.onMediaNotification?.({
        message: `📞 Auto-answering call from ${data.callerName}`,
        type: 'audio_message',
      });

      // Return true to indicate auto-answer should happen
      return true;
    }

    return false;
  }

  /**
   * Handle incoming broadcast with auto-connect
   */
  async handleIncomingBroadcast(data: {
    callId: string;
    broadcasterId: string;
    broadcasterName: string;
    callType: string;
  }): Promise<boolean> {
    if (!this.settings.enabled) {
      return false;
    }

    // Auto-connect to broadcasts if enabled
    if (this.settings.audioMessages || this.settings.videoMessages) {
      console.log('Auto-connecting to broadcast');
      
      // Show brief notification
      this.onMediaNotification?.({
        message: `📡 Auto-connecting to ${data.broadcasterName}`,
        type: data.callType === 'video' ? 'video_message' : 'audio_message',
      });

      // Return true to indicate auto-connect should happen
      return true;
    }

    return false;
  }

  /**
   * Update auto-play settings
   */
  async updateSettings(newSettings: Partial<AutoPlaySettings>): Promise<void> {
    this.settings = { ...this.settings, ...newSettings };
    await this.saveSettings();
    console.log('Auto-play settings updated:', this.settings);
  }

  /**
   * Get current settings
   */
  getSettings(): AutoPlaySettings {
    return { ...this.settings };
  }

  /**
   * Enable/disable auto-play
   */
  async setEnabled(enabled: boolean): Promise<void> {
    await this.updateSettings({ enabled });
  }

  /**
   * Set volume for auto-play
   */
  async setVolume(volume: number): Promise<void> {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    await this.updateSettings({ volume: clampedVolume });
  }

  /**
   * Set maximum duration for auto-play
   */
  async setMaxDuration(duration: number): Promise<void> {
    await this.updateSettings({ maxDuration: Math.max(1, duration) });
  }

  /**
   * Check if media is currently playing
   */
  isMediaPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Get currently playing media info
   */
  getCurrentMedia(): AutoPlayMediaData | null {
    return this.currentMedia;
  }

  /**
   * Handle app state changes
   */
  async handleAppStateChange(nextAppState: string): Promise<void> {
    console.log(`🎵 App state changed to: ${nextAppState}`);
    
    if (nextAppState === 'background' && this.isPlaying) {
      // App went to background, continue playing if it's audio
      if (this.currentMedia && 
          (this.currentMedia.type === 'audio_message' || this.currentMedia.type === 'voice_note')) {
        console.log('🎵 Continuing audio playback in background');
      } else {
        // Pause video playback when going to background
        console.log('🎵 Pausing video playback (background)');
        await this.stopCurrentMedia();
      }
    }
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    console.log('🧹 Cleaning up auto-play service');
    this.stopCurrentMedia();
    this.isInitialized = false;
  }

  // ============================================================================
  // CALLBACK HOOKS (set by application)
  // ============================================================================

  onMediaStarted?: (data: AutoPlayMediaData) => void;
  onMediaStopped?: (data: AutoPlayMediaData) => void;
  onMediaNotification?: (notification: { message: string; type: string }) => void;
}

// Export singleton instance
export const autoPlayMediaService = new AutoPlayMediaService();
export default autoPlayMediaService;
