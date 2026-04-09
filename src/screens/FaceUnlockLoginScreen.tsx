import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ActivityIndicator,
    TextInput,
    Dimensions,
} from 'react-native';
import authService from '../services/auth.service';

interface FaceUnlockLoginScreenProps {
    onAuthSuccess: (userData: { name: string; email: string }) => void;
    onBack: () => void;
    onFallbackToPassword: () => void;
}

const { width, height } = Dimensions.get('window');

export const FaceUnlockLoginScreen: React.FC<FaceUnlockLoginScreenProps> = ({
    onAuthSuccess,
    onBack,
    onFallbackToPassword,
}) => {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isCapturing, setIsCapturing] = useState(false);
    const [attempts, setAttempts] = useState(0);
    const [isLocked, setIsLocked] = useState(false);
    const [captureStatus, setCaptureStatus] = useState<'ready' | 'capturing' | 'processing' | 'success' | 'failed'>('ready');

    const handleFaceUnlockLogin = async () => {
        if (isLocked) {
            Alert.alert('Account Locked', 'Too many failed attempts. Please try again later.');
            return;
        }

        if (!email.trim()) {
            Alert.alert('Error', 'Please enter your email address');
            return;
        }

        try {
            setIsLoading(true);
            setIsCapturing(true);
            setCaptureStatus('capturing');

            // Simulate face capture process
            await new Promise(resolve => setTimeout(resolve, 2000));

            setCaptureStatus('processing');

            // Simulate captured face image (base64 encoded)
            const capturedFaceImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=';

            // Login with face unlock
            const response = await authService.loginWithFaceUnlock({
                email: email.trim(),
                faceImage: capturedFaceImage,
            });

            // Reset attempts on success
            setAttempts(0);
            setIsLocked(false);
            setCaptureStatus('success');

            // Small delay to show success state
            await new Promise(resolve => setTimeout(resolve, 1000));

            onAuthSuccess({
                name: response.user.firstName || response.user.username,
                email: response.user.email,
            });
        } catch (error: any) {
            console.error('Face unlock login error:', error);

            const newAttempts = attempts + 1;
            setAttempts(newAttempts);
            setCaptureStatus('failed');

            if (newAttempts >= 3) {
                setIsLocked(true);
                Alert.alert(
                    'Too Many Attempts',
                    'Your account has been temporarily locked due to multiple failed attempts. Please try again later or use password authentication.',
                    [
                        { text: 'Use Password', onPress: onFallbackToPassword },
                        { text: 'OK' },
                    ]
                );
            } else {
                Alert.alert(
                    'Authentication Failed',
                    error.message || 'Face recognition failed. Please try again.',
                    [{ text: 'OK' }]
                );
            }
        } finally {
            setIsLoading(false);
            setIsCapturing(false);
        }
    };

    const handleManualEmailLogin = async () => {
        if (!email.trim()) {
            Alert.alert('Error', 'Please enter your email address');
            return;
        }

        try {
            setIsLoading(true);
            setIsCapturing(true);
            setCaptureStatus('capturing');

            // Simulate face capture process
            await new Promise(resolve => setTimeout(resolve, 2000));

            setCaptureStatus('processing');

            // Simulate captured face image
            const capturedFaceImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=';

            // Login with face unlock
            const response = await authService.loginWithFaceUnlock({
                email: email.trim(),
                faceImage: capturedFaceImage,
            });

            setCaptureStatus('success');
            await new Promise(resolve => setTimeout(resolve, 1000));

            onAuthSuccess({
                name: response.user.firstName || response.user.username,
                email: response.user.email,
            });
        } catch (error: any) {
            console.error('Manual face unlock login error:', error);
            setCaptureStatus('failed');
            Alert.alert(
                'Authentication Failed',
                error.message || 'Face recognition failed. Please try again.'
            );
        } finally {
            setIsLoading(false);
            setIsCapturing(false);
        }
    };

    const resetCapture = () => {
        setCaptureStatus('ready');
        setIsCapturing(false);
    };

    const getCaptureStatusText = () => {
        switch (captureStatus) {
            case 'ready':
                return 'Ready to capture';
            case 'capturing':
                return 'Position your face...';
            case 'processing':
                return 'Processing face...';
            case 'success':
                return 'Face recognized!';
            case 'failed':
                return 'Face recognition failed';
            default:
                return 'Ready to capture';
        }
    };

    const getCaptureStatusColor = () => {
        switch (captureStatus) {
            case 'ready':
                return '#2196F3';
            case 'capturing':
                return '#ff9800';
            case 'processing':
                return '#9c27b0';
            case 'success':
                return '#4CAF50';
            case 'failed':
                return '#f44336';
            default:
                return '#2196F3';
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>

                    <View style={styles.logoContainer}>
                        <Text style={styles.faceIcon}>👤</Text>
                    </View>

                    <Text style={styles.title}>Face Unlock Login</Text>
                    <Text style={styles.subtitle}>
                        Use facial recognition for secure and quick access
                    </Text>
                </View>

                {/* Email Input */}
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Email Address</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your email"
                        placeholderTextColor="#666"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        editable={!isLoading}
                    />
                </View>

                {/* Face Capture Area */}
                <View style={styles.faceCaptureArea}>
                    <View style={[
                        styles.faceFrame,
                        { borderColor: getCaptureStatusColor() }
                    ]}>
                        <View style={styles.faceGuidelines}>
                            <View style={[styles.guideline, { backgroundColor: getCaptureStatusColor() }]} />
                            <View style={[styles.guideline, { backgroundColor: getCaptureStatusColor() }]} />
                            <View style={[styles.guideline, { backgroundColor: getCaptureStatusColor() }]} />
                            <View style={[styles.guideline, { backgroundColor: getCaptureStatusColor() }]} />
                        </View>

                        {captureStatus === 'processing' && (
                            <ActivityIndicator size="large" color={getCaptureStatusColor()} />
                        )}

                        {captureStatus === 'success' && (
                            <Text style={styles.successIcon}>✅</Text>
                        )}

                        {captureStatus === 'failed' && (
                            <Text style={styles.failedIcon}>❌</Text>
                        )}
                    </View>

                    <Text style={[
                        styles.captureStatusText,
                        { color: getCaptureStatusColor() }
                    ]}>
                        {getCaptureStatusText()}
                    </Text>
                </View>

                {/* Face Unlock Button */}
                <TouchableOpacity
                    style={[
                        styles.faceUnlockButton,
                        (isLoading || isLocked || !email.trim()) && styles.faceUnlockButtonDisabled,
                    ]}
                    onPress={handleFaceUnlockLogin}
                    disabled={isLoading || isLocked || !email.trim()}
                >
                    {isLoading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator color="#fff" size="small" />
                            <Text style={styles.faceUnlockButtonText}>Authenticating...</Text>
                        </View>
                    ) : (
                        <>
                            <Text style={styles.faceUnlockButtonIcon}>👤</Text>
                            <Text style={styles.faceUnlockButtonText}>
                                {isLocked ? 'Account Locked' : 'Sign in with Face Unlock'}
                            </Text>
                        </>
                    )}
                </TouchableOpacity>

                {/* Manual Login Button */}
                {email.trim() && (
                    <TouchableOpacity
                        style={styles.manualButton}
                        onPress={handleManualEmailLogin}
                        disabled={isLoading}
                    >
                        <Text style={styles.manualButtonText}>
                            Sign in with {email.trim()}
                        </Text>
                    </TouchableOpacity>
                )}

                {/* Attempts Counter */}
                {attempts > 0 && !isLocked && (
                    <View style={styles.attemptsContainer}>
                        <Text style={styles.attemptsText}>
                            Failed attempts: {attempts}/3
                        </Text>
                    </View>
                )}

                {/* Retry Button */}
                {captureStatus === 'failed' && (
                    <TouchableOpacity
                        style={styles.retryButton}
                        onPress={resetCapture}
                    >
                        <Text style={styles.retryButtonText}>Try Again</Text>
                    </TouchableOpacity>
                )}

                {/* Security Info */}
                <View style={styles.securityInfo}>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>🔐</Text>
                        <Text style={styles.securityText}>Advanced facial recognition</Text>
                    </View>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>⚡</Text>
                        <Text style={styles.securityText}>Quick and secure access</Text>
                    </View>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>🛡️</Text>
                        <Text style={styles.securityText}>Privacy protected</Text>
                    </View>
                </View>

                {/* Alternative Options */}
                <View style={styles.alternativeOptions}>
                    <TouchableOpacity
                        style={styles.alternativeButton}
                        onPress={onFallbackToPassword}
                    >
                        <Text style={styles.alternativeButtonText}>
                            Use Password Instead
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    content: {
        flex: 1,
        paddingHorizontal: 24,
        paddingVertical: 40,
        justifyContent: 'center',
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    backButton: {
        alignSelf: 'flex-start',
        marginBottom: 20,
    },
    backButtonText: {
        color: '#2196F3',
        fontSize: 16,
        fontWeight: '500',
    },
    logoContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#1a1a1a',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        borderWidth: 2,
        borderColor: '#333',
    },
    faceIcon: {
        fontSize: 48,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: '#999',
        textAlign: 'center',
        lineHeight: 22,
    },
    inputGroup: {
        marginBottom: 30,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
        marginBottom: 8,
    },
    input: {
        backgroundColor: '#1a1a1a',
        borderWidth: 2,
        borderColor: '#333',
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 16,
        fontSize: 16,
        color: '#fff',
        fontWeight: '500',
    },
    faceCaptureArea: {
        alignItems: 'center',
        marginBottom: 30,
    },
    faceFrame: {
        width: width * 0.6,
        height: width * 0.6,
        borderRadius: width * 0.3,
        borderWidth: 3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1a1a1a',
        position: 'relative',
        marginBottom: 16,
    },
    faceGuidelines: {
        position: 'absolute',
        width: '100%',
        height: '100%',
    },
    guideline: {
        position: 'absolute',
        opacity: 0.3,
    },
    successIcon: {
        fontSize: 48,
        color: '#4CAF50',
    },
    failedIcon: {
        fontSize: 48,
        color: '#f44336',
    },
    captureStatusText: {
        fontSize: 16,
        fontWeight: '500',
        textAlign: 'center',
    },
    faceUnlockButton: {
        backgroundColor: '#2196F3',
        borderRadius: 16,
        paddingVertical: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        shadowColor: '#2196F3',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
        minHeight: 80,
    },
    faceUnlockButtonDisabled: {
        opacity: 0.5,
        backgroundColor: '#666',
    },
    faceUnlockButtonIcon: {
        fontSize: 32,
        marginBottom: 8,
    },
    faceUnlockButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    manualButton: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#333',
    },
    manualButtonText: {
        color: '#2196F3',
        fontSize: 16,
        fontWeight: '500',
    },
    attemptsContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    attemptsText: {
        color: '#ff9800',
        fontSize: 14,
        fontWeight: '500',
    },
    retryButton: {
        backgroundColor: '#ff9800',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginBottom: 20,
    },
    retryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
    },
    securityInfo: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: '#333',
    },
    securityItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    securityIcon: {
        fontSize: 16,
        marginRight: 12,
    },
    securityText: {
        color: '#999',
        fontSize: 14,
        flex: 1,
    },
    alternativeOptions: {
        alignItems: 'center',
    },
    alternativeButton: {
        paddingVertical: 12,
    },
    alternativeButtonText: {
        color: '#666',
        fontSize: 16,
        fontWeight: '500',
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
});
