/**
 * WebRTC Broadcast Service for React Native
 * 
 * Features:
 * - Start broadcasts (instant streaming)
 * - Receive broadcasts (passive auto-connect)
 * - Join broadcasts (lazy join to interactive)
 * - Handle renegotiation
 * - Cleanup and error handling
 */

import { io, Socket } from 'socket.io-client';
import {
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  mediaDevices,
  MediaStream,
  MediaStreamTrack,
} from 'react-native-webrtc';
import { RTCConfiguration } from './webrtc-config.service';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface BroadcastState {
  callId: string;
  peerConnection: RTCPeerConnection;
  mode: 'broadcasting' | 'interactive';
  role: 'broadcaster' | 'receiver';
  otherUserId: string;
  otherUserEmail?: string;
  otherUserUsername?: string;
  localStream?: MediaStream;
  remoteStream?: MediaStream;
  callType?: string;
}

export interface StartBroadcastOptions {
  targetUserId: string;
  callType: 'BROADCAST' | 'LIVE_MESSAGE' | 'AUDIO' | 'VIDEO';
  audio?: boolean;
  video?: boolean;
}

export interface IncomingBroadcastData {
  callId: string;
  broadcasterId: string;
  broadcasterEmail: string;
  broadcasterUsername: string;
  callType: string;
  sdp: any;
}

// ============================================================================
// BROADCAST SERVICE CLASS
// ============================================================================

class BroadcastService {
  private socket: Socket | null = null;
  private activeBroadcasts: Map<string, BroadcastState> = new Map();
  private myUserId: string = '';
  private serverUrl: string = '';
  private authToken: string = '';
  
  // WebRTC configuration
  private rtcConfig: RTCConfiguration = {
  iceServers: [
    // STUN (keep these)
    { urls: 'stun:stun.l.google.com:19302' },

    // TURN (YOUR AWS SERVER)
    {
      urls: [
        'turn:54.151.237.205:3478?transport=udp',
        'turn:54.151.237.205:3478?transport=tcp',
        'turns:54.151.237.205:5349?transport=tcp',
      ],
      username: 'testuser',
      credential: 'testpassword',
    },
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: "balanced",
  rtcpMuxPolicy: "require",
  iceTransportPolicy: "all",
  sdpSemantics: "unified-plan",
};

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  /**
   * Initialize and connect to signaling server
   */
  async connect(serverUrl: string, authToken: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      try {
        console.log('🔌 Connecting to broadcast server:', serverUrl);
        
        // If already connected, disconnect first
        if (this.socket && this.socket.connected) {
          console.log('Already connected, disconnecting first...');
          this.socket.disconnect();
          this.socket = null;
        }
        
        this.serverUrl = serverUrl;
        this.authToken = authToken;

        console.log('🔌 Creating socket connection...');
        // Initialize Socket.IO connection with authentication
        this.socket = io(serverUrl + '/signaling', {
          auth: { token: authToken },
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          reconnectionAttempts: 5,
        });
        
        console.log('🔌 Socket created, waiting for connection...');

        // Connection successful
        this.socket.on('connected', (data) => {
          this.myUserId = data.user.id || data.user._id;
          console.log('Connected to broadcast server:', data.user);
          resolve(true);
        });

        // Connection successful (alternative event)
        this.socket.on('connect', () => {
          console.log('Socket connected');
          if (!this.myUserId) {
            // If we haven't received user data yet, try to get it
            this.socket?.emit('get-user-info', {}, (response: any) => {
              if (response && response.user) {
                this.myUserId = response.user.id || response.user._id;
                resolve(true);
              }
            });
          }
        });

        // Authentication error
        this.socket.on('auth_error', (data) => {
          console.error('❌ Authentication failed:', data);
          console.error('❌ Token was:', authToken?.substring(0, 20) + '...');
          this.socket?.disconnect();
          reject(new Error(`Authentication failed: ${data.message || 'Invalid token'}`));
        });

        // Connection error
        this.socket.on('connect_error', (error) => {
          console.error('❌ Connection error:', error);
          console.error('❌ Error message:', error.message);
          console.error('❌ Error type:', error.type);
          reject(new Error(`Connection error: ${error.message || 'Unknown error'}`));
        });

        this.setupBroadcastHandlers();
        
        // Timeout after 10 seconds
        setTimeout(() => {
          if (!this.socket?.connected) {
            reject(new Error('Connection timeout'));
          }
        }, 10000);
      } catch (error) {
        console.error('❌ Error connecting to broadcast server:', error);
        reject(error);
      }
    });
  }

  /**
   * Set up broadcast-specific socket event handlers
   */
  private setupBroadcastHandlers() {
    if (!this.socket) return;

    // ========== BROADCAST EVENTS ==========

    // Incoming broadcast notification (receiver)
    this.socket.on('incoming-broadcast', (data: IncomingBroadcastData) => {
      console.log('Incoming broadcast from:', data.broadcasterUsername);
      this.handleIncomingBroadcast(data);
    });

    // Broadcast answer (broadcaster)
    this.socket.on('broadcast-answer', (data: any) => {
      console.log('Receiver connected:', data.receiverEmail);
      this.handleBroadcastAnswer(data);
    });

    // Receiver joined (broadcaster)
    this.socket.on('receiver-joined', (data: any) => {
      console.log('🎉 Receiver joined:', data.receiverUsername);
      this.handleReceiverJoined(data);
    });

    // Renegotiation (both)
    this.socket.on('renegotiate', (data: any) => {
      console.log('Renegotiating connection with:', data.senderEmail);
      this.handleRenegotiation(data);
    });

    // Broadcast ended (receiver or broadcaster)
    this.socket.on('broadcast-ended', (data: any) => {
      console.log('📴 Broadcast ended by:', data.endedBy);
      this.handleBroadcastEnded(data);
    });

    // ========== ICE EVENTS ==========

    this.socket.on('ice-candidate', (data: any) => {
      this.handleRemoteIceCandidate(data);
    });

    // ========== CONNECTION EVENTS ==========

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Disconnected from broadcast server:', reason);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('Reconnected to broadcast server, attempt:', attemptNumber);
    });
  }

  // ============================================================================
  // PUBLIC API - START BROADCAST
  // ============================================================================

  /**
   * Start a broadcast to another user (instant streaming)
   */
  async startBroadcast(options: StartBroadcastOptions): Promise<string | null> {
    try {
      console.log('🎬 Starting broadcast to:', options.targetUserId);

      if (!this.socket?.connected) {
        throw new Error('Not connected to signaling server');
      }

      // 1. Get local media stream
      const localStream = await mediaDevices.getUserMedia({
        audio: options.audio ?? true,
        video: options.video ?? true,
      });

      console.log('Got local stream');

      // 2. Create peer connection
      const peerConnection = new RTCPeerConnection(this.rtcConfig);

      // 3. Add local tracks
      localStream.getTracks().forEach((track: MediaStreamTrack) => {
        peerConnection.addTrack(track, localStream);
        console.log(`➕ Added ${track.kind} track to peer connection`);
      });

      // 4. Set up ICE candidate handler
      peerConnection.onicecandidate = (event: any) => {
        if (event.candidate) {
          console.log('Sending ICE candidate');
          this.socket?.emit('ice-candidate', {
            target: options.targetUserId,
            candidate: event.candidate,
            sender: this.myUserId,
          });
        }
      };

      // 5. Monitor connection state
      peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
        
        if (peerConnection.connectionState === 'connected') {
          this.onConnectionStateChange?.('connected');
        } else if (peerConnection.connectionState === 'failed') {
          this.onConnectionStateChange?.('failed');
        } else if (peerConnection.connectionState === 'disconnected') {
          this.onConnectionStateChange?.('disconnected');
        }
      };

      // 6. Create SDP offer
      const offer = await peerConnection.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
      });
      await peerConnection.setLocalDescription(offer);

      console.log('Sending broadcast request');

      // 7. Send broadcast request to server
      return new Promise((resolve, reject) => {
        this.socket?.emit(
          'start-broadcast',
          {
            targetUserId: options.targetUserId,
            callType: options.callType,
            sdp: peerConnection.localDescription,
          },
          (response: any) => {
            if (response.success) {
              const callId = response.callId;

              // Store broadcast state
              this.activeBroadcasts.set(callId, {
                callId,
                peerConnection,
                mode: 'broadcasting',
                role: 'broadcaster',
                otherUserId: options.targetUserId,
                localStream,
                callType: options.callType,
              });

              console.log('Broadcast started:', callId);
              
              // Notify application
              this.onLocalStream?.(callId, localStream);
              
              resolve(callId);
            } else {
              console.error('❌ Failed to start broadcast:', response.error);
              peerConnection.close();
              localStream.getTracks().forEach((track) => track.stop());
              reject(new Error(response.error));
            }
          }
        );
      });
    } catch (error) {
      console.error('❌ Error starting broadcast:', error);
      return null;
    }
  }

  // ============================================================================
  // BROADCAST EVENT HANDLERS
  // ============================================================================

  /**
   * Handle incoming broadcast (receiver - passive auto-connect)
   */
  private async handleIncomingBroadcast(data: IncomingBroadcastData) {
    try {
      const { callId, broadcasterId, broadcasterEmail, broadcasterUsername, sdp, callType } = data;

      console.log('Processing incoming broadcast:', callId);

      // Show notification to user
      this.onIncomingBroadcast?.(data);

      // 1. Create peer connection for receiving
      const peerConnection = new RTCPeerConnection(this.rtcConfig);

      // 2. Set up remote stream handler
      peerConnection.ontrack = (event: any) => {
        console.log('📺 Receiving track from broadcaster:', event.track.kind);
        
        if (event.streams && event.streams[0]) {
          const remoteStream = event.streams[0];
          console.log('Got remote stream');

          // Update state
          const broadcast = this.activeBroadcasts.get(callId);
          if (broadcast) {
            broadcast.remoteStream = remoteStream;
            
            // Notify application
            this.onRemoteStream?.(callId, remoteStream);
          }
        }
      };

      // 3. Set up ICE candidate handler
      peerConnection.onicecandidate = (event: any) => {
        if (event.candidate) {
          console.log('Sending ICE candidate to broadcaster');
          this.socket?.emit('ice-candidate', {
            target: broadcasterId,
            candidate: event.candidate,
            sender: this.myUserId,
          });
        }
      };

      // 4. Monitor connection state
      peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
      };

      // 5. Set remote description (broadcaster's offer)
      await peerConnection.setRemoteDescription(
        new RTCSessionDescription(sdp)
      );

      console.log('Remote description set');

      // 6. Create answer
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      console.log('Sending answer to broadcaster');

      // 7. Send answer to broadcaster
      this.socket?.emit('broadcast-answer', {
        callId,
        targetUserId: broadcasterId,
        sdp: peerConnection.localDescription,
      });

      // 8. Store broadcast state
      this.activeBroadcasts.set(callId, {
        callId,
        peerConnection,
        mode: 'broadcasting',
        role: 'receiver',
        otherUserId: broadcasterId,
        otherUserEmail: broadcasterEmail,
        otherUserUsername: broadcasterUsername,
        callType,
      });

      console.log('Auto-connected to broadcast:', callId);
    } catch (error) {
      console.error('❌ Error handling incoming broadcast:', error);
    }
  }

  /**
   * Handle broadcast answer (broadcaster receives receiver's answer)
   */
  private async handleBroadcastAnswer(data: any) {
    try {
      const { callId, sdp, receiverEmail, receiverUsername } = data;
      const broadcast = this.activeBroadcasts.get(callId);

      if (!broadcast) {
        console.warn('⚠️ Broadcast not found:', callId);
        return;
      }

      // Update broadcast info
      broadcast.otherUserEmail = receiverEmail;
      broadcast.otherUserUsername = receiverUsername;

      // Set remote description (receiver's answer)
      await broadcast.peerConnection.setRemoteDescription(
        new RTCSessionDescription(sdp)
      );

      console.log('Receiver answer processed:', callId);
      
      // Notify application
      this.onReceiverConnected?.(callId, receiverEmail, receiverUsername);
    } catch (error) {
      console.error('❌ Error handling broadcast answer:', error);
    }
  }

  /**
   * Handle receiver joined (broadcaster - receiver wants to join)
   */
  private async handleReceiverJoined(data: any) {
    try {
      const { callId, receiverId, receiverEmail, receiverUsername, requestRenegotiation } = data;

      if (!requestRenegotiation) return;

      const broadcast = this.activeBroadcasts.get(callId);
      if (!broadcast) {
        console.warn('⚠️ Broadcast not found:', callId);
        return;
      }

      console.log('Receiver wants to join, renegotiating...');

      // Set up handler for incoming receiver stream
      broadcast.peerConnection.ontrack = (event: any) => {
        console.log('📺 Receiving track from receiver:', event.track.kind);
        
        if (event.streams && event.streams[0]) {
          const remoteStream = event.streams[0];
          broadcast.remoteStream = remoteStream;
          this.onRemoteStream?.(callId, remoteStream);
        }
      };

      // Create new offer for two-way communication
      const offer = await broadcast.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await broadcast.peerConnection.setLocalDescription(offer);

      console.log('Sending renegotiation offer');

      // Send renegotiation offer
      this.socket?.emit('renegotiate', {
        callId,
        targetUserId: receiverId,
        sdp: broadcast.peerConnection.localDescription,
        newMode: 'interactive',
      });

      // Update mode
      broadcast.mode = 'interactive';

      console.log('Renegotiation offer sent:', callId);
      
      // Notify application
      this.onModeChanged?.(callId, 'interactive');
    } catch (error) {
      console.error('❌ Error handling receiver joined:', error);
    }
  }

  /**
   * Handle renegotiation (both broadcaster and receiver)
   */
  private async handleRenegotiation(data: any) {
    try {
      const { callId, sdp, senderId, newMode } = data;
      const broadcast = this.activeBroadcasts.get(callId);

      if (!broadcast) {
        console.warn('⚠️ Broadcast not found:', callId);
        return;
      }

      console.log('Processing renegotiation...');

      // If we're the receiver and this is an offer, we need to add our stream
      if (broadcast.role === 'receiver' && sdp.type === 'offer') {
        // 1. Get local media stream (now we're sending too)
        const localStream = await mediaDevices.getUserMedia({
          audio: true,
          video: true,
        });

        console.log('Got local stream for joining');

        broadcast.localStream = localStream;

        // 2. Add local tracks
        localStream.getTracks().forEach((track: MediaStreamTrack) => {
          broadcast.peerConnection.addTrack(track, localStream);
          console.log(`➕ Added ${track.kind} track for interactive mode`);
        });

        // Notify application that we now have a local stream
        this.onLocalStream?.(callId, localStream);
      }

      // 3. Set remote description
      await broadcast.peerConnection.setRemoteDescription(
        new RTCSessionDescription(sdp)
      );

      console.log('Remote description set during renegotiation');

      // 4. If it's an offer, create and send answer
      if (sdp.type === 'offer') {
        const answer = await broadcast.peerConnection.createAnswer();
        await broadcast.peerConnection.setLocalDescription(answer);

        console.log('Sending renegotiation answer');

        this.socket?.emit('renegotiate', {
          callId,
          targetUserId: senderId,
          sdp: broadcast.peerConnection.localDescription,
          newMode,
        });
      }

      // 5. Update mode
      broadcast.mode = newMode;

      console.log('Renegotiation complete, mode:', newMode);
      
      // Notify application
      this.onModeChanged?.(callId, newMode);
    } catch (error) {
      console.error('❌ Error handling renegotiation:', error);
    }
  }

  /**
   * Handle broadcast ended
   */
  private handleBroadcastEnded(data: any) {
    const { callId, reason, endedBy } = data;
    const broadcast = this.activeBroadcasts.get(callId);

    if (broadcast) {
      // Close peer connection
      broadcast.peerConnection.close();

      // Stop local streams
      if (broadcast.localStream) {
        broadcast.localStream.getTracks().forEach((track) => track.stop());
      }

      // Remove from active broadcasts
      this.activeBroadcasts.delete(callId);

      // Notify application
      this.onBroadcastEnded?.(callId, reason, endedBy);
    }

    console.log('📴 Broadcast cleaned up:', callId);
  }

  /**
   * Handle remote ICE candidate
   */
  private async handleRemoteIceCandidate(data: any) {
    const { sender, candidate } = data;

    // Find broadcast by other user ID
    const broadcast = Array.from(this.activeBroadcasts.values()).find(
      (b) => b.otherUserId === sender
    );

    if (broadcast && candidate) {
      try {
        await broadcast.peerConnection.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
        console.log('ICE candidate added');
      } catch (error) {
        console.error('❌ Error adding ICE candidate:', error);
      }
    }
  }

  // ============================================================================
  // PUBLIC API - JOIN BROADCAST
  // ============================================================================

  /**
   * Join an ongoing broadcast (receiver - convert to interactive)
   */
  async joinBroadcast(callId: string): Promise<boolean> {
    const broadcast = this.activeBroadcasts.get(callId);

    if (!broadcast) {
      console.error('❌ Broadcast not found:', callId);
      return false;
    }

    if (broadcast.role !== 'receiver') {
      console.error('❌ Only receivers can join broadcasts');
      return false;
    }

    if (broadcast.mode === 'interactive') {
      console.warn('⚠️ Already in interactive mode');
      return true;
    }

    console.log('Sending join request for broadcast:', callId);

    return new Promise((resolve) => {
      this.socket?.emit(
        'join-broadcast',
        {
          callId,
          broadcasterId: broadcast.otherUserId,
        },
        (response: any) => {
          if (response.success) {
            console.log('Join request sent, awaiting renegotiation...');
            resolve(true);
          } else {
            console.error('❌ Failed to join broadcast:', response.error);
            resolve(false);
          }
        }
      );
    });
  }

  // ============================================================================
  // PUBLIC API - END BROADCAST
  // ============================================================================

  /**
   * End a broadcast (broadcaster or receiver)
   */
  async endBroadcast(callId: string): Promise<boolean> {
    const broadcast = this.activeBroadcasts.get(callId);

    if (!broadcast) {
      console.error('❌ Broadcast not found:', callId);
      return false;
    }

    console.log('📴 Ending broadcast:', callId);

    return new Promise((resolve) => {
      this.socket?.emit('end-broadcast', { callId }, (response: any) => {
        if (response.success) {
          // Cleanup will be handled by broadcast-ended event
          console.log('Broadcast end request sent');
          resolve(true);
        } else {
          console.error('❌ Failed to end broadcast:', response.error);
          // Try local cleanup anyway
          this.handleBroadcastEnded({ callId, reason: 'error' });
          resolve(false);
        }
      });
    });
  }

  // ============================================================================
  // PUBLIC API - MEDIA CONTROLS
  // ============================================================================

  /**
   * Toggle audio for a broadcast
   */
  toggleAudio(callId: string): boolean {
    const broadcast = this.activeBroadcasts.get(callId);
    
    if (!broadcast || !broadcast.localStream) {
      return false;
    }

    const audioTracks = broadcast.localStream.getAudioTracks();
    audioTracks.forEach((track) => {
      track.enabled = !track.enabled;
    });

    const isEnabled = audioTracks[0]?.enabled ?? false;
    console.log(isEnabled ? 'Audio enabled' : 'Audio disabled');
    
    return isEnabled;
  }

  /**
   * Toggle video for a broadcast
   */
  toggleVideo(callId: string): boolean {
    const broadcast = this.activeBroadcasts.get(callId);
    
    if (!broadcast || !broadcast.localStream) {
      return false;
    }

    const videoTracks = broadcast.localStream.getVideoTracks();
    videoTracks.forEach((track) => {
      track.enabled = !track.enabled;
    });

    const isEnabled = videoTracks[0]?.enabled ?? false;
    console.log(isEnabled ? 'Video enabled' : 'Video disabled');
    
    return isEnabled;
  }

  /**
   * Switch camera (front/back)
   */
  switchCamera(callId: string) {
    const broadcast = this.activeBroadcasts.get(callId);
    
    if (!broadcast || !broadcast.localStream) {
      return;
    }

    const videoTracks = broadcast.localStream.getVideoTracks();
    videoTracks.forEach((track: any) => {
      if (track._switchCamera) {
        track._switchCamera();
      }
    });
  }

  // ============================================================================
  // PUBLIC API - QUERY
  // ============================================================================

  /**
   * Get active broadcasts from server
   */
  async getActiveBroadcasts(): Promise<any> {
    return new Promise((resolve) => {
      this.socket?.emit('get-active-broadcasts', {}, (response: any) => {
        if (response.success) {
          resolve({
            outgoing: response.outgoing || [],
            incoming: response.incoming || [],
          });
        } else {
          resolve({ outgoing: [], incoming: [] });
        }
      });
    });
  }

  /**
   * Get local broadcast state
   */
  getBroadcastState(callId: string): BroadcastState | undefined {
    return this.activeBroadcasts.get(callId);
  }

  /**
   * Get all active local broadcasts
   */
  getAllBroadcasts(): BroadcastState[] {
    return Array.from(this.activeBroadcasts.values());
  }

  /**
   * Check if connected to signaling server
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  // ============================================================================
  // CALLBACK HOOKS (set by application)
  // ============================================================================

  onIncomingBroadcast?: (data: IncomingBroadcastData) => void;
  onLocalStream?: (callId: string, stream: MediaStream) => void;
  onRemoteStream?: (callId: string, stream: MediaStream) => void;
  onBroadcastEnded?: (callId: string, reason?: string, endedBy?: string) => void;
  onReceiverConnected?: (callId: string, email: string, username: string) => void;
  onModeChanged?: (callId: string, mode: 'broadcasting' | 'interactive') => void;
  onConnectionStateChange?: (state: string) => void;

  // ============================================================================
  // CLEANUP
  // ============================================================================

  /**
   * Disconnect and cleanup all broadcasts
   */
  disconnect() {
    console.log('🧹 Cleaning up broadcast service');

    // End all active broadcasts
    this.activeBroadcasts.forEach((broadcast, callId) => {
      this.endBroadcast(callId);
    });

    // Disconnect socket
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    this.activeBroadcasts.clear();
  }
}

// Export singleton instance
export const broadcastService = new BroadcastService();
export default broadcastService;


