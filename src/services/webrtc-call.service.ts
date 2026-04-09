/**
 * WebRTC Call Service
 * 
 * Handles WebRTC peer connections for direct calling between friends.
 * Automatically plays remote streams when receiving calls.
 */

import {
  RTCPeerConnection,
  RTCSessionDescription,
  RTCIceCandidate,
  RTCConfiguration,
  MediaStream,
  mediaDevices,
} from 'react-native-webrtc';
import signalingService from './signaling.service';
import webRTCConfigService from './webrtc-config.service';
import { Platform } from 'react-native';

export interface CallState {
  callId: string;
  peerConnection: RTCPeerConnection | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  callType: 'audio' | 'video';
  isInitiator: boolean;
  remoteUserId: string;
  roomId: string;
  status: 'idle' | 'connecting' | 'ringing' | 'connected' | 'ended';
}

export interface CallCallbacks {
  onLocalStream?: (stream: MediaStream) => void;
  onRemoteStream?: (stream: MediaStream) => void;
  onCallStateChange?: (state: CallState['status']) => void;
  onError?: (error: Error) => void;
  onCallEnded?: () => void;
}

class WebRTCCallService {
  private activeCalls: Map<string, CallState> = new Map();
  private callCallbacks: Map<string, CallCallbacks> = new Map();
  private rtcConfig: RTCConfiguration;

  constructor() {
    this.rtcConfig = webRTCConfigService.getRTCConfiguration();
    this.setupSignalingListeners();
  }

  /**
   * Setup signaling event listeners
   */
  private setupSignalingListeners() {
    // Listen for incoming calls
    signalingService.onIncomingCall((data) => {
      console.log('Incoming call received:', data);
      this.handleIncomingCall(data);
    });

    // Listen for call accepted
    signalingService.onCallAccepted((data) => {
      console.log('Call accepted:', data);
      this.handleCallAccepted(data);
    });

    // Listen for call rejected
    signalingService.onCallRejected((data) => {
      console.log('Call rejected:', data);
      this.handleCallRejected(data);
    });

    // Listen for call ended
    signalingService.onCallEnded((data) => {
      console.log('📴 Call ended:', data);
      this.handleCallEnded(data.callId);
    });

    // Listen for WebRTC signaling (offer, answer, ICE candidates)
    signalingService.onOffer((data) => {
      console.log('Received offer from:', data.sender);
      this.handleOffer(data);
    });

    signalingService.onAnswer((data) => {
      console.log('Received answer from:', data.sender);
      this.handleAnswer(data);
    });

    signalingService.onIceCandidate((data) => {
      console.log('Received ICE candidate from:', data.sender);
      this.handleIceCandidate(data);
    });
  }

  /**
   * Initiate a call to another user
   */
  async initiateCall(
    targetUserId: string,
    callType: 'audio' | 'video',
    callbacks?: CallCallbacks
  ): Promise<string | null> {
    try {
      console.log(`Initiating ${callType} call to: ${targetUserId}`);

      // Generate room ID
      const roomId = `call-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Request permissions
      await this.requestPermissions(callType);

      // Get local media stream
      const localStream = await this.getLocalStream(callType);
      if (!localStream) {
        throw new Error('Failed to get local media stream');
      }

      // Create peer connection
      const peerConnection = new RTCPeerConnection(this.rtcConfig);

      // Add local tracks to peer connection
      localStream.getTracks().forEach((track) => {
        peerConnection.addTrack(track, localStream);
      });

      // Setup ICE candidate handler
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          signalingService.sendIceCandidate(
            targetUserId,
            event.candidate.toJSON(),
            this.getCurrentUserIdSync()
          );
        }
      };

      // Setup remote stream handler
      peerConnection.ontrack = (event) => {
        console.log('📺 Received remote stream');
        const remoteStream = event.streams[0];
        this.handleRemoteStream(roomId, remoteStream);
      };

      // Monitor connection state
      peerConnection.onconnectionstatechange = () => {
        console.log('🔗 Connection state:', peerConnection.connectionState);
        if (peerConnection.connectionState === 'connected') {
          this.updateCallStatus(roomId, 'connected');
        } else if (peerConnection.connectionState === 'disconnected' || 
                   peerConnection.connectionState === 'failed') {
          this.endCall(roomId);
        }
      };

      // Create offer
      const offer = await peerConnection.createOffer(
        webRTCConfigService.getOfferOptions(callType)
      );
      await peerConnection.setLocalDescription(offer);

      // Store call state
      const callState: CallState = {
        callId: '', // Will be set when server responds
        peerConnection,
        localStream,
        remoteStream: null,
        callType,
        isInitiator: true,
        remoteUserId: targetUserId,
        roomId,
        status: 'ringing',
      };

      this.activeCalls.set(roomId, callState);
      if (callbacks) {
        this.callCallbacks.set(roomId, callbacks);
        if (callbacks.onLocalStream) {
          callbacks.onLocalStream(localStream);
        }
      }

      // Send call initiation request
      signalingService.initiateCall(
        targetUserId,
        roomId,
        this.getCurrentUserIdSync(),
        callType,
        (response) => {
          if (response.success) {
            const callId = response.callId;
            callState.callId = callId;
            this.activeCalls.set(roomId, callState);
            this.updateCallStatus(roomId, 'ringing');
            console.log('Call initiated, callId:', callId);
          } else {
            console.error('❌ Failed to initiate call:', response.error);
            this.endCall(roomId);
          }
        }
      );

      return roomId;
    } catch (error) {
      console.error('❌ Error initiating call:', error);
      if (callbacks?.onError) {
        callbacks.onError(error as Error);
      }
      return null;
    }
  }

  /**
   * Handle incoming call
   */
  private async handleIncomingCall(data: {
    callId: string;
    callerId: string;
    callerEmail: string;
    callerUsername: string;
    callType: string;
    roomId: string;
  }) {
    try {
      const callType = data.callType === 'audio' ? 'audio' : 'video';
      const roomId = data.roomId;

      console.log(`Handling incoming ${callType} call from: ${data.callerId}`);

      // Request permissions
      await this.requestPermissions(callType);

      // Create peer connection
      const peerConnection = new RTCPeerConnection(this.rtcConfig);

      // Setup ICE candidate handler
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          signalingService.sendIceCandidate(
            data.callerId,
            event.candidate.toJSON(),
            this.getCurrentUserIdSync()
          );
        }
      };

      // Setup remote stream handler - THIS IS KEY FOR AUTO-PLAY
      peerConnection.ontrack = (event) => {
        console.log('📺 Received remote stream - AUTO-PLAYING');
        const remoteStream = event.streams[0];
        this.handleRemoteStream(roomId, remoteStream);
      };

      // Monitor connection state
      peerConnection.onconnectionstatechange = () => {
        console.log('🔗 Connection state:', peerConnection.connectionState);
        if (peerConnection.connectionState === 'connected') {
          this.updateCallStatus(roomId, 'connected');
        } else if (peerConnection.connectionState === 'disconnected' || 
                   peerConnection.connectionState === 'failed') {
          this.endCall(roomId);
        }
      };

      // Store call state (will be updated when user accepts)
      const callState: CallState = {
        callId: data.callId,
        peerConnection,
        localStream: null,
        remoteStream: null,
        callType,
        isInitiator: false,
        remoteUserId: data.callerId,
        roomId,
        status: 'ringing',
      };

      this.activeCalls.set(roomId, callState);
      this.updateCallStatus(roomId, 'ringing');

      // Note: We don't create answer yet - wait for user to accept
      // The offer will come when caller sends it
    } catch (error) {
      console.error('Error handling incoming call:', error);
    }
  }

  /**
   * Accept an incoming call
   */
  async acceptCall(roomId: string, callbacks?: CallCallbacks): Promise<boolean> {
    try {
      const callState = this.activeCalls.get(roomId);
      if (!callState) {
        console.error('Call not found:', roomId);
        return false;
      }

      console.log('Accepting call:', roomId);

      // Get local media stream
      const localStream = await this.getLocalStream(callState.callType);
      if (!localStream) {
        throw new Error('Failed to get local media stream');
      }

      // Add local tracks to peer connection
      localStream.getTracks().forEach((track) => {
        callState.peerConnection?.addTrack(track, localStream);
      });

      callState.localStream = localStream;
      this.activeCalls.set(roomId, callState);

      if (callbacks) {
        this.callCallbacks.set(roomId, callbacks);
        if (callbacks.onLocalStream) {
          callbacks.onLocalStream(localStream);
        }
      }

      // Accept call via signaling
      signalingService.acceptCall(
        callState.remoteUserId,
        roomId,
        callState.callId,
        (response) => {
          if (response.success) {
            console.log('Call accepted');
            this.updateCallStatus(roomId, 'connecting');
          } else {
            console.error('Failed to accept call:', response.error);
            this.endCall(roomId);
          }
        }
      );

      // Join the room
      signalingService.joinRoom(roomId, this.getCurrentUserIdSync(), (response) => {
        if (response.success) {
          console.log('Joined room:', roomId);
        }
      });

      return true;
    } catch (error) {
      console.error('Error accepting call:', error);
      if (callbacks?.onError) {
        callbacks.onError(error as Error);
      }
      return false;
    }
  }

  /**
   * Reject an incoming call
   */
  async rejectCall(roomId: string): Promise<boolean> {
    try {
      const callState = this.activeCalls.get(roomId);
      if (!callState) {
        console.error('Call not found:', roomId);
        return false;
      }

      console.log('Rejecting call:', roomId);

      // Reject call via signaling
      signalingService.rejectCall(
        callState.remoteUserId,
        roomId,
        callState.callId,
        (response) => {
          console.log('Call rejected');
        }
      );

      // Cleanup
      this.endCall(roomId);
      return true;
    } catch (error) {
      console.error('Error rejecting call:', error);
      return false;
    }
  }

  /**
   * Handle offer from caller
   */
  private async handleOffer(data: { sdp: any; sender: string }) {
    try {
      // Find call by sender ID
      const callState = Array.from(this.activeCalls.values()).find(
        (call) => call.remoteUserId === data.sender && call.status === 'ringing'
      );

      if (!callState || !callState.peerConnection) {
        console.warn('Call not found for offer from:', data.sender);
        return;
      }

      console.log('Processing offer from:', data.sender);

      // Set remote description
      await callState.peerConnection.setRemoteDescription(
        new RTCSessionDescription(data.sdp)
      );

      // Create answer
      const answer = await callState.peerConnection.createAnswer();
      await callState.peerConnection.setLocalDescription(answer);

      // Send answer
      signalingService.sendAnswer(
        data.sender,
        callState.peerConnection.localDescription?.toJSON() || {},
        this.getCurrentUserIdSync()
      );

      this.updateCallStatus(callState.roomId, 'connecting');
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }

  /**
   * Handle answer from receiver
   */
  private async handleAnswer(data: { sdp: any; sender: string }) {
    try {
      // Find call by sender ID
      const callState = Array.from(this.activeCalls.values()).find(
        (call) => call.remoteUserId === data.sender && call.isInitiator
      );

      if (!callState || !callState.peerConnection) {
        console.warn('Call not found for answer from:', data.sender);
        return;
      }

      console.log('Processing answer from:', data.sender);

      // Set remote description
      await callState.peerConnection.setRemoteDescription(
        new RTCSessionDescription(data.sdp)
      );

      this.updateCallStatus(callState.roomId, 'connecting');
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }

  /**
   * Handle ICE candidate
   */
  private async handleIceCandidate(data: { candidate: any; sender: string }) {
    try {
      // Find call by sender ID
      const callState = Array.from(this.activeCalls.values()).find(
        (call) => call.remoteUserId === data.sender
      );

      if (!callState || !callState.peerConnection) {
        console.warn('⚠️ Call not found for ICE candidate from:', data.sender);
        return;
      }

      if (data.candidate) {
        await callState.peerConnection.addIceCandidate(
          new RTCIceCandidate(data.candidate)
        );
      }
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }

  /**
   * Handle remote stream - AUTO-PLAY
   */
  private handleRemoteStream(roomId: string, remoteStream: MediaStream) {
    const callState = this.activeCalls.get(roomId);
    if (!callState) {
      console.warn('Call not found for remote stream:', roomId);
      return;
    }

    callState.remoteStream = remoteStream;
    this.activeCalls.set(roomId, callState);

    // Notify callbacks - THIS AUTOMATICALLY PLAYS THE STREAM
    const callbacks = this.callCallbacks.get(roomId);
    if (callbacks?.onRemoteStream) {
      console.log('🎵 Auto-playing remote stream');
      callbacks.onRemoteStream(remoteStream);
    }

    this.updateCallStatus(roomId, 'connected');
  }

  /**
   * Handle call accepted
   */
  private async handleCallAccepted(data: { userId: string; roomId: string; callId?: string }) {
    const callState = this.activeCalls.get(data.roomId);
    if (!callState) {
      console.warn('Call not found for accepted event:', data.roomId);
      return;
    }

    // If we're the caller, send offer
    if (callState.isInitiator && callState.peerConnection) {
      try {
        const offer = await callState.peerConnection.createOffer(
          webRTCConfigService.getOfferOptions(callState.callType)
        );
        await callState.peerConnection.setLocalDescription(offer);

        signalingService.sendOffer(
          callState.remoteUserId,
          callState.peerConnection.localDescription?.toJSON() || {},
          this.getCurrentUserIdSync()
        );
      } catch (error) {
        console.error('Error creating offer after call accepted:', error);
      }
    }
  }

  /**
   * Handle call rejected
   */
  private handleCallRejected(data: { userId: string; roomId: string; callId?: string }) {
    this.endCall(data.roomId);
  }

  /**
   * Handle call ended
   */
  private handleCallEnded(callId: string) {
    const callState = Array.from(this.activeCalls.values()).find(
      (call) => call.callId === callId
    );
    if (callState) {
      this.endCall(callState.roomId);
    }
  }

  /**
   * End a call
   */
  async endCall(roomId: string): Promise<boolean> {
    try {
      const callState = this.activeCalls.get(roomId);
      if (!callState) {
        console.warn('Call not found:', roomId);
        return false;
      }

      console.log('Ending call:', roomId);

      // Close peer connection
      if (callState.peerConnection) {
        callState.peerConnection.close();
      }

      // Stop local stream
      if (callState.localStream) {
        callState.localStream.getTracks().forEach((track) => track.stop());
      }

      // Stop remote stream
      if (callState.remoteStream) {
        callState.remoteStream.getTracks().forEach((track) => track.stop());
      }

      // Leave room
      signalingService.leaveRoom(roomId, this.getCurrentUserIdSync());

      // Notify callbacks
      const callbacks = this.callCallbacks.get(roomId);
      if (callbacks?.onCallEnded) {
        callbacks.onCallEnded();
      }

      // Cleanup
      this.activeCalls.delete(roomId);
      this.callCallbacks.delete(roomId);

      return true;
    } catch (error) {
      console.error('❌ Error ending call:', error);
      return false;
    }
  }

  /**
   * Get local media stream
   */
  private async getLocalStream(callType: 'audio' | 'video'): Promise<MediaStream | null> {
    try {
      const constraints = webRTCConfigService.getMediaConstraints(callType);
      const stream = await mediaDevices.getUserMedia(constraints);
      return stream;
    } catch (error) {
      console.error('❌ Error getting local stream:', error);
      return null;
    }
  }

  /**
   * Request permissions
   */
  private async requestPermissions(callType: 'audio' | 'video'): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        const { PermissionsAndroid } = require('react-native');
        
        if (callType === 'video') {
          const cameraPermission = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.CAMERA
          );
          if (cameraPermission !== PermissionsAndroid.RESULTS.GRANTED) {
            throw new Error('Camera permission denied');
          }
        }

        const audioPermission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        if (audioPermission !== PermissionsAndroid.RESULTS.GRANTED) {
          throw new Error('Audio permission denied');
        }
      }

      return true;
    } catch (error) {
      console.error('❌ Permission error:', error);
      return false;
    }
  }

  /**
   * Update call status
   */
  private updateCallStatus(roomId: string, status: CallState['status']) {
    const callState = this.activeCalls.get(roomId);
    if (callState) {
      callState.status = status;
      this.activeCalls.set(roomId, callState);

      const callbacks = this.callCallbacks.get(roomId);
      if (callbacks?.onCallStateChange) {
        callbacks.onCallStateChange(status);
      }
    }
  }

  /**
   * Get current user ID (from storage or auth service)
   */
  private async getCurrentUserId(): Promise<string> {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const userId = await AsyncStorage.getItem('userId');
      if (userId) {
        return userId;
      }
      
      // Fallback: try to get from user object
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        return user._id || user.id || '';
      }
      
      console.warn('⚠️ No user ID found in storage');
      return '';
    } catch (error) {
      console.error('❌ Error getting user ID:', error);
      return '';
    }
  }
  
  /**
   * Synchronous version - use stored value
   */
  private getCurrentUserIdSync(): string {
    // This will be set when user connects
    return this.currentUserId || '';
  }
  
  private currentUserId: string = '';
  
  /**
   * Set current user ID (call this after login)
   */
  async setCurrentUserId(userId: string) {
    this.currentUserId = userId;
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      await AsyncStorage.setItem('userId', userId);
    } catch (error) {
      console.error('❌ Error saving user ID:', error);
    }
  }

  /**
   * Get call state
   */
  getCallState(roomId: string): CallState | undefined {
    return this.activeCalls.get(roomId);
  }

  /**
   * Set callbacks for a call
   */
  setCallbacks(roomId: string, callbacks: CallCallbacks) {
    this.callCallbacks.set(roomId, callbacks);
  }
}

export default new WebRTCCallService();

