import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    ActivityIndicator,
    TextInput,
} from 'react-native';
import authService from '../services/auth.service';
import { BiometricAuth, BiometricInfo } from '../services/biometric.service';

interface BiometricSetupScreenProps {
    onSetupComplete: () => void;
    onBack: () => void;
}

export const BiometricSetupScreen: React.FC<BiometricSetupScreenProps> = ({
    onSetupComplete,
    onBack,
}) => {
    const [biometricInfo, setBiometricInfo] = useState<BiometricInfo>({
        available: false,
    });
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [step, setStep] = useState<'password' | 'biometric' | 'complete'>('password');
    const [isCheckingAvailability, setIsCheckingAvailability] = useState(true);

    useEffect(() => {
        checkBiometricAvailability();
    }, []);

    const checkBiometricAvailability = async () => {
        try {
            setIsCheckingAvailability(true);
            const info = await BiometricAuth.isAvailable();
            setBiometricInfo(info);
            
            if (!info.available) {
                Alert.alert(
                    'Biometric Not Available',
                    'Biometric authentication is not available on this device. Please use a different authentication method.',
                    [{ text: 'OK', onPress: onBack }]
                );
            }
        } catch (error) {
            console.error('Error checking biometric availability:', error);
            Alert.alert('Error', 'Failed to check biometric availability');
        } finally {
            setIsCheckingAvailability(false);
        }
    };

    const handlePasswordSubmit = async () => {
        if (!password.trim()) {
            Alert.alert('Error', 'Please enter your password');
            return;
        }

        setStep('biometric');
    };

    const handleBiometricSetup = async () => {
        try {
            setIsLoading(true);

            // Create biometric keys
            const keys = await BiometricAuth.createKeys();
            if (!keys) {
                throw new Error('Failed to create biometric keys');
            }

            // Setup biometric with backend
            const response = await authService.setupBiometric({
                biometricData: keys.publicKey,
                password: password,
            });

            if (response.success) {
                // Store credentials for quick login
                const currentUser = authService.getCurrentUser();
                if (currentUser) {
                    await BiometricAuth.storeCredentials(
                        currentUser.email,
                        currentUser.firstName || currentUser.username,
                        keys.publicKey
                    );
                }

                setStep('complete');
            } else {
                throw new Error('Failed to setup biometric authentication');
            }
        } catch (error: any) {
            console.error('Biometric setup error:', error);
            Alert.alert(
                'Setup Failed',
                error.message || 'Failed to setup biometric authentication. Please try again.'
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleComplete = () => {
        onSetupComplete();
    };

    const renderPasswordStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.stepHeader}>
                <Text style={styles.stepTitle}>Verify Your Password</Text>
                <Text style={styles.stepDescription}>
                    Enter your current password to enable biometric authentication
                </Text>
            </View>

            <View style={styles.inputGroup}>
                <Text style={styles.label}>Current Password</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter your password"
                    placeholderTextColor="#666"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoFocus
                />
            </View>

            <TouchableOpacity
                style={[styles.primaryButton, !password.trim() && styles.primaryButtonDisabled]}
                onPress={handlePasswordSubmit}
                disabled={!password.trim()}
            >
                <Text style={styles.primaryButtonText}>Continue</Text>
            </TouchableOpacity>
        </View>
    );

    const renderBiometricStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.stepHeader}>
                <Text style={styles.biometricIcon}>
                    {BiometricAuth.getBiometricIcon(biometricInfo.biometryType)}
                </Text>
                <Text style={styles.stepTitle}>
                    Setup {BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)}
                </Text>
                <Text style={styles.stepDescription}>
                    Follow the prompts to register your {biometricInfo.biometryType?.toLowerCase()} for secure authentication
                </Text>
            </View>

            <View style={styles.benefitsContainer}>
                <Text style={styles.benefitsTitle}>Benefits:</Text>
                <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>⚡</Text>
                    <Text style={styles.benefitText}>Quick and convenient access</Text>
                </View>
                <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>🔐</Text>
                    <Text style={styles.benefitText}>Enhanced security</Text>
                </View>
                <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>👆</Text>
                    <Text style={styles.benefitText}>No need to remember passwords</Text>
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                onPress={handleBiometricSetup}
                disabled={isLoading}
            >
                {isLoading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator color="#fff" size="small" />
                        <Text style={styles.primaryButtonText}>Setting up...</Text>
                    </View>
                ) : (
                    <Text style={styles.primaryButtonText}>
                        Setup {BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)}
                    </Text>
                )}
            </TouchableOpacity>
        </View>
    );

    const renderCompleteStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.completeContainer}>
                <Text style={styles.successIcon}>✅</Text>
                <Text style={styles.completeTitle}>Biometric Setup Complete!</Text>
                <Text style={styles.completeDescription}>
                    Your {BiometricAuth.getBiometricTypeDisplayName(biometricInfo.biometryType)} has been successfully registered. 
                    You can now use it for quick and secure authentication.
                </Text>
            </View>

            <View style={styles.nextStepsContainer}>
                <Text style={styles.nextStepsTitle}>What's next?</Text>
                <View style={styles.nextStepItem}>
                    <Text style={styles.nextStepIcon}>🔐</Text>
                    <Text style={styles.nextStepText}>Use biometric authentication for quick login</Text>
                </View>
                <View style={styles.nextStepItem}>
                    <Text style={styles.nextStepIcon}>⚙️</Text>
                    <Text style={styles.nextStepText}>Manage your authentication methods in settings</Text>
                </View>
            </View>

            <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleComplete}
            >
                <Text style={styles.primaryButtonText}>Continue</Text>
            </TouchableOpacity>
        </View>
    );

    if (isCheckingAvailability) {
        return (
            <View style={styles.loadingScreen}>
                <ActivityIndicator size="large" color="#2196F3" />
                <Text style={styles.loadingText}>Checking biometric availability...</Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>
                    <Text style={styles.title}>Biometric Setup</Text>
                    <View style={styles.progressContainer}>
                        <View style={[styles.progressDot, step !== 'password' && styles.progressDotActive]} />
                        <View style={[styles.progressLine, step !== 'password' && styles.progressLineActive]} />
                        <View style={[styles.progressDot, step === 'complete' && styles.progressDotActive]} />
                    </View>
                </View>

                {/* Step Content */}
                {step === 'password' && renderPasswordStep()}
                {step === 'biometric' && renderBiometricStep()}
                {step === 'complete' && renderCompleteStep()}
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
    loadingScreen: {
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
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 20,
        textAlign: 'center',
    },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: '#333',
    },
    progressDotActive: {
        backgroundColor: '#2196F3',
    },
    progressLine: {
        width: 40,
        height: 2,
        backgroundColor: '#333',
        marginHorizontal: 8,
    },
    progressLineActive: {
        backgroundColor: '#2196F3',
    },
    stepContainer: {
        flex: 1,
    },
    stepHeader: {
        alignItems: 'center',
        marginBottom: 40,
    },
    biometricIcon: {
        fontSize: 64,
        marginBottom: 20,
    },
    stepTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 12,
        textAlign: 'center',
    },
    stepDescription: {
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
    primaryButton: {
        backgroundColor: '#2196F3',
        borderRadius: 16,
        paddingVertical: 18,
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
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    primaryButtonDisabled: {
        opacity: 0.7,
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    benefitsContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: '#333',
    },
    benefitsTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
    },
    benefitItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    benefitIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    benefitText: {
        fontSize: 16,
        color: '#999',
        flex: 1,
    },
    completeContainer: {
        alignItems: 'center',
        marginBottom: 40,
    },
    successIcon: {
        fontSize: 64,
        marginBottom: 20,
    },
    completeTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#4CAF50',
        marginBottom: 12,
        textAlign: 'center',
    },
    completeDescription: {
        fontSize: 16,
        color: '#999',
        textAlign: 'center',
        lineHeight: 22,
    },
    nextStepsContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: '#333',
    },
    nextStepsTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
    },
    nextStepItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    nextStepIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    nextStepText: {
        fontSize: 16,
        color: '#999',
        flex: 1,
    },
});
