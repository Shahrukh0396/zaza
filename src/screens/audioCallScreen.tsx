// src/screens/audioCallScreen.tsx - Audio Call with Push-to-Talk and Live Visualization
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
  Animated,
  Dimensions,
  PanResponder,
} from 'react-native';
import {
  RTCPeerConnection,
  mediaDevices,
  RTCIceCandidate,
  RTCSessionDescription,
  MediaStream,
} from 'react-native-webrtc';
import io, { Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import webRTCConfigService from '../services/webrtc-config.service';
import { API_CONFIG } from '../config/api.config';
import friendsService, { Friend } from '../services/friends.service';

const SERVER_URL = API_CONFIG.BASE_URL;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const LOCK_HOLD_TIME = 5000; // 5 seconds to lock
const WAVEFORM_BARS = 50; // Number of bars in the waveform

interface AudioCallScreenProps {
  roomId: string;
  userId: string;
  onLeave?: () => void;
}

export const AudioCallScreen: React.FC<AudioCallScreenProps> = ({
  roomId,
  userId,
  onLeave,
}) => {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState('Initializing...');
  const [error, setError] = useState<string | null>(null);
  const [isPressing, setIsPressing] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [holdTime, setHoldTime] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(new Array(WAVEFORM_BARS).fill(0));
  const [participants, setParticipants] = useState<Array<{ userId: string; name: string; isTalking: boolean }>>([]);
  const [remoteTalkingUsers, setRemoteTalkingUsers] = useState<Set<string>>(new Set());
  
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const remoteUserRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const roomIdRef = useRef(roomId);
  const userIdRef = useRef(userId);
  const audioContextRef = useRef<any>(null);
  const analyserRef = useRef<any>(null);
  const animationFrameRef = useRef<number | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const pressAnim = useRef(new Animated.Value(0)).current;
  const lockProgressAnim = useRef(new Animated.Value(0)).current;
  const waveformAnims = useRef(
    new Array(WAVEFORM_BARS).fill(0).map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    console.log('=== AUDIO CALL SCREEN MOUNTED ===');
    console.log('userId:', userId, 'roomId:', roomId);
    
    if (!userId || !roomId) {
      setError('Invalid user or room ID');
      return;
    }
    
    roomIdRef.current = roomId;
    userIdRef.current = userId;
    
    requestPermissions();
    
    return () => {
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (isPressing && !isLocked) {
      // Start hold timer
      const startTime = Date.now();
      holdTimerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        setHoldTime(elapsed);
        
        if (elapsed >= LOCK_HOLD_TIME) {
          lockButton();
        } else {
          // Update lock progress animation
          Animated.timing(lockProgressAnim, {
            toValue: elapsed / LOCK_HOLD_TIME,
            duration: 100,
            useNativeDriver: false,
          }).start();
        }
      }, 100);
    } else {
      if (holdTimerRef.current) {
        clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setHoldTime(0);
      Animated.timing(lockProgressAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [isPressing, isLocked]);

  useEffect(() => {
    if (localStream) {
      // Start analysis when stream is ready
      const timer = setTimeout(() => {
        if (pcRef.current) {
          startAudioAnalysis();
        }
      }, 1000);
      
      return () => {
        clearTimeout(timer);
        stopAudioAnalysis();
      };
    } else {
      stopAudioAnalysis();
    }
  }, [localStream]);

  // Load participants info
  const loadParticipants = async (userIds: string[]) => {
    try {
      const participantsList: Array<{ userId: string; name: string; isTalking: boolean }> = [];
      
      for (const uid of userIds) {
        if (uid === userIdRef.current) {
          // Skip self
          continue;
        }
        
        try {
          // Try to get friend info
          const friends = await friendsService.getFriends();
          const friend = friends.friends.find(f => f._id === uid);
          
          if (friend) {
            participantsList.push({
              userId: uid,
              name: friendsService.getFriendDisplayName(friend),
              isTalking: false,
            });
          } else {
            // Fallback to userId if not a friend
            participantsList.push({
              userId: uid,
              name: uid.substring(0, 8),
              isTalking: false,
            });
          }
        } catch (err) {
          // Fallback if friend lookup fails
          participantsList.push({
            userId: uid,
            name: uid.substring(0, 8),
            isTalking: false,
          });
        }
      }
      
      setParticipants(participantsList);
    } catch (error) {
      console.error('Error loading participants:', error);
    }
  };

  const addParticipant = async (userId: string) => {
    if (userId === userIdRef.current) {
      return;
    }

    try {
      const friends = await friendsService.getFriends();
      const friend = friends.friends.find(f => f._id === userId);
      
      const participant = {
        userId,
        name: friend ? friendsService.getFriendDisplayName(friend) : userId.substring(0, 8),
        isTalking: false,
      };
      
      setParticipants(prev => {
        if (prev.find(p => p.userId === userId)) {
          return prev;
        }
        return [...prev, participant];
      });
    } catch (error) {
      console.error('Error adding participant:', error);
      setParticipants(prev => {
        if (prev.find(p => p.userId === userId)) {
          return prev;
        }
        return [...prev, { userId, name: userId.substring(0, 8), isTalking: false }];
      });
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          await initCall();
        } else {
          setError('Microphone permission denied');
        }
      } catch (err) {
        console.error('Permission error:', err);
        setError('Failed to request permissions');
      }
    } else {
      await initCall();
    }
  };

  const initCall = async () => {
    try {
      console.log('🎤 Getting audio stream...');
      setStatus('Accessing microphone...');
      
      const constraints = webRTCConfigService.getMediaConstraints('audio');
      console.log('Using audio constraints:', constraints);
      
      const stream = await mediaDevices.getUserMedia(constraints);
      
      console.log('Got audio stream');
      localStreamRef.current = stream;
      setLocalStream(stream);
      setStatus('Connecting...');
      
      connectSocket();
    } catch (err: any) {
      console.error('❌ Media error:', err);
      setError(`Microphone error: ${err.message}`);
    }
  };

  const connectSocket = async () => {
    console.log(`🔌 Connecting to ${SERVER_URL}/signaling`);
    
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
      
      socket.emit('join-room', joinData, async (response: any) => {
        console.log('Join response:', response);
        
        if (response?.success) {
          if (response.users?.length > 0) {
            setStatus(`${response.roomSize} users in room`);
            // Load participant info
            await loadParticipants(response.users || []);
          } else {
            setStatus('Waiting for peer...');
          }
        }
      });
    });

    socket.on('user-joined', async ({ userId: newUser }: any) => {
      console.log(`User joined: ${newUser}`);
      remoteUserRef.current = newUser;
      setStatus('Starting call...');
      
      // Add new participant
      await addParticipant(newUser);
      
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

    socket.on('user-left', ({ userId: leftUser }: any) => {
      console.log('👋 Peer left:', leftUser);
      
      // Remove participant
      setParticipants(prev => prev.filter(p => p.userId !== leftUser));
      setRemoteTalkingUsers(prev => {
        const newSet = new Set(prev);
        newSet.delete(leftUser);
        return newSet;
      });
      
      if (remoteUserRef.current === leftUser) {
        setRemoteStream(null);
        setStatus('Call ended');
        setIsConnected(false);
        
        if (pcRef.current) {
          pcRef.current.close();
          pcRef.current = null;
        }
        
        // Navigate back to home screen
        onLeave?.();
      }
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
    console.log('🔗 Creating PeerConnection for audio');
    
    const configuration = webRTCConfigService.getRTCConfiguration() as any;
    const pc = new RTCPeerConnection(configuration);
    const pcAny = pc as any;

    const currentStream = localStreamRef.current;
    
    if (currentStream) {
      console.log('➕ Adding local audio tracks to peer connection');
      const tracks = currentStream.getTracks();
      
      tracks.forEach(async (track) => {
        if (track.kind === 'audio') {
          console.log(`  ➕ Adding audio track:`, {
            id: track.id,
            enabled: track.enabled,
            readyState: track.readyState,
          });
          
          const sender = pc.addTrack(track, currentStream);
          console.log(`  Audio track sender created`);
          
          try {
            await webRTCConfigService.configureSenderParameters(sender, 'audio');
            console.log(`Audio sender parameters configured`);
          } catch (err: any) {
            console.log(`Audio sender configuration warning:`, err);
          }
        }
      });
    }

    pcAny.addEventListener('track', (event: any) => {
      console.log('🎤 Remote audio track received:', {
        kind: event.track.kind,
        id: event.track.id,
        enabled: event.track.enabled,
      });
      
      if (event.streams && event.streams[0]) {
        const stream = event.streams[0];
        console.log('Setting remote stream from event.streams');
        setRemoteStream(stream);
        setIsConnected(true);
        setStatus('Connected! 🎉');
      } else {
        setRemoteStream((prevStream) => {
          let stream = prevStream;
          
          if (!stream) {
            stream = new MediaStream();
            console.log('📺 Created new MediaStream for audio');
          }
          
          stream.addTrack(event.track);
          console.log(`Added audio track to remote stream`);
          setIsConnected(true);
          setStatus('Connected! 🎉');
          return new MediaStream(stream.getTracks());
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
      }
    });

    pcAny.addEventListener('connectionstatechange', () => {
      console.log(`Connection: ${pc.connectionState}`);
      
      if (pc.connectionState === 'connected') {
        setIsConnected(true);
        setStatus('Connected!');
      } else if (pc.connectionState === 'failed') {
        setStatus('Connection failed');
        setError('Connection failed');
      } else if (pc.connectionState === 'disconnected') {
        setIsConnected(false);
        setStatus('Disconnected');
      }
    });

    pcRef.current = pc;
    return pc;
  };

  const createOffer = async (remoteUser: string) => {
    try {
      console.log('Creating offer...');
      
      const pc = createPC(remoteUser);
      
      const offerOptions = webRTCConfigService.getOfferOptions('audio');
      const offer = await pc.createOffer(offerOptions);
      
      await pc.setLocalDescription(offer);
      console.log('Local description set (offer)');
      
      socketRef.current?.emit('offer', {
        target: remoteUser,
        sdp: offer,
        sender: userIdRef.current,
      });
      
      console.log('📤 Offer sent');
    } catch (err) {
      console.error('❌ Offer error:', err);
    }
  };

  const handleOffer = async (sdp: any, sender: string) => {
    try {
      console.log('Handling offer from:', sender);
      
      const pc = createPC(sender);
      
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      console.log('Remote description set (offer)');
      
      const answer = await pc.createAnswer();
      
      await pc.setLocalDescription(answer);
      console.log('Local description set (answer)');
      
      socketRef.current?.emit('answer', {
        target: sender,
        sdp: answer,
        sender: userIdRef.current,
      });
      
      console.log('📤 Answer sent');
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
      
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
      console.log('Remote description set (answer)');
    } catch (err) {
      console.error('❌ Process answer error:', err);
    }
  };

  const handleIceCandidate = async (candidate: any) => {
    try {
      if (!candidate || !pcRef.current) {
        return;
      }
      
      await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      console.log('ICE candidate added');
    } catch (err) {
      console.error('❌ ICE error:', err);
    }
  };

  const startAudioAnalysis = () => {
    if (!localStreamRef.current || audioContextRef.current) {
      return;
    }

    try {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length === 0) {
        return;
      }

      // Create audio context and analyser for visualization
      // Note: In React Native, we'll use WebRTC stats to get audio levels
      // since Web Audio API is not directly available
      analyzeAudioLevels();
    } catch (err) {
      console.error('❌ Error starting audio analysis:', err);
    }
  };

  const analyzeAudioLevels = async () => {
    if (!pcRef.current) {
      return;
    }

    const updateLevels = async () => {
      if (!pcRef.current) {
        stopAudioAnalysis();
        return;
      }

      try {
        const stats = await pcRef.current.getStats();
        let localAudioLevel = 0;
        let localHasAudio = false;
        const remoteAudioLevels: Map<string, number> = new Map();

        stats.forEach((report: any) => {
          // Local audio (when pressing)
          if (report.type === 'media-source' && report.kind === 'audio' && isPressing) {
            localAudioLevel = report.audioLevel || 0;
            localHasAudio = localAudioLevel > 0.01;
          }
          
          // Remote audio levels
          if (report.type === 'inbound-rtp' && report.kind === 'audio') {
            const remoteUserId = report.remoteId || remoteUserRef.current;
            if (remoteUserId) {
              const audioLevel = report.audioLevel || 0;
              remoteAudioLevels.set(remoteUserId, audioLevel);
            }
          }
        });

        // Update local talking state
        if (isPressing && localHasAudio) {
          setIsTalking(true);
          // Generate waveform data
          const newLevels = new Array(WAVEFORM_BARS).fill(0).map(() => {
            const baseLevel = localAudioLevel * 0.5;
            const randomFactor = Math.random() * 0.5;
            return Math.min(1, baseLevel + randomFactor);
          });
          setAudioLevels(newLevels);

          // Animate waveform bars
          newLevels.forEach((level, index) => {
            Animated.timing(waveformAnims[index], {
              toValue: level,
              duration: 100,
              useNativeDriver: false,
            }).start();
          });
        } else if (!isPressing) {
          setIsTalking(false);
          // Fade out waveform
          waveformAnims.forEach((anim) => {
            Animated.timing(anim, {
              toValue: 0,
              duration: 300,
              useNativeDriver: false,
            }).start();
          });
        }

        // Update remote talking users
        const talkingUsers = new Set<string>();
        remoteAudioLevels.forEach((level, userId) => {
          if (level > 0.01) {
            talkingUsers.add(userId);
          }
        });
        setRemoteTalkingUsers(talkingUsers);

        // Update participants talking state
        setParticipants(prev => prev.map(p => ({
          ...p,
          isTalking: talkingUsers.has(p.userId),
        })));
      } catch (err) {
        console.error('❌ Error analyzing audio:', err);
      }

      animationFrameRef.current = setTimeout(updateLevels, 100);
    };

    updateLevels();
  };

  const stopAudioAnalysis = () => {
    if (animationFrameRef.current) {
      clearTimeout(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsTalking(false);
    setAudioLevels(new Array(WAVEFORM_BARS).fill(0));
    waveformAnims.forEach((anim) => {
      anim.setValue(0);
    });
  };

  const handlePressIn = () => {
    if (isLocked) {
      return;
    }

    setIsPressing(true);
    Animated.spring(pressAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();

    // Enable microphone
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = true;
      });
    }
  };

  const handlePressOut = () => {
    if (isLocked) {
      return;
    }

    setIsPressing(false);
    Animated.spring(pressAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();

    // Disable microphone
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = false;
      });
    }
  };

  const lockButton = () => {
    setIsLocked(true);
    setIsPressing(true);
    Animated.timing(lockProgressAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();

    // Keep microphone enabled
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = true;
      });
    }
  };

  const unlockButton = () => {
    setIsLocked(false);
    setIsPressing(false);
    Animated.timing(lockProgressAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();

    // Disable microphone
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = false;
      });
    }
  };

  const endCall = () => {
    cleanup();
    onLeave?.();
  };

  const cleanup = () => {
    console.log('🧹 Cleanup audio call');
    
    stopAudioAnalysis();
    
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (lockTimerRef.current) {
      clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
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
    
    setLocalStream(null);
    setRemoteStream(null);
    setIsConnected(false);
  };

  const buttonScale = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.9],
  });

  const buttonOpacity = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.8],
  });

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

  return (
    <View style={styles.container}>
      {/* Opaque Background */}
      <View style={styles.background} />

      {/* Status Bar */}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>{status}</Text>
        {isConnected && (
          <View style={styles.connectionIndicator}>
            <View style={styles.connectionDot} />
            <Text style={styles.connectionText}>Connected</Text>
          </View>
        )}
      </View>

      {/* Participants Avatars */}
      {participants.length > 0 && (
        <View style={styles.participantsContainer}>
          <Text style={styles.participantsTitle}>Participants</Text>
          <View style={styles.participantsGrid}>
            {participants.map((participant) => {
              const initials = participant.name
                .split(' ')
                .map(n => n[0])
                .join('')
                .toUpperCase()
                .substring(0, 2) || participant.userId.substring(0, 2).toUpperCase();
              
              return (
                <View key={participant.userId} style={styles.participantAvatarContainer}>
                  <Animated.View
                    style={[
                      styles.participantAvatar,
                      participant.isTalking && styles.participantAvatarTalking,
                    ]}
                  >
                    <Text style={styles.participantAvatarText}>{initials}</Text>
                    {participant.isTalking && (
                      <View style={styles.talkingIndicator}>
                        <View style={styles.talkingDot} />
                      </View>
                    )}
                  </Animated.View>
                  <Text style={styles.participantName} numberOfLines={1}>
                    {participant.name}
                  </Text>
                  {participant.isTalking && (
                    <Text style={styles.talkingLabel}>Talking...</Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Audio Waveform Visualization */}
      {isTalking && (
        <View style={[
          styles.waveformContainer,
          participants.length > 0 && { top: SCREEN_HEIGHT * 0.35 }
        ]}>
          {waveformAnims.map((anim, index) => {
            const height = anim.interpolate({
              inputRange: [0, 1],
              outputRange: [4, 80],
            });

            return (
              <Animated.View
                key={index}
                style={[
                  styles.waveformBar,
                  {
                    height,
                    backgroundColor: `hsl(${200 + index * 2}, 70%, 60%)`,
                  },
                ]}
              />
            );
          })}
        </View>
      )}

      {/* Push to Talk Button */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          activeOpacity={1}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onLongPress={lockButton}
          disabled={isLocked}
          style={styles.buttonWrapper}
        >
          <Animated.View
            style={[
              styles.pushButton,
              {
                transform: [{ scale: buttonScale }],
                opacity: buttonOpacity,
                backgroundColor: isLocked
                  ? '#4CAF50'
                  : isPressing
                  ? '#FF5722'
                  : '#2196F3',
              },
            ]}
          >
            {/* Lock Progress Ring */}
            {isPressing && !isLocked && (
              <View style={styles.lockProgressContainer}>
                <Animated.View
                  style={[
                    styles.lockProgressRing,
                    {
                      transform: [
                        {
                          rotate: lockProgressAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0deg', '360deg'],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
            )}

            {/* Button Icon */}
            <Text style={styles.buttonIcon}>
              {isLocked ? '🔒' : isPressing ? '🎤' : '🎙️'}
            </Text>

            {/* Button Text */}
            <Text style={styles.buttonText}>
              {isLocked
                ? 'Locked - Tap to Unlock'
                : isPressing
                ? 'Talking...'
                : 'Hold to Talk'}
            </Text>
          </Animated.View>
        </TouchableOpacity>

        {/* Unlock Button (when locked) */}
        {isLocked && (
          <TouchableOpacity
            style={styles.unlockButton}
            onPress={unlockButton}
          >
            <Text style={styles.unlockButtonText}>Unlock</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* End Call Button */}
      <TouchableOpacity style={styles.endCallButton} onPress={endCall}>
        <Text style={styles.endCallButtonText}>End Call</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
  },
  statusBar: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  connectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  connectionText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '500',
  },
  waveformContainer: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.2,
    left: 0,
    right: 0,
    height: 120,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 20,
  },
  waveformBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#4CAF50',
  },
  buttonContainer: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.25,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushButton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  lockProgressContainer: {
    position: 'absolute',
    width: 220,
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockProgressRing: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 4,
    borderColor: '#4CAF50',
    borderTopColor: 'transparent',
  },
  buttonIcon: {
    fontSize: 64,
    marginBottom: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  unlockButton: {
    marginTop: 20,
    paddingHorizontal: 30,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 25,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  unlockButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  endCallButton: {
    position: 'absolute',
    bottom: 40,
    left: '50%',
    marginLeft: -75,
    width: 150,
    paddingVertical: 15,
    backgroundColor: '#D32F2F',
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  endCallButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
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
  participantsContainer: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    padding: 16,
    maxHeight: SCREEN_HEIGHT * 0.3,
  },
  participantsTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  participantsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
  },
  participantAvatarContainer: {
    alignItems: 'center',
    width: 80,
  },
  participantAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    marginBottom: 6,
  },
  participantAvatarTalking: {
    borderColor: '#4CAF50',
    borderWidth: 3,
    backgroundColor: '#4CAF50',
  },
  participantAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  participantName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    maxWidth: 80,
  },
  talkingIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  talkingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  talkingLabel: {
    color: '#4CAF50',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
});

