/**
 * Broadcast Screen
 * 
 * This screen allows users to:
 * - Start a broadcast to another user
 * - View their own broadcast stream
 * - See when receivers connect
 * - Switch between broadcast-only and interactive mode
 * - Control audio/video settings
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import { RTCView, MediaStream } from 'react-native-webrtc';
import AsyncStorage from '@react-native-async-storage/async-storage';
import broadcastService from '../services/broadcast.service';
import { API_CONFIG } from '../config/api.config';

interface BroadcastScreenProps {
  route?: any;
  navigation?: any;
  targetUserId: string;
  targetUsername?: string;
  onEnd?: () => void;
}

export const BroadcastScreen: React.FC<BroadcastScreenProps> = ({
  route,
  navigation,
  targetUserId,
  targetUsername,
  onEnd,
}) => {
  // Get params from route if using React Navigation
  const params = route?.params || {};
  const finalTargetUserId = targetUserId || params.targetUserId;
  const finalTargetUsername = targetUsername || params.targetUsername || 'User';

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [status, setStatus] = useState('Initializing...');
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isInteractive, setIsInteractive] = useState(false);
  const [receiverInfo, setReceiverInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const callIdRef = useRef<string | null>(null);

  useEffect(() => {
    console.log('=== BROADCAST SCREEN MOUNTED ===');
    console.log('Target User:', finalTargetUserId);
    
    if (!finalTargetUserId) {
      setError('Invalid target user');
      return;
    }

    initializeBroadcast();

    return () => cleanup();
  }, []);

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  const initializeBroadcast = async () => {
    try {
      // Request permissions on Android
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);

        const cameraOk = granted['android.permission.CAMERA'] === PermissionsAndroid.RESULTS.GRANTED;
        const micOk = granted['android.permission.RECORD_AUDIO'] === PermissionsAndroid.RESULTS.GRANTED;

        if (!cameraOk || !micOk) {
          setError('Camera/Microphone permissions denied');
          return;
        }
      }

      setStatus('Connecting to server...');

      // Get auth token from AsyncStorage
      const authToken = await AsyncStorage.getItem('accessToken');
      
      console.log('Auth token exists:', !!authToken);
      console.log('Auth token length:', authToken?.length);
      console.log('Server URL:', API_CONFIG.BASE_URL);
      
      if (!authToken) {
        throw new Error('Not authenticated. Please login first.');
      }

      // Connect to broadcast server
      console.log('🔌 Attempting to connect to broadcast server...');
      try {
        await broadcastService.connect(API_CONFIG.BASE_URL, authToken);
        console.log('Successfully connected to broadcast server');
      } catch (connectError: any) {
        console.error('❌ Connection failed:', connectError);
        throw new Error(`Connection failed: ${connectError.message || 'Unknown error'}`);
      }

      // Set up event handlers
      setupBroadcastHandlers();

      setStatus('Starting broadcast...');

      // Start broadcast
      const newCallId = await broadcastService.startBroadcast({
        targetUserId: finalTargetUserId,
        callType: 'BROADCAST',
        audio: true,
        video: true,
      });

      if (newCallId) {
        setCallId(newCallId);
        callIdRef.current = newCallId;
        setIsBroadcasting(true);
        setStatus(`Broadcasting to ${finalTargetUsername}`);
      } else {
        throw new Error('Failed to start broadcast');
      }
    } catch (err: any) {
      console.error('❌ Initialization error:', err);
      setError(err.message || 'Failed to initialize broadcast');
    }
  };

  const setupBroadcastHandlers = () => {
    // Handle local stream
    broadcastService.onLocalStream = (cId: string, stream: MediaStream) => {
      console.log('Got local stream');
      setLocalStream(stream);
    };

    // Handle remote stream (when receiver joins)
    broadcastService.onRemoteStream = (cId: string, stream: MediaStream) => {
      console.log('📺 Got remote stream from receiver');
      setRemoteStream(stream);
    };

    // Handle receiver connected
    broadcastService.onReceiverConnected = (cId: string, email: string, username: string) => {
      console.log('Receiver connected:', username);
      setReceiverInfo(username);
      setStatus(`Broadcasting to ${username}`);
      Alert.alert('Receiver Connected', `${username} is now watching your broadcast`);
    };

    // Handle mode changed (to interactive)
    broadcastService.onModeChanged = (cId: string, mode: 'broadcasting' | 'interactive') => {
      console.log('Mode changed to:', mode);
      if (mode === 'interactive') {
        setIsInteractive(true);
        setStatus('Interactive mode - two-way communication');
        Alert.alert('Interactive Mode', 'Receiver has joined the conversation');
      }
    };

    // Handle broadcast ended
    broadcastService.onBroadcastEnded = (cId: string, reason?: string, endedBy?: string) => {
      console.log('📴 Broadcast ended:', reason);
      Alert.alert(
        'Broadcast Ended',
        endedBy ? `Ended by ${endedBy}` : 'Broadcast has ended',
        [{ text: 'OK', onPress: handleEnd }]
      );
    };

    // Handle connection state
    broadcastService.onConnectionStateChange = (state: string) => {
      console.log('Connection state:', state);
      if (state === 'connected') {
        setStatus('Connected');
      } else if (state === 'failed') {
        setError('Connection failed');
      }
    };
  };

  // ============================================================================
  // CONTROLS
  // ============================================================================

  const toggleAudio = () => {
    if (callIdRef.current) {
      const enabled = broadcastService.toggleAudio(callIdRef.current);
      setIsAudioEnabled(enabled);
    }
  };

  const toggleVideo = () => {
    if (callIdRef.current) {
      const enabled = broadcastService.toggleVideo(callIdRef.current);
      setIsVideoEnabled(enabled);
    }
  };

  const switchCamera = () => {
    if (callIdRef.current) {
      broadcastService.switchCamera(callIdRef.current);
    }
  };

  const endBroadcast = async () => {
    Alert.alert(
      'End Broadcast',
      'Are you sure you want to end this broadcast?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End',
          style: 'destructive',
          onPress: async () => {
            if (callIdRef.current) {
              await broadcastService.endBroadcast(callIdRef.current);
            }
            handleEnd();
          },
        },
      ]
    );
  };

  const handleEnd = () => {
    cleanup();
    if (onEnd) {
      onEnd();
    } else if (navigation) {
      navigation.goBack();
    }
  };

  const cleanup = () => {
    console.log('🧹 Cleaning up broadcast screen');
    
    if (callIdRef.current) {
      broadcastService.endBroadcast(callIdRef.current);
    }

    setLocalStream(null);
    setRemoteStream(null);
    setIsBroadcasting(false);
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>❌ Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.errorButton} onPress={handleEnd}>
          <Text style={styles.errorButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Local Video (Your Broadcast) */}
      {localStream ? (
        <View style={styles.localVideoContainer}>
          <RTCView
            streamURL={localStream.toURL()}
            style={styles.localVideo}
            objectFit="cover"
            mirror={true}
            zOrder={0}
          />
          <View style={styles.localOverlay}>
            <Text style={styles.localLabel}>You (Broadcasting)</Text>
            {isBroadcasting && (
              <View style={styles.liveBadge}>
                <View style={styles.liveIndicator} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.waitingView}>
          <ActivityIndicator size="large" color="#ff4444" />
          <Text style={styles.status}>{status}</Text>
        </View>
      )}

      {/* Remote Video (Receiver - shown in interactive mode) */}
      {remoteStream && isInteractive && (
        <View style={styles.remoteVideoContainer}>
          <RTCView
            streamURL={remoteStream.toURL()}
            style={styles.remoteVideo}
            objectFit="cover"
            mirror={false}
            zOrder={1}
          />
          <View style={styles.remoteOverlay}>
            <Text style={styles.remoteLabel}>
              {receiverInfo || 'Receiver'}
            </Text>
          </View>
        </View>
      )}

      {/* Status Bar */}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {isInteractive ? '🎙️ Interactive Mode' : '📡 Broadcasting'}
        </Text>
        <Text style={styles.statusSubtext}>{status}</Text>
      </View>

      {/* Viewer Info */}
      {receiverInfo && !isInteractive && (
        <View style={styles.viewerInfo}>
          <Text style={styles.viewerText}>👁️ {receiverInfo} is watching</Text>
        </View>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.btn, !isAudioEnabled && styles.btnDisabled]}
          onPress={toggleAudio}
        >
          <Text style={styles.btnText}>
            {isAudioEnabled ? '🎤' : '🔇'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.endBtn]}
          onPress={endBroadcast}
        >
          <Text style={styles.btnText}>📴</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, !isVideoEnabled && styles.btnDisabled]}
          onPress={toggleVideo}
        >
          <Text style={styles.btnText}>
            {isVideoEnabled ? '📹' : '📷'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.btn} onPress={switchCamera}>
          <Text style={styles.btnText}>🔄</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  localVideoContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  localVideo: {
    flex: 1,
  },
  localOverlay: {
    position: 'absolute',
    top: 80,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  localLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 8,
    borderRadius: 6,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 0, 0, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  liveIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  liveText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  remoteVideoContainer: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#4CAF50',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  remoteVideo: {
    flex: 1,
  },
  remoteOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 4,
  },
  remoteLabel: {
    color: '#fff',
    fontSize: 10,
    textAlign: 'center',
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
  statusBar: {
    position: 'absolute',
    top: 10,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 12,
    borderRadius: 8,
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  statusSubtext: {
    color: '#aaa',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  viewerInfo: {
    position: 'absolute',
    top: 150,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(76, 175, 80, 0.9)',
    padding: 10,
    borderRadius: 8,
  },
  viewerText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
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
    backgroundColor: 'rgba(51, 51, 51, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  btnDisabled: {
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

export default BroadcastScreen;


