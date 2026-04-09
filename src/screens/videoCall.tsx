// src/VideoCall.tsx - ENHANCED VERSION
// Features: High-quality audio/video, adaptive bitrate, background support, auto-play
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
  PermissionsAndroid,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  NativeEventSubscription,
} from 'react-native';
import {
  RTCPeerConnection,
  RTCView,
  mediaDevices,
  RTCIceCandidate,
  RTCSessionDescription,
  MediaStream,
} from 'react-native-webrtc';
import io, { Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import webRTCConfigService from '../services/webrtc-config.service';
import backgroundService from '../services/background.service';
import { API_CONFIG } from '../config/api.config';

const SERVER_URL = API_CONFIG.BASE_URL;

interface VideoCallProps {
  roomId: string;
  userId: string;
  onLeave?: () => void;
}

export const VideoCall: React.FC<VideoCallProps> = ({
  roomId,
  userId,
  onLeave,
}) => {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [status, setStatus] = useState('Initializing...');
  const [error, setError] = useState<string | null>(null);
  const [callType, setCallType] = useState<'audio' | 'video'>('video');
  const [isInBackground, setIsInBackground] = useState(false);
  const [qualityStats, setQualityStats] = useState<any>(null);
  
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const remoteUserRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const roomIdRef = useRef(roomId);
  const userIdRef = useRef(userId);
  const statsIntervalRef = useRef<number | null>(null);
  const appStateRef = useRef<AppStateStatus>('active');
  const appStateSubscriptionRef = useRef<NativeEventSubscription | null>(null);

  useEffect(() => {
    console.log('=== ENHANCED VIDEOCALL MOUNTED ===');
    console.log('userId:', userId, 'roomId:', roomId);
    
    if (!userId || !roomId) {
      setError('Invalid user or room ID');
      return;
    }
    
    roomIdRef.current = roomId;
    userIdRef.current = userId;
    
    // Initialize background service
    backgroundService.initialize();
    
    // Set up app state monitoring
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      console.log('App state changed:', nextAppState);
      appStateRef.current = nextAppState;
      setIsInBackground(nextAppState !== 'active');
      
      if (nextAppState === 'background') {
        // App went to background, maintain connection
        console.log('Call continuing in background');
      } else if (nextAppState === 'active') {
        // App became active, check for background actions
        checkBackgroundActions();
      }
    };
    
    appStateSubscriptionRef.current = AppState.addEventListener('change', handleAppStateChange);
    
    requestPermissions();
    
    return () => {
      // Note: In newer React Native versions, use AppState.removeEventListener
      // For now, we'll just call cleanup
      cleanup();
    };
  }, []);

  // Debug: Monitor remote stream changes
  useEffect(() => {
    if (remoteStream) {
      console.log('📺 Remote stream state updated:', {
        id: remoteStream.id,
        videoTracks: remoteStream.getVideoTracks().length,
        audioTracks: remoteStream.getAudioTracks().length,
        url: remoteStream.toURL(),
      });
    } else {
      console.log('📺 Remote stream state: NULL');
    }
  }, [remoteStream]);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        
        const cameraOk = granted['android.permission.CAMERA'] === PermissionsAndroid.RESULTS.GRANTED;
        const micOk = granted['android.permission.RECORD_AUDIO'] === PermissionsAndroid.RESULTS.GRANTED;
        
        if (cameraOk && micOk) {
          await initCall();
        } else {
          setError('Permissions denied');
        }
      } catch (err) {
        console.error('Permission error:', err);
      }
    } else {
      await initCall();
    }
  };

  const checkBackgroundActions = async () => {
    try {
      // Check if there are any background actions to process
      const answeredCall = await backgroundService.getAnsweredCall();
      if (answeredCall) {
        console.log('Processing answered call from background');
        // Handle the answered call
      }
    } catch (error) {
      console.error('❌ Error checking background actions:', error);
    }
  };

  const initCall = async () => {
    try {
      console.log('Getting media with enhanced settings...');
      setStatus('Accessing camera...');
      
      // Get optimized media constraints based on call type
      const constraints = webRTCConfigService.getMediaConstraints(callType);
      console.log('Using media constraints:', constraints);
      
      const stream = await mediaDevices.getUserMedia(constraints);
      
      console.log('Got enhanced media stream');
      localStreamRef.current = stream;
      setLocalStream(stream);
      setStatus('Connecting...');
      
      connectSocket();
    } catch (err: any) {
      console.error('❌ Media error:', err);
      setError(`Camera error: ${err.message}`);
    }
  };

  const connectSocket = async () => {
    console.log(`🔌 Connecting to ${SERVER_URL}/signaling`);
    
    // Get JWT token for authentication
    const token = await AsyncStorage.getItem('accessToken');
    
    if (!token) {
      console.error('❌ No authentication token found');
      setError('Authentication required. Please log in again.');
      return;
    }
    
    socketRef.current = io(`${SERVER_URL}/signaling`, {
      transports: ['websocket'],
      reconnection: true,
      timeout: 10000,
      auth: {
        token: token,
      },
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      console.log('Connected to server');
      setStatus('Joining room...');
      
      const joinData = {
        roomId: roomIdRef.current,
        userId: userIdRef.current,
      };
      
      console.log('Joining with:', joinData);
      
      socket.emit('join-room', joinData, (response: any) => {
        console.log('Join response:', response);
        
        if (response?.success) {
          if (response.users?.length > 0) {
            setStatus(`${response.roomSize} users in room`);
          } else {
            setStatus('Waiting for peer...');
          }
        }
      });
    });

    socket.on('user-joined', ({ userId: newUser }: any) => {
      console.log(`User joined: ${newUser}`);
      remoteUserRef.current = newUser;
      setStatus('Starting call...');
      
      setTimeout(() => createOffer(newUser), 1000);
    });

    socket.on('offer', async ({ sdp, sender }: any) => {
      console.log(`Got offer from: ${sender}`);
      remoteUserRef.current = sender;
      setStatus('Answering...');
      await handleOffer(sdp, sender);
    });

    socket.on('answer', async ({ sdp }: any) => {
      console.log('Got answer');
      await handleAnswer(sdp);
    });

    socket.on('ice-candidate', async ({ candidate }: any) => {
      await handleIceCandidate(candidate);
    });

    socket.on('user-left', () => {
      console.log('👋 Peer left');
      setRemoteStream(null);
      setStatus('Call ended');
      
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      
      // Navigate back to home screen
      onLeave?.();
    });

    socket.on('connect_error', (err: any) => {
      console.error('Connection error:', err);
      setError('Cannot connect to server');
    });

    socket.on('auth_error', (data: any) => {
      console.error('Authentication error:', data);
      setError('Authentication failed. Please log in again.');
    });
  };

  const createPC = (remoteUser: string) => {
    console.log('🔗 Creating enhanced PeerConnection');
    
    // Get optimized RTC configuration
    const configuration = webRTCConfigService.getRTCConfiguration() as any;
    const pc = new RTCPeerConnection(configuration);
    const pcAny = pc as any; // Cast for event handlers

    const currentStream = localStreamRef.current;
    
    if (currentStream) {
      console.log('➕ Adding local tracks to peer connection');
      const tracks = currentStream.getTracks();
      console.log(`  Found ${tracks.length} tracks:`, tracks.map(t => `${t.kind}(${t.id})`));
      
      tracks.forEach(async (track) => {
        console.log(`  ➕ Adding ${track.kind} track:`, {
          id: track.id,
          enabled: track.enabled,
          readyState: track.readyState,
          muted: track.muted,
        });
        
        const sender = pc.addTrack(track, currentStream);
        console.log(`  Track sender created for ${track.kind}`);
        
        // Configure sender parameters for optimal quality
        try {
          await webRTCConfigService.configureSenderParameters(sender, track.kind as 'audio' | 'video');
          console.log(`${track.kind} sender parameters configured`);
        } catch (err: any) {
          console.log(`${track.kind} sender configuration warning:`, err);
        }
      });
      
      console.log(`Successfully added ${tracks.length} tracks to peer connection`);
    } else {
      console.error('❌ No local stream available when creating peer connection!');
    }

    // Use addEventListener for React Native WebRTC compatibility
    pcAny.addEventListener('track', (event: any) => {
      console.log('Remote track received:', {
        kind: event.track.kind,
        id: event.track.id,
        enabled: event.track.enabled,
        readyState: event.track.readyState,
      });
      
      if (event.streams && event.streams[0]) {
        const stream = event.streams[0];
        console.log('Setting remote stream from event.streams:', {
          id: stream.id,
          videoTracks: stream.getVideoTracks().length,
          audioTracks: stream.getAudioTracks().length,
        });
        setRemoteStream(stream);
        setStatus('Connected! 🎉');
      } else {
        console.warn('⚠️ No streams in track event, creating manual stream');
        
        // React Native WebRTC sometimes doesn't provide streams in the event
        // Create a MediaStream manually and add the track
        setRemoteStream((prevStream) => {
          let stream = prevStream;
          
          if (!stream) {
            // Create new stream if none exists
            stream = new MediaStream();
            console.log('📺 Created new MediaStream');
          }
          
          // Add the track to the stream
          stream.addTrack(event.track);
          console.log(`Added ${event.track.kind} track to remote stream`);
          console.log('📺 Remote stream now has:', {
            videoTracks: stream.getVideoTracks().length,
            audioTracks: stream.getAudioTracks().length,
          });
          
          setStatus('Connected! 🎉');
          return new MediaStream(stream.getTracks()); // Return new instance to trigger re-render
        });
      }
    });

    pcAny.addEventListener('icecandidate', (event: any) => {
      if (event.candidate) {
        console.log('🧊 New ICE candidate:', event.candidate.type);
        socketRef.current?.emit('ice-candidate', {
          target: remoteUser,
          candidate: event.candidate,
          sender: userIdRef.current,
        });
      } else {
        console.log('🧊 ICE gathering complete');
      }
    });

    pcAny.addEventListener('connectionstatechange', () => {
      console.log(`Connection: ${pc.connectionState}`);
      
      if (pc.connectionState === 'connected') {
        setStatus('Connected!');
      } else if (pc.connectionState === 'failed') {
        setStatus('Connection failed');
        setError('Connection failed');
      } else if (pc.connectionState === 'disconnected') {
        setStatus('Disconnected');
      }
    });

    pcAny.addEventListener('iceconnectionstatechange', () => {
      console.log(`🧊 ICE: ${pc.iceConnectionState}`);
    });

    pcAny.addEventListener('icegatheringstatechange', () => {
      console.log(`🧊 ICE gathering: ${pc.iceGatheringState}`);
    });

    pcAny.addEventListener('signalingstatechange', () => {
      console.log(`Signaling: ${pc.signalingState}`);
    });

    // Enhanced stats monitoring with quality adjustment
    statsIntervalRef.current = setInterval(async () => {
      if (pc.connectionState === 'connected') {
        try {
          await webRTCConfigService.monitorWebRTCStats(pc);
          
          // Get detailed stats for UI display
          const stats = await pc.getStats();
          let videoStats = null;
          let audioStats = null;
          
          stats.forEach((report: any) => {
            if (report.type === 'inbound-rtp' && report.kind === 'video') {
              videoStats = {
                fps: report.framesPerSecond || 0,
                bitrate: Math.round((report.bytesReceived * 8) / 1000),
                packetLoss: report.packetsLost / (report.packetsReceived + report.packetsLost) * 100,
                resolution: `${report.frameWidth}x${report.frameHeight}`,
              };
            }
            if (report.type === 'inbound-rtp' && report.kind === 'audio') {
              audioStats = {
                bitrate: Math.round((report.bytesReceived * 8) / 1000),
                packetLoss: report.packetsLost / (report.packetsReceived + report.packetsLost) * 100,
              };
            }
          });
          
          setQualityStats({ video: videoStats, audio: audioStats });
        } catch (error) {
          console.error('❌ Error monitoring stats:', error);
        }
      }
    }, 5000);

    pcRef.current = pc;
    return pc;
  };

  const createOffer = async (remoteUser: string) => {
    try {
      console.log('Creating enhanced offer...');
      
      const pc = createPC(remoteUser);
      
      // Get optimized offer options based on call type
      const offerOptions = webRTCConfigService.getOfferOptions(callType);
      console.log('Using offer options:', offerOptions);
      
      const offer = await pc.createOffer(offerOptions);
      
      await pc.setLocalDescription(offer);
      console.log('Local description set (offer)');
      
      socketRef.current?.emit('offer', {
        target: remoteUser,
        sdp: offer,
        sender: userIdRef.current,
      });
      
      console.log('📤 Enhanced offer sent');
    } catch (err) {
      console.error('❌ Offer error:', err);
    }
  };

  const handleOffer = async (sdp: any, sender: string) => {
    try {
      console.log('Handling enhanced offer from:', sender);
      
      const pc = createPC(sender);
      
      console.log('📥 Setting remote description (offer)');
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      console.log('Remote description set (offer)');
      
      console.log('Creating enhanced answer');
      const answer = await pc.createAnswer();
      
      console.log('Setting local description (answer)');
      await pc.setLocalDescription(answer);
      console.log('Local description set (answer)');
      
      socketRef.current?.emit('answer', {
        target: sender,
        sdp: answer,
        sender: userIdRef.current,
      });
      
      console.log('📤 Enhanced answer sent');
    } catch (err) {
      console.error('❌ Answer error:', err);
    }
  };

  const handleAnswer = async (sdp: any) => {
    try {
      console.log('Handling answer');
      if (!pcRef.current) {
        console.error('❌ No peer connection found');
        return;
      }
      
      console.log('📥 Setting remote description (answer)');
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
      console.log('Remote description set (answer)');
    } catch (err) {
      console.error('❌ Process answer error:', err);
    }
  };

  const handleIceCandidate = async (candidate: any) => {
    try {
      if (!candidate) {
        console.log('Empty ICE candidate received');
        return;
      }
      
      if (!pcRef.current) {
        console.warn('⚠️ No peer connection yet, ignoring ICE candidate');
        return;
      }
      
      await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      console.log('ICE candidate added');
    } catch (err) {
      console.error('❌ ICE error:', err);
    }
  };

  const toggleMute = () => {
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
      console.log(isMuted ? 'Unmuted' : 'Muted');
    }
  };

  const toggleVideo = () => {
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoOff(!isVideoOff);
      console.log(isVideoOff ? 'Video on' : 'Video off');
    }
  };

  const switchCamera = () => {
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getVideoTracks().forEach((track: any) => {
        track._switchCamera();
      });
    }
  };

  const endCall = () => {
    cleanup();
    onLeave?.();
  };

  const cleanup = () => {
    console.log('🧹 Enhanced cleanup');
    
    if (appStateSubscriptionRef.current) {
      appStateSubscriptionRef.current.remove();
      appStateSubscriptionRef.current = null;
    }
    
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getTracks().forEach(track => {
        console.log('🛑 Stopping track:', track.kind);
        track.stop();
      });
      localStreamRef.current = null;
    }
    
    if (pcRef.current) {
      // Clear stats interval
      if (statsIntervalRef.current) {
        clearInterval(statsIntervalRef.current);
        statsIntervalRef.current = null;
      }
      pcRef.current.close();
      pcRef.current = null;
    }
    
    if (socketRef.current) {
      socketRef.current.emit('leave-room', {
        roomId: roomIdRef.current,
        userId: userIdRef.current,
      });
      socketRef.current.disconnect();
    }
    
    // Cleanup background service
    backgroundService.cleanup();
    
    setLocalStream(null);
    setRemoteStream(null);
    setQualityStats(null);
  };

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>❌ Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.errorButton} onPress={endCall}>
          <Text style={styles.errorButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  console.log('🎬 Render - remoteStream:', remoteStream ? 'EXISTS' : 'NULL', 'localStream:', localStream ? 'EXISTS' : 'NULL');

  return (
    <View style={styles.container}>
      {/* Remote Video */}
      {remoteStream ? (
        <>
          {console.log('🎬 Rendering RTCView with URL:', remoteStream.toURL())}
          <RTCView
            streamURL={remoteStream.toURL()}
            style={styles.remoteVideo}
            objectFit="cover"
            mirror={false}
            zOrder={0}
          />
        </>
      ) : (
        <>
          {console.log('🎬 Rendering waiting view')}
          <View style={styles.waitingView}>
            <ActivityIndicator size="large" color="#007bff" />
            <Text style={styles.status}>{status}</Text>
            <Text style={styles.info}>Room: {roomId}</Text>
            <Text style={styles.info}>User: {userId}</Text>
            <Text style={styles.hint}>
              {localStream ? '✅ Camera ready' : '⏳ Getting camera...'}
            </Text>
          </View>
        </>
      )}

      {/* Local Video */}
      {localStream && (
        <View style={styles.localVideoContainer}>
          <RTCView
            streamURL={localStream.toURL()}
            style={styles.localVideo}
            objectFit="cover"
            mirror={true}
            zOrder={1}
          />
        </View>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity 
          style={[styles.btn, isMuted && styles.btnActive]}
          onPress={toggleMute}
        >
          <Text style={styles.btnText}>{isMuted ? '🔇' : '🎤'}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.btn, styles.endBtn]}
          onPress={endCall}
        >
          <Text style={styles.btnText}>📞</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.btn, isVideoOff && styles.btnActive]}
          onPress={toggleVideo}
        >
          <Text style={styles.btnText}>{isVideoOff ? '📷' : '📹'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.btn} onPress={switchCamera}>
          <Text style={styles.btnText}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Status indicator */}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>{status}</Text>
        {isInBackground && (
          <Text style={styles.backgroundIndicator}>📱 Background</Text>
        )}
      </View>

      {/* Quality Stats */}
      {qualityStats && (
        <View style={styles.qualityStats}>
          {qualityStats.video && (
            <Text style={styles.qualityText}>
              📹 {qualityStats.video.fps}fps | {qualityStats.video.bitrate}kbps | {qualityStats.video.resolution}
            </Text>
          )}
          {qualityStats.audio && (
            <Text style={styles.qualityText}>
              🎤 {qualityStats.audio.bitrate}kbps | Loss: {qualityStats.audio.packetLoss.toFixed(1)}%
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  remoteVideo: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  waitingView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#1a1a1a',
  },
  status: {
    color: '#fff',
    fontSize: 18,
    marginTop: 20,
    textAlign: 'center',
  },
  info: {
    color: '#888',
    fontSize: 14,
    marginTop: 10,
  },
  hint: {
    color: '#4a9eff',
    fontSize: 12,
    marginTop: 20,
  },
  localVideoContainer: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  localVideo: {
    flex: 1,
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
    paddingHorizontal: 20,
  },
  btn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(51, 51, 51, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  btnActive: {
    backgroundColor: 'rgba(211, 47, 47, 0.9)',
  },
  endBtn: {
    backgroundColor: 'rgba(211, 47, 47, 0.9)',
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  btnText: {
    fontSize: 24,
  },
  statusBar: {
    position: 'absolute',
    top: 10,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 10,
    borderRadius: 8,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
  },
  backgroundIndicator: {
    color: '#ff9800',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
  },
  qualityStats: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 8,
    borderRadius: 6,
  },
  qualityText: {
    color: '#4CAF50',
    fontSize: 10,
    textAlign: 'center',
    marginVertical: 2,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 20,
  },
  errorText: {
    fontSize: 32,
    color: '#d32f2f',
    marginBottom: 20,
  },
  errorMessage: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 40,
  },
  errorButton: {
    backgroundColor: '#007bff',
    padding: 15,
    borderRadius: 8,
    minWidth: 150,
  },
  errorButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});
