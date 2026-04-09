import React, { useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Vibration,
  Platform,
} from 'react-native';

interface IncomingCallScreenProps {
  callerName: string;
  callerId: string;
  roomId: string;
  callType?: string;
  callerEmail?: string;
  onAccept: () => void;
  onReject: () => void;
}

export const IncomingCallScreen: React.FC<IncomingCallScreenProps> = ({
  callerName,
  callerId,
  roomId,
  callType = 'video',
  callerEmail,
  onAccept,
  onReject,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const vibrationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopVibration = useCallback(() => {
    if (vibrationIntervalRef.current) {
      clearInterval(vibrationIntervalRef.current);
      vibrationIntervalRef.current = null;
    }
    Vibration.cancel();
  }, []);

  useEffect(() => {
    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // Continuous pulse animation
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnimation.start();

    // Vibration pattern: vibrate for 500ms, pause 500ms, repeat
    const vibrationPattern = [0, 500, 500];
    
    if (Platform.OS === 'android') {
      Vibration.vibrate(vibrationPattern, true);
    } else {
      // iOS doesn't support custom vibration patterns, use repeated single vibration
      vibrationIntervalRef.current = setInterval(() => {
        Vibration.vibrate(500);
      }, 1000);
    }

    return () => {
      pulseAnimation.stop();
      stopVibration();
    };
  }, [fadeAnim, pulseAnim, stopVibration]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      {/* Background overlay */}
      <View style={styles.overlay} />

      {/* Call content */}
      <View style={styles.content}>
        {/* Caller avatar/icon */}
        <Animated.View
          style={[
            styles.avatarContainer,
            {
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {callerName.charAt(0).toUpperCase()}
            </Text>
          </View>
        </Animated.View>

        {/* Caller info */}
        <View style={styles.infoContainer}>
          <Text style={styles.incomingText}>Incoming Call</Text>
          <Text style={styles.callerName}>{callerName}</Text>
          {callerEmail && <Text style={styles.callerEmail}>{callerEmail}</Text>}
          <Text style={styles.callType}>
            {callType === 'video' ? '📹 Video Call' : 
             callType === 'audio' ? '🎤 Audio Call' :
             callType === 'screen_share' ? '🖥️ Screen Share' : '📞 Call'}
          </Text>
        </View>

        {/* Ringing indicator */}
        <View style={styles.ringingContainer}>
          <Animated.View
            style={[
              styles.ringingDot,
              {
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.2],
                  outputRange: [0.3, 1],
                }),
              },
            ]}
          />
          <Text style={styles.ringingText}>Ringing...</Text>
        </View>

        {/* Action buttons */}
        <View style={styles.buttonsContainer}>
          {/* Reject button */}
          <TouchableOpacity
            style={[styles.button, styles.rejectButton]}
            onPress={() => {
              stopVibration();
              onReject();
            }}
            activeOpacity={0.7}
          >
            <View style={styles.buttonInner}>
              <Text style={styles.buttonIcon}>📞</Text>
              <Text style={styles.buttonLabel}>Reject</Text>
            </View>
          </TouchableOpacity>

          {/* Accept button */}
          <TouchableOpacity
            style={[styles.button, styles.acceptButton]}
            onPress={() => {
              stopVibration();
              onAccept();
            }}
            activeOpacity={0.7}
          >
            <View style={styles.buttonInner}>
              <Text style={styles.buttonIcon}>✅</Text>
              <Text style={styles.buttonLabel}>Accept</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Additional info */}
        <View style={styles.detailsContainer}>
          <Text style={styles.detailsText}>Room: {roomId}</Text>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  avatarContainer: {
    marginBottom: 40,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#2196F3',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  avatarText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
  },
  infoContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  incomingText: {
    fontSize: 16,
    color: '#999',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  callerName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  callerEmail: {
    fontSize: 14,
    color: '#999',
    marginBottom: 12,
    textAlign: 'center',
  },
  callType: {
    fontSize: 18,
    color: '#4CAF50',
    fontWeight: '600',
  },
  ringingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 60,
  },
  ringingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    marginRight: 8,
  },
  ringingText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 40,
    marginBottom: 40,
  },
  button: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  rejectButton: {
    backgroundColor: '#d32f2f',
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  buttonInner: {
    alignItems: 'center',
  },
  buttonIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  buttonLabel: {
    fontSize: 12,
    color: '#fff',
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  detailsContainer: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
  },
  detailsText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});

