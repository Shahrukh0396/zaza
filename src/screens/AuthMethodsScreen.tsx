import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    ActivityIndicator,
    Dimensions,
} from 'react-native';
import authService, { AuthMethods } from '../services/auth.service';
import { BiometricAuth } from '../services/biometric.service';

interface AuthMethodsScreenProps {
    onEmailPasswordAuth: () => void;
    onBiometricAuth: () => void;
    onFaceUnlockAuth: () => void;
    onMFAAuth: () => void;
    onAuthSuccess: (userData: { name: string; email: string }) => void;
    onShowAuthSettings: () => void;
}

const { width } = Dimensions.get('window');

export const AuthMethodsScreen: React.FC<AuthMethodsScreenProps> = ({
    onEmailPasswordAuth,
    onBiometricAuth,
    onFaceUnlockAuth,
    onMFAAuth,
    onAuthSuccess,
    onShowAuthSettings,
}) => {
    const [availableMethods, setAvailableMethods] = useState<AuthMethods>({
        password: true,
        biometric: false,
        faceUnlock: false,
    });
    const [isLoading, setIsLoading] = useState(true);
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [biometricType, setBiometricType] = useState<string>('');

    useEffect(() => {
        initializeAuthMethods();
    }, []);

    const initializeAuthMethods = async () => {
        try {
            setIsLoading(true);
            
            // Check available authentication methods from server
            const methods = await authService.getAvailableAuthMethods();
            setAvailableMethods(methods);

            // Check biometric availability on device
            const biometricInfo = await BiometricAuth.isAvailable();
            setBiometricAvailable(biometricInfo.available);
            setBiometricType(biometricInfo.biometryType || '');
        } catch (error) {
            console.error('Error initializing auth methods:', error);
            // Default to email/password if server check fails
            setAvailableMethods({
                password: true,
                biometric: false,
                faceUnlock: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleQuickBiometricLogin = async () => {
        if (!biometricAvailable) {
            Alert.alert('Biometric Not Available', 'Biometric authentication is not available on this device.');
            return;
        }

        try {
            const result = await BiometricAuth.authenticate('Use your biometric to sign in');
            if (result.success) {
                // Get stored user data for quick login
                const userData = await BiometricAuth.getStoredCredentials();
                if (userData) {
                    onAuthSuccess({
                        name: userData.name,
                        email: userData.email,
                    });
                } else {
                    onBiometricAuth();
                }
            }
        } catch (error) {
            console.error('Quick biometric login error:', error);
            Alert.alert('Authentication Failed', 'Biometric authentication failed. Please try again.');
        }
    };

    const renderAuthMethod = (
        icon: string,
        title: string,
        description: string,
        onPress: () => void,
        available: boolean = true,
        isRecommended: boolean = false
    ) => (
        <TouchableOpacity
            style={[
                styles.authMethodCard,
                !available && styles.authMethodDisabled,
                isRecommended && styles.recommendedCard,
            ]}
            onPress={available ? onPress : undefined}
            disabled={!available}
        >
            <View style={styles.authMethodHeader}>
                <Text style={styles.authMethodIcon}>{icon}</Text>
                <View style={styles.authMethodInfo}>
                    <Text style={[styles.authMethodTitle, !available && styles.disabledText]}>
                        {title}
                    </Text>
                    <Text style={[styles.authMethodDescription, !available && styles.disabledText]}>
                        {description}
                    </Text>
                </View>
                {isRecommended && (
                    <View style={styles.recommendedBadge}>
                        <Text style={styles.recommendedText}>RECOMMENDED</Text>
                    </View>
                )}
            </View>
            {!available && (
                <Text style={styles.unavailableText}>Not available</Text>
            )}
        </TouchableOpacity>
    );

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#2196F3" />
                <Text style={styles.loadingText}>Loading authentication methods...</Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.logoContainer}>
                        <Text style={styles.logo}>🔐</Text>
                    </View>
                    <Text style={styles.title}>Choose Authentication Method</Text>
                    <Text style={styles.subtitle}>
                        Select your preferred way to access your secure account
                    </Text>
                </View>

                {/* Quick Access Section */}
                {biometricAvailable && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Quick Access</Text>
                        <TouchableOpacity
                            style={styles.quickAccessCard}
                            onPress={handleQuickBiometricLogin}
                        >
                            <View style={styles.quickAccessContent}>
                                <Text style={styles.quickAccessIcon}>
                                    {biometricType === 'FaceID' ? '👤' : '👆'}
                                </Text>
                                <View style={styles.quickAccessInfo}>
                                    <Text style={styles.quickAccessTitle}>
                                        {biometricType === 'FaceID' ? 'Face ID' : 'Touch ID'}
                                    </Text>
                                    <Text style={styles.quickAccessDescription}>
                                        Tap to authenticate with {biometricType.toLowerCase()}
                                    </Text>
                                </View>
                                <Text style={styles.quickAccessArrow}>→</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Authentication Methods */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Authentication Methods</Text>
                    
                    {renderAuthMethod(
                        '📧',
                        'Email & Password',
                        'Traditional email and password authentication',
                        onEmailPasswordAuth,
                        availableMethods.password,
                        true
                    )}

                    {renderAuthMethod(
                        '👆',
                        'Biometric Authentication',
                        'Use fingerprint or Face ID for secure access',
                        onBiometricAuth,
                        availableMethods.biometric && biometricAvailable
                    )}

                    {renderAuthMethod(
                        '👤',
                        'Face Unlock',
                        'Advanced facial recognition technology',
                        onFaceUnlockAuth,
                        availableMethods.faceUnlock
                    )}

                    {renderAuthMethod(
                        '🔢',
                        'Multi-Factor Authentication',
                        'Enhanced security with multiple verification steps',
                        onMFAAuth,
                        true
                    )}
                </View>

                {/* Security Features */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Security Features</Text>
                    <View style={styles.securityGrid}>
                        <View style={styles.securityItem}>
                            <Text style={styles.securityIcon}>🛡️</Text>
                            <Text style={styles.securityText}>End-to-end encryption</Text>
                        </View>
                        <View style={styles.securityItem}>
                            <Text style={styles.securityIcon}>🔐</Text>
                            <Text style={styles.securityText}>Secure authentication</Text>
                        </View>
                        <View style={styles.securityItem}>
                            <Text style={styles.securityIcon}>👁️</Text>
                            <Text style={styles.securityText}>Privacy protected</Text>
                        </View>
                        <View style={styles.securityItem}>
                            <Text style={styles.securityIcon}>⚡</Text>
                            <Text style={styles.securityText}>Fast & reliable</Text>
                        </View>
                    </View>
                </View>

                {/* Settings */}
                <View style={styles.section}>
                    <TouchableOpacity
                        style={styles.settingsButton}
                        onPress={onShowAuthSettings}
                    >
                        <Text style={styles.settingsIcon}>⚙️</Text>
                        <Text style={styles.settingsText}>Authentication Settings</Text>
                        <Text style={styles.settingsArrow}>→</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    content: {
        paddingHorizontal: 24,
        paddingVertical: 40,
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
    logoContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#1a1a1a',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        borderWidth: 2,
        borderColor: '#333',
    },
    logo: {
        fontSize: 40,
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
    section: {
        marginBottom: 32,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
    },
    quickAccessCard: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        borderWidth: 2,
        borderColor: '#2196F3',
    },
    quickAccessContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    quickAccessIcon: {
        fontSize: 32,
        marginRight: 16,
    },
    quickAccessInfo: {
        flex: 1,
    },
    quickAccessTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 4,
    },
    quickAccessDescription: {
        fontSize: 14,
        color: '#999',
    },
    quickAccessArrow: {
        fontSize: 24,
        color: '#2196F3',
        fontWeight: 'bold',
    },
    authMethodCard: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        marginBottom: 12,
        borderWidth: 2,
        borderColor: '#333',
    },
    authMethodDisabled: {
        opacity: 0.5,
        borderColor: '#444',
    },
    recommendedCard: {
        borderColor: '#4CAF50',
        backgroundColor: '#1a2e1a',
    },
    authMethodHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    authMethodIcon: {
        fontSize: 24,
        marginRight: 16,
    },
    authMethodInfo: {
        flex: 1,
    },
    authMethodTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 4,
    },
    authMethodDescription: {
        fontSize: 14,
        color: '#999',
        lineHeight: 20,
    },
    recommendedBadge: {
        backgroundColor: '#4CAF50',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    recommendedText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold',
    },
    disabledText: {
        color: '#666',
    },
    unavailableText: {
        color: '#666',
        fontSize: 12,
        marginTop: 8,
        fontStyle: 'italic',
    },
    securityGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    securityItem: {
        width: (width - 72) / 2,
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#333',
    },
    securityIcon: {
        fontSize: 24,
        marginBottom: 8,
    },
    securityText: {
        color: '#999',
        fontSize: 12,
        textAlign: 'center',
        fontWeight: '500',
    },
    settingsButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#333',
    },
    settingsIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    settingsText: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
    },
    settingsArrow: {
        fontSize: 18,
        color: '#666',
    },
});
