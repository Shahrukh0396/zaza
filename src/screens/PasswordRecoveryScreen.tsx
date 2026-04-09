import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Alert,
    Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface PasswordRecoveryScreenProps {
    onBack: () => void;
    onSuccess: () => void;
}

export const PasswordRecoveryScreen: React.FC<PasswordRecoveryScreenProps> = ({ onBack, onSuccess }) => {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [step, setStep] = useState<'email' | 'verification' | 'newPassword'>('email');
    const [verificationCode, setVerificationCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    
    // Animation values
    const fadeAnim = new Animated.Value(0);
    const slideAnim = new Animated.Value(50);

    React.useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 600,
                useNativeDriver: true,
            }),
        ]).start();
    }, [step]);

    const handleSendCode = async () => {
        if (!email.trim()) {
            Alert.alert('Error', 'Please enter your email address');
            return;
        }

        setIsLoading(true);
        
        // Simulate sending verification code
        setTimeout(() => {
            setIsLoading(false);
            setStep('verification');
            Alert.alert('Code Sent', 'A verification code has been sent to your email');
        }, 2000);
    };

    const handleVerifyCode = async () => {
        if (!verificationCode.trim()) {
            Alert.alert('Error', 'Please enter the verification code');
            return;
        }

        // Simulate code verification
        if (verificationCode === '123456') {
            setStep('newPassword');
        } else {
            Alert.alert('Error', 'Invalid verification code');
        }
    };

    const handleResetPassword = async () => {
        if (!newPassword.trim() || !confirmPassword.trim()) {
            Alert.alert('Error', 'Please fill in all fields');
            return;
        }

        if (newPassword !== confirmPassword) {
            Alert.alert('Error', 'Passwords do not match');
            return;
        }

        if (newPassword.length < 6) {
            Alert.alert('Error', 'Password must be at least 6 characters long');
            return;
        }

        setIsLoading(true);

        try {
            // Update password in storage
            const storedUserData = await AsyncStorage.getItem('userData');
            if (storedUserData) {
                const userData = JSON.parse(storedUserData);
                userData.password = newPassword;
                await AsyncStorage.setItem('userData', JSON.stringify(userData));
                
                Alert.alert('Success', 'Password updated successfully', [
                    { text: 'OK', onPress: onSuccess }
                ]);
            } else {
                Alert.alert('Error', 'User not found');
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to update password');
        } finally {
            setIsLoading(false);
        }
    };

    const renderEmailStep = () => (
        <Animated.View
            style={[
                styles.stepContainer,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            <View style={styles.header}>
                <Text style={styles.title}>Reset Password</Text>
                <Text style={styles.subtitle}>
                    Enter your email address and we'll send you a verification code
                </Text>
            </View>

            <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputContainer}>
                    <Text style={styles.inputIcon}>📧</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your email"
                        placeholderTextColor="#666"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        returnKeyType="done"
                        onSubmitEditing={handleSendCode}
                    />
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
                onPress={handleSendCode}
                disabled={isLoading}
            >
                <Text style={styles.primaryButtonText}>
                    {isLoading ? 'Sending...' : 'Send Verification Code'}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );

    const renderVerificationStep = () => (
        <Animated.View
            style={[
                styles.stepContainer,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            <View style={styles.header}>
                <Text style={styles.title}>Enter Verification Code</Text>
                <Text style={styles.subtitle}>
                    We sent a 6-digit code to {email}
                </Text>
            </View>

            <View style={styles.inputGroup}>
                <Text style={styles.label}>Verification Code</Text>
                <View style={styles.inputContainer}>
                    <Text style={styles.inputIcon}>🔢</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter 6-digit code"
                        placeholderTextColor="#666"
                        value={verificationCode}
                        onChangeText={setVerificationCode}
                        keyboardType="numeric"
                        maxLength={6}
                        returnKeyType="done"
                        onSubmitEditing={handleVerifyCode}
                    />
                </View>
            </View>

            <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleVerifyCode}
            >
                <Text style={styles.primaryButtonText}>Verify Code</Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setStep('email')}
            >
                <Text style={styles.secondaryButtonText}>Change Email</Text>
            </TouchableOpacity>
        </Animated.View>
    );

    const renderNewPasswordStep = () => (
        <Animated.View
            style={[
                styles.stepContainer,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            <View style={styles.header}>
                <Text style={styles.title}>New Password</Text>
                <Text style={styles.subtitle}>
                    Create a strong password for your account
                </Text>
            </View>

            <View style={styles.inputGroup}>
                <Text style={styles.label}>New Password</Text>
                <View style={styles.inputContainer}>
                    <Text style={styles.inputIcon}>🔒</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter new password"
                        placeholderTextColor="#666"
                        value={newPassword}
                        onChangeText={setNewPassword}
                        secureTextEntry
                        returnKeyType="next"
                    />
                </View>
            </View>

            <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm Password</Text>
                <View style={styles.inputContainer}>
                    <Text style={styles.inputIcon}>🔒</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Confirm new password"
                        placeholderTextColor="#666"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry
                        returnKeyType="done"
                        onSubmitEditing={handleResetPassword}
                    />
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
                onPress={handleResetPassword}
                disabled={isLoading}
            >
                <Text style={styles.primaryButtonText}>
                    {isLoading ? 'Updating...' : 'Update Password'}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.content}>
                    {/* Back Button */}
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>

                    {/* Progress Indicator */}
                    <View style={styles.progressContainer}>
                        <View style={[styles.progressStep, step === 'email' && styles.progressStepActive]}>
                            <Text style={[styles.progressStepText, step === 'email' && styles.progressStepTextActive]}>1</Text>
                        </View>
                        <View style={[styles.progressLine, step !== 'email' && styles.progressLineActive]} />
                        <View style={[styles.progressStep, step === 'verification' && styles.progressStepActive]}>
                            <Text style={[styles.progressStepText, step === 'verification' && styles.progressStepTextActive]}>2</Text>
                        </View>
                        <View style={[styles.progressLine, step === 'newPassword' && styles.progressLineActive]} />
                        <View style={[styles.progressStep, step === 'newPassword' && styles.progressStepActive]}>
                            <Text style={[styles.progressStepText, step === 'newPassword' && styles.progressStepTextActive]}>3</Text>
                        </View>
                    </View>

                    {/* Step Content */}
                    {step === 'email' && renderEmailStep()}
                    {step === 'verification' && renderVerificationStep()}
                    {step === 'newPassword' && renderNewPasswordStep()}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 40,
    },
    backButton: {
        alignSelf: 'flex-start',
        marginBottom: 30,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    backButtonText: {
        color: '#2196F3',
        fontSize: 16,
        fontWeight: '600',
    },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 40,
    },
    progressStep: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#333',
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressStepActive: {
        backgroundColor: '#2196F3',
    },
    progressStepText: {
        color: '#999',
        fontSize: 14,
        fontWeight: 'bold',
    },
    progressStepTextActive: {
        color: '#fff',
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
        alignItems: 'center',
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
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
        width: '100%',
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
        borderWidth: 2,
        borderColor: '#333',
        borderRadius: 12,
        paddingHorizontal: 16,
    },
    inputIcon: {
        fontSize: 16,
        marginRight: 12,
        color: '#666',
    },
    input: {
        flex: 1,
        paddingVertical: 16,
        fontSize: 16,
        color: '#fff',
        fontWeight: '500',
    },
    primaryButton: {
        backgroundColor: '#2196F3',
        borderRadius: 16,
        paddingVertical: 18,
        paddingHorizontal: 32,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        width: '100%',
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    secondaryButton: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    secondaryButtonText: {
        color: '#666',
        fontSize: 16,
        fontWeight: '500',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
});
