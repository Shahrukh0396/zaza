/**
 * Enhanced WebRTC Configuration Service
 * 
 * Provides optimized WebRTC configurations for high-quality audio/video transmission
 * with adaptive bitrate, network optimization, and quality monitoring
 */

import { Platform } from 'react-native';

export interface MediaConstraints {
  audio: any;
  video: any;
}

export interface RTCConfiguration {
  iceServers: any[];
  iceCandidatePoolSize: number;
  bundlePolicy: string;
  rtcpMuxPolicy: string;
  iceTransportPolicy: string;
  sdpSemantics: string;
}

export interface QualitySettings {
  video: {
    width: { ideal: number; max: number };
    height: { ideal: number; max: number };
    frameRate: { ideal: number; max: number };
    bitrate: { ideal: number; max: number };
  };
  audio: {
    sampleRate: number;
    channelCount: number;
    bitrate: number;
  };
}

export interface NetworkConditions {
  connectionType: 'wifi' | 'cellular' | 'ethernet' | 'unknown';
  effectiveType: 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';
  downlink: number;
  rtt: number;
}

class WebRTCConfigService {
  private currentNetworkConditions: NetworkConditions = {
    connectionType: 'unknown',
    effectiveType: 'unknown',
    downlink: 0,
    rtt: 0,
  };

  private qualitySettings: QualitySettings = {
    video: {
      width: { ideal: 1280, max: 1920 },
      height: { ideal: 720, max: 1080 },
      frameRate: { ideal: 30, max: 60 },
      bitrate: { ideal: 2000000, max: 4000000 }, // 2-4 Mbps
    },
    audio: {
      sampleRate: 48000,
      channelCount: 2,
      bitrate: 128000, // 128 kbps
    },
  };

  /**
   * Get optimized RTC configuration based on network conditions
   */
  getRTCConfiguration(): RTCConfiguration {
    const isLowBandwidth = this.isLowBandwidth();
    
    return {
      iceServers: this.getICEServers(),
      iceCandidatePoolSize: isLowBandwidth ? 5 : 10,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      iceTransportPolicy: 'all',
      sdpSemantics: 'unified-plan',
    };
  }

  /**
   * Get ICE servers with fallbacks
   */
  private getICEServers(): any[] {
    return [
      // Google STUN servers
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      
      // Additional STUN servers for better connectivity
      { urls: 'stun:stun.stunprotocol.org:3478' },
      { urls: 'stun:stun.voiparound.com' },
      { urls: 'stun:stun.voipbuster.com' },
      { urls: 'stun:stun.voipstunt.com' },
      { urls: 'stun:stun.counterpath.com' },
      { urls: 'stun:stun.1und1.de' },
      
      // TURN servers (you would add your own TURN servers here)
      // { urls: 'turn:your-turn-server.com:3478', username: 'user', credential: 'pass' },
    ];
  }

  /**
   * Get optimized media constraints based on call type and network conditions
   */
  getMediaConstraints(
    callType: 'audio' | 'video' | 'screen_share' | 'broadcast',
    isLowBandwidth: boolean = false
  ): MediaConstraints {
    const baseAudioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: this.qualitySettings.audio.sampleRate,
      channelCount: this.qualitySettings.audio.channelCount,
      latency: 0.01, // 10ms latency
      volume: 1.0,
    };

    const baseVideoConstraints = {
      width: isLowBandwidth 
        ? { ideal: 640, max: 1280 }
        : this.qualitySettings.video.width,
      height: isLowBandwidth 
        ? { ideal: 480, max: 720 }
        : this.qualitySettings.video.height,
      frameRate: isLowBandwidth 
        ? { ideal: 15, max: 30 }
        : this.qualitySettings.video.frameRate,
      facingMode: 'user',
      aspectRatio: 16 / 9,
    };

    switch (callType) {
      case 'audio':
        return {
          audio: baseAudioConstraints,
          video: false,
        };

      case 'video':
        return {
          audio: baseAudioConstraints,
          video: baseVideoConstraints,
        };

      case 'screen_share':
        return {
          audio: baseAudioConstraints,
          video: {
            ...baseVideoConstraints,
            mediaSource: 'screen',
            width: { ideal: 1920, max: 1920 },
            height: { ideal: 1080, max: 1080 },
            frameRate: { ideal: 30, max: 30 },
          },
        };

      case 'broadcast':
        return {
          audio: {
            ...baseAudioConstraints,
            sampleRate: 44100, // Slightly lower for broadcast
            channelCount: 1, // Mono for broadcast
          },
          video: {
            ...baseVideoConstraints,
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30, max: 30 },
          },
        };

      default:
        return {
          audio: baseAudioConstraints,
          video: baseVideoConstraints,
        };
    }
  }

  /**
   * Get optimized offer options based on call type
   */
  getOfferOptions(callType: 'audio' | 'video' | 'screen_share' | 'broadcast'): any {
    const isLowBandwidth = this.isLowBandwidth();

    switch (callType) {
      case 'audio':
        return {
          offerToReceiveAudio: true,
          offerToReceiveVideo: false,
          voiceActivityDetection: true,
        };

      case 'video':
        return {
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
          voiceActivityDetection: true,
        };

      case 'screen_share':
        return {
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
          voiceActivityDetection: true,
        };

      case 'broadcast':
        return {
          offerToReceiveAudio: false,
          offerToReceiveVideo: false,
          voiceActivityDetection: true,
        };

      default:
        return {
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
          voiceActivityDetection: true,
        };
    }
  }

  /**
   * Get optimized answer options
   */
  getAnswerOptions(): any {
    return {
      voiceActivityDetection: true,
    };
  }

  /**
   * Configure RTCRtpSender parameters for optimal quality
   */
  configureSenderParameters(sender: any, trackKind: 'audio' | 'video'): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const parameters = sender.getParameters();
        
        if (trackKind === 'video') {
          // Configure video encoding parameters
          if (!parameters.encodings) {
            parameters.encodings = [{}];
          }

          const isLowBandwidth = this.isLowBandwidth();
          const encoding = parameters.encodings[0];

          // Set bitrate based on network conditions
          if (isLowBandwidth) {
            encoding.maxBitrate = 500000; // 500 kbps
            encoding.maxFramerate = 15;
            encoding.scaleResolutionDownBy = 2;
          } else {
            encoding.maxBitrate = this.qualitySettings.video.bitrate.max;
            encoding.maxFramerate = this.qualitySettings.video.frameRate.max;
            encoding.scaleResolutionDownBy = 1;
          }

          // Enable adaptive bitrate
          encoding.adaptivePtime = true;
          encoding.networkPriority = 'high';

          // Set codec preferences
          parameters.codecPayloadType = this.getPreferredVideoCodec();
        } else if (trackKind === 'audio') {
          // Configure audio encoding parameters
          if (!parameters.encodings) {
            parameters.encodings = [{}];
          }

          const encoding = parameters.encodings[0];
          encoding.maxBitrate = this.qualitySettings.audio.bitrate;
          encoding.adaptivePtime = true;
          encoding.networkPriority = 'high';

          // Set codec preferences
          parameters.codecPayloadType = this.getPreferredAudioCodec();
        }

        sender.setParameters(parameters)
          .then(() => {
            console.log(`${trackKind} sender parameters configured`);
            resolve();
          })
          .catch((error:any) => {
            console.error(`Error configuring ${trackKind} sender parameters:`, error);
            reject(error);
          });
      } catch (error) {
        console.error(`Error getting ${trackKind} sender parameters:`, error);
        reject(error);
      }
    });
  }

  /**
   * Get preferred video codec
   */
  private getPreferredVideoCodec(): number {
    // VP8 is generally preferred for better compatibility
    // You can adjust this based on your needs
    return 96; // VP8 payload type
  }

  /**
   * Get preferred audio codec
   */
  private getPreferredAudioCodec(): number {
    // Opus is preferred for high-quality audio
    return 111; // Opus payload type
  }

  /**
   * Check if current network conditions are low bandwidth
   */
  private isLowBandwidth(): boolean {
    return (
      this.currentNetworkConditions.effectiveType === 'slow-2g' ||
      this.currentNetworkConditions.effectiveType === '2g' ||
      this.currentNetworkConditions.downlink < 1.0 // Less than 1 Mbps
    );
  }

  /**
   * Update network conditions
   */
  updateNetworkConditions(conditions: Partial<NetworkConditions>): void {
    this.currentNetworkConditions = {
      ...this.currentNetworkConditions,
      ...conditions,
    };

    console.log('Network conditions updated:', this.currentNetworkConditions);
    
    // Adjust quality settings based on network conditions
    this.adjustQualityForNetwork();
  }

  /**
   * Adjust quality settings based on network conditions
   */
  private adjustQualityForNetwork(): void {
    const isLowBandwidth = this.isLowBandwidth();
    const isHighLatency = this.currentNetworkConditions.rtt > 200;

    if (isLowBandwidth) {
      // Reduce quality for low bandwidth
      this.qualitySettings.video.width = { ideal: 640, max: 1280 };
      this.qualitySettings.video.height = { ideal: 480, max: 720 };
      this.qualitySettings.video.frameRate = { ideal: 15, max: 30 };
      this.qualitySettings.video.bitrate = { ideal: 500000, max: 1000000 };
      this.qualitySettings.audio.bitrate = 64000; // 64 kbps
    } else {
      // High quality for good bandwidth
      this.qualitySettings.video.width = { ideal: 1280, max: 1920 };
      this.qualitySettings.video.height = { ideal: 720, max: 1080 };
      this.qualitySettings.video.frameRate = { ideal: 30, max: 60 };
      this.qualitySettings.video.bitrate = { ideal: 2000000, max: 4000000 };
      this.qualitySettings.audio.bitrate = 128000; // 128 kbps
    }

    if (isHighLatency) {
      // Reduce frame rate for high latency
      this.qualitySettings.video.frameRate.max = Math.min(
        this.qualitySettings.video.frameRate.max,
        30
      );
    }

    console.log('Quality settings adjusted:', this.qualitySettings);
  }

  /**
   * Get current quality settings
   */
  getQualitySettings(): QualitySettings {
    return { ...this.qualitySettings };
  }

  /**
   * Set custom quality settings
   */
  setQualitySettings(settings: Partial<QualitySettings>): void {
    this.qualitySettings = {
      ...this.qualitySettings,
      ...settings,
    };
    console.log('Quality settings updated:', this.qualitySettings);
  }

  /**
   * Get network conditions
   */
  getNetworkConditions(): NetworkConditions {
    return { ...this.currentNetworkConditions };
  }

  /**
   * Monitor WebRTC stats for quality adjustment
   */
  async monitorWebRTCStats(peerConnection: any): Promise<void> {
    try {
      const stats = await peerConnection.getStats();
      
      stats.forEach((report: any) => {
        if (report.type === 'inbound-rtp' && report.kind === 'video') {
          const fps = report.framesPerSecond || 0;
          const bitrate = Math.round((report.bytesReceived * 8) / 1000);
          const packetLoss = report.packetsLost / (report.packetsReceived + report.packetsLost) * 100;
          
          console.log(`Video Stats: ${fps} fps, ${bitrate} kbps, ${packetLoss.toFixed(2)}% loss`);
          
          // Adjust quality based on stats
          if (packetLoss > 5) {
            console.log('High packet loss detected, reducing quality');
            this.updateNetworkConditions({ effectiveType: '2g' });
          }
        }
        
        if (report.type === 'inbound-rtp' && report.kind === 'audio') {
          const bitrate = Math.round((report.bytesReceived * 8) / 1000);
          const packetLoss = report.packetsLost / (report.packetsReceived + report.packetsLost) * 100;
          
          console.log(`Audio Stats: ${bitrate} kbps, ${packetLoss.toFixed(2)}% loss`);
        }
      });
    } catch (error) {
      console.error('Error monitoring WebRTC stats:', error);
    }
  }

  /**
   * Get platform-specific optimizations
   */
  getPlatformOptimizations(): any {
    if (Platform.OS === 'ios') {
      return {
        // iOS-specific optimizations
        audioProcessing: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        videoProcessing: {
          hardwareAcceleration: true,
          lowLatencyMode: true,
        },
      };
    } else if (Platform.OS === 'android') {
      return {
        // Android-specific optimizations
        audioProcessing: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          acousticEchoCancellation: true,
        },
        videoProcessing: {
          hardwareAcceleration: true,
          lowLatencyMode: true,
          surfaceView: true,
        },
      };
    }
    
    return {};
  }
}

// Export singleton instance
export const webRTCConfigService = new WebRTCConfigService();
export default webRTCConfigService;
