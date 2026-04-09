import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ActivityIndicator,
    TextInput,
} from 'react-native';
import authService from '../services/auth.service';
import { BiometricAuth, BiometricInfo } from '../services/biometric.service';

interface BiometricLoginScreenProps {
    onAuthSuccess: (userData: { name: string; email: string }) => void;
    onBack: () => void;
    onFallbackToPassword: () => void;
}

export const BiometricLoginScreen: React.FC<BiometricLoginScreenProps> = ({
    onAuthSuccess,
    onBack,
    onFallbackToPassword,
}) => {
    const [biometricInfo, setBiometricInfo] = useState<BiometricInfo>({
        available: false,
    });
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isCheckingAvailability, setIsCheckingAvailability] = useState(true);
    const [attempts, setAttempts] = useState(0);
    const [isLocked, setIsLocked] = useState(false);

    useEffect(() => {
        checkBiometricAvailability();
        loadStoredCredentials();
    }, []);

    const checkBiometricAvailability = async () => {
        try {
            setIsCheckingAvailability(true);
            const info = await BiometricAuth.isAvailable();
            setBiometricInfo(info);
            
            if (!info.available) {
                Alert.alert(
                    'Biometric Not Available',
                    'Biometric authentication is not available on this device.',
                    [
                        { text: 'Use Password', onPress: onFallbackToPassword },
                        { text: 'Back', onPress: onBack },
                    ]
                );
            }
        } catch (error) {
            console.error('Error checking biometric availability:', error);
            Alert.alert('Error', 'Failed to check biometric availability');
        } finally {
            setIsCheckingAvailability(false);
        }
    };

    const loadStoredCredentials = async () => {
        try {
            const credentials = await BiometricAuth.getStoredCredentials();
            if (credentials) {
                setEmail(credentials.email);
            }
        } catch (error) {
            console.error('Error loading stored credentials:', error);
        }
    };

    const handleBiometricLogin = async () => {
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

            // Authenticate with biometric
            const authResult = await BiometricAuth.authenticate(
                `Use your ${BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)} to sign in`
            );

            if (!authResult.success) {
                throw new Error(authResult.error || 'Biometric authentication failed');
            }

            // Get stored credentials
            const credentials = await BiometricAuth.getStoredCredentials();
            if (!credentials) {
                throw new Error('No stored biometric credentials found');
            }

            // Login with biometric data
            const response = await authService.loginWithBiometric({
                email: email.trim(),
                biometricData: credentials.biometricData,
            });

            // Reset attempts on success
            setAttempts(0);
            setIsLocked(false);

            onAuthSuccess({
                name: response.user.firstName || response.user.username,
                email: response.user.email,
            });
        } catch (error: any) {
            console.error('Biometric login error:', error);
            
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);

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
                    error.message || 'Biometric authentication failed. Please try again.',
                    [{ text: 'OK' }]
                );
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleManualEmailLogin = async () => {
        if (!email.trim()) {
            Alert.alert('Error', 'Please enter your email address');
            return;
        }

        try {
            setIsLoading(true);

            // Get stored credentials for this email
            const credentials = await BiometricAuth.getStoredCredentials();
            if (!credentials || credentials.email !== email.trim()) {
                throw new Error('No biometric credentials found for this email');
            }

            // Authenticate with biometric
            const authResult = await BiometricAuth.authenticate(
                `Use your ${BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)} to sign in`
            );

            if (!authResult.success) {
                throw new Error(authResult.error || 'Biometric authentication failed');
            }

            // Login with biometric data
            const response = await authService.loginWithBiometric({
                email: email.trim(),
                biometricData: credentials.biometricData,
            });

            onAuthSuccess({
                name: response.user.firstName || response.user.username,
                email: response.user.email,
            });
        } catch (error: any) {
            console.error('Manual biometric login error:', error);
            Alert.alert(
                'Authentication Failed',
                error.message || 'Biometric authentication failed. Please try again.'
            );
        } finally {
            setIsLoading(false);
        }
    };

    if (isCheckingAvailability) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#2196F3" />
                <Text style={styles.loadingText}>Checking biometric availability...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>
                    
                    <View style={styles.logoContainer}>
                        <Text style={styles.biometricIcon}>
                            {BiometricAuth.getBiometricIcon(biometricInfo.biometryType)}
                        </Text>
                    </View>
                    
                    <Text style={styles.title}>
                        {BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)} Login
                    </Text>
                    <Text style={styles.subtitle}>
                        Use your {biometricInfo.biometryType?.toLowerCase()} for secure and quick access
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

                {/* Biometric Login Button */}
                <TouchableOpacity
                    style={[
                        styles.biometricButton,
                        (isLoading || isLocked || !email.trim()) && styles.biometricButtonDisabled,
                    ]}
                    onPress={handleBiometricLogin}
                    disabled={isLoading || isLocked || !email.trim()}
                >
                    {isLoading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator color="#fff" size="small" />
                            <Text style={styles.biometricButtonText}>Authenticating...</Text>
                        </View>
                    ) : (
                        <>
                            <Text style={styles.biometricButtonIcon}>
                                {BiometricAuth.getBiometricIcon(biometricInfo.biometryType)}
                            </Text>
                            <Text style={styles.biometricButtonText}>
                                {isLocked ? 'Account Locked' : `Sign in with ${BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)}`}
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

                {/* Security Info */}
                <View style={styles.securityInfo}>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>🔐</Text>
                        <Text style={styles.securityText}>Secure biometric authentication</Text>
                    </View>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>⚡</Text>
                        <Text style={styles.securityText}>Quick and convenient access</Text>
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
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#0a0a0a',
    },
    loadingText: {
        color: '#999',
        fontSize: 16,
        marginTop: 16,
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
    biometricIcon: {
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
    biometricButton: {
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
    biometricButtonDisabled: {
        opacity: 0.5,
        backgroundColor: '#666',
    },
    biometricButtonIcon: {
        fontSize: 32,
        marginBottom: 8,
    },
    biometricButtonText: {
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
});
