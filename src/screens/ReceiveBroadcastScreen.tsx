/**
 * Receive Broadcast Screen
 * 
 * This screen allows users to:
 * - Automatically receive incoming broadcasts
 * - View the broadcaster's stream
 * - Join the broadcast (upgrade to interactive mode)
 * - Control audio/video when in interactive mode
 * - Leave the broadcast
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
import broadcastService, { IncomingBroadcastData } from '../services/broadcast.service';

interface ReceiveBroadcastScreenProps {
  route?: any;
  navigation?: any;
  broadcastData: IncomingBroadcastData;
  onLeave?: () => void;
}

export const ReceiveBroadcastScreen: React.FC<ReceiveBroadcastScreenProps> = ({
  route,
  navigation,
  broadcastData,
  onLeave,
}) => {
  // Get params from route if using React Navigation
  const params = route?.params || {};
  const finalBroadcastData = broadcastData || params.broadcastData;

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [status, setStatus] = useState('Connecting...');
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isInteractive, setIsInteractive] = useState(false);
  const [canJoin, setCanJoin] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [broadcasterInfo, setBroadcasterInfo] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const callIdRef = useRef<string | null>(null);

  useEffect(() => {
    console.log('=== RECEIVE BROADCAST SCREEN MOUNTED ===');
    console.log('Broadcast Data:', finalBroadcastData);

    if (!finalBroadcastData) {
      setError('Invalid broadcast data');
      return;
    }

    setCallId(finalBroadcastData.callId);
    callIdRef.current = finalBroadcastData.callId;
    setBroadcasterInfo(finalBroadcastData.broadcasterUsername || finalBroadcastData.broadcasterEmail);

    setupBroadcastHandlers();

    return () => cleanup();
  }, []);

  // Monitor for remote stream
  useEffect(() => {
    if (callIdRef.current) {
      // Check if we already have the broadcast state
      const broadcast = broadcastService.getBroadcastState(callIdRef.current);
      if (broadcast && broadcast.remoteStream) {
        setRemoteStream(broadcast.remoteStream);
        setStatus('Connected');
      }
    }
  }, [callId]);

  // ============================================================================
  // SETUP
  // ============================================================================

  const setupBroadcastHandlers = () => {
    // Handle local stream (when joining)
    broadcastService.onLocalStream = (cId: string, stream: MediaStream) => {
      console.log('Got local stream');
      setLocalStream(stream);
    };

    // Handle remote stream
    broadcastService.onRemoteStream = (cId: string, stream: MediaStream) => {
      console.log('📺 Got remote stream from broadcaster');
      setRemoteStream(stream);
      setStatus('Receiving broadcast');
    };

    // Handle mode changed (to interactive)
    broadcastService.onModeChanged = (cId: string, mode: 'broadcasting' | 'interactive') => {
      console.log('Mode changed to:', mode);
      if (mode === 'interactive') {
        setIsInteractive(true);
        setIsJoining(false);
        setStatus('Interactive mode - two-way communication');
        Alert.alert('Joined!', 'You are now in interactive mode');
      }
    };

    // Handle broadcast ended
    broadcastService.onBroadcastEnded = (cId: string, reason?: string, endedBy?: string) => {
      console.log('📴 Broadcast ended:', reason);
      Alert.alert(
        'Broadcast Ended',
        endedBy ? `Ended by ${endedBy}` : 'Broadcast has ended',
        [{ text: 'OK', onPress: handleLeave }]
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

  const joinBroadcast = async () => {
    if (!callIdRef.current) return;

    try {
      setIsJoining(true);
      setStatus('Requesting to join...');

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
          setIsJoining(false);
          return;
        }
      }

      const success = await broadcastService.joinBroadcast(callIdRef.current);

      if (success) {
        setCanJoin(false);
        setStatus('Joining broadcast...');
        // The actual mode change will be handled by the onModeChanged callback
      } else {
        setIsJoining(false);
        setStatus('Failed to join');
        Alert.alert('Error', 'Failed to join broadcast');
      }
    } catch (err: any) {
      console.error('❌ Join error:', err);
      setIsJoining(false);
      setError(err.message || 'Failed to join broadcast');
    }
  };

  const toggleAudio = () => {
    if (callIdRef.current && isInteractive) {
      const enabled = broadcastService.toggleAudio(callIdRef.current);
      setIsAudioEnabled(enabled);
    }
  };

  const toggleVideo = () => {
    if (callIdRef.current && isInteractive) {
      const enabled = broadcastService.toggleVideo(callIdRef.current);
      setIsVideoEnabled(enabled);
    }
  };

  const switchCamera = () => {
    if (callIdRef.current && isInteractive) {
      broadcastService.switchCamera(callIdRef.current);
    }
  };

  const leaveBroadcast = async () => {
    Alert.alert(
      'Leave Broadcast',
      'Are you sure you want to leave this broadcast?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            if (callIdRef.current) {
              await broadcastService.endBroadcast(callIdRef.current);
            }
            handleLeave();
          },
        },
      ]
    );
  };

  const handleLeave = () => {
    cleanup();
    if (onLeave) {
      onLeave();
    } else if (navigation) {
      navigation.goBack();
    }
  };

  const cleanup = () => {
    console.log('🧹 Cleaning up receive broadcast screen');
    
    if (callIdRef.current) {
      broadcastService.endBroadcast(callIdRef.current);
    }

    setLocalStream(null);
    setRemoteStream(null);
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>❌ Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.errorButton} onPress={handleLeave}>
          <Text style={styles.errorButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Remote Video (Broadcaster's Stream) */}
      {remoteStream ? (
        <View style={styles.remoteVideoContainer}>
          <RTCView
            streamURL={remoteStream.toURL()}
            style={styles.remoteVideo}
            objectFit="cover"
            mirror={false}
            zOrder={0}
          />
          <View style={styles.remoteOverlay}>
            <Text style={styles.remoteLabel}>{broadcasterInfo}</Text>
            <View style={styles.liveBadge}>
              <View style={styles.liveIndicator} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.waitingView}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.status}>{status}</Text>
          <Text style={styles.hint}>Connecting to broadcaster...</Text>
        </View>
      )}

      {/* Local Video (Your Stream - only in interactive mode) */}
      {localStream && isInteractive && (
        <View style={styles.localVideoContainer}>
          <RTCView
            streamURL={localStream.toURL()}
            style={styles.localVideo}
            objectFit="cover"
            mirror={true}
            zOrder={1}
          />
          <View style={styles.localOverlay}>
            <Text style={styles.localLabel}>You</Text>
          </View>
        </View>
      )}

      {/* Status Bar */}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {isInteractive ? '🎙️ Interactive Mode' : '📺 Watching Broadcast'}
        </Text>
        <Text style={styles.statusSubtext}>{status}</Text>
      </View>

      {/* Join Button (only in broadcast-only mode) */}
      {!isInteractive && canJoin && remoteStream && (
        <View style={styles.joinContainer}>
          <TouchableOpacity
            style={[styles.joinBtn, isJoining && styles.joinBtnDisabled]}
            onPress={joinBroadcast}
            disabled={isJoining}
          >
            {isJoining ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.joinBtnText}>🎤 Join Broadcast</Text>
                <Text style={styles.joinBtnSubtext}>
                  Start two-way communication
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        {isInteractive && (
          <>
            <TouchableOpacity
              style={[styles.btn, !isAudioEnabled && styles.btnDisabled]}
              onPress={toggleAudio}
            >
              <Text style={styles.btnText}>
                {isAudioEnabled ? '🎤' : '🔇'}
              </Text>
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
          </>
        )}

        <TouchableOpacity
          style={[styles.btn, styles.leaveBtn]}
          onPress={leaveBroadcast}
        >
          <Text style={styles.btnText}>👋</Text>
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
  remoteVideoContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  remoteVideo: {
    flex: 1,
  },
  remoteOverlay: {
    position: 'absolute',
    top: 80,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  remoteLabel: {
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
  localOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 4,
  },
  localLabel: {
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
  hint: {
    color: '#4CAF50',
    fontSize: 14,
    marginTop: 10,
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
  joinContainer: {
    position: 'absolute',
    bottom: 140,
    left: 20,
    right: 20,
  },
  joinBtn: {
    backgroundColor: 'rgba(76, 175, 80, 0.95)',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
  },
  joinBtnDisabled: {
    backgroundColor: 'rgba(76, 175, 80, 0.5)',
  },
  joinBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  joinBtnSubtext: {
    color: '#fff',
    fontSize: 12,
    marginTop: 4,
    opacity: 0.9,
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
  leaveBtn: {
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

export default ReceiveBroadcastScreen;


