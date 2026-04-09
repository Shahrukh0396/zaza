import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    TextInput,
    Alert,
    ActivityIndicator,
    ScrollView,
} from 'react-native';
import authService from '../services/auth.service';

interface MFAScreenProps {
    onAuthSuccess: (userData: { name: string; email: string }) => void;
    onBack: () => void;
    onSkipMFA: () => void;
    email: string;
    password: string;
    userData?: { name: string; email: string };
}

export const MFAScreen: React.FC<MFAScreenProps> = ({
    onAuthSuccess,
    onBack,
    onSkipMFA,
    email,
    password,
    userData,
}) => {
    const [mfaCode, setMfaCode] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [timeLeft, setTimeLeft] = useState(300); // 5 minutes
    const [canResend, setCanResend] = useState(false);
    const [mfaMethod, setMfaMethod] = useState<'email' | 'sms' | 'app'>('email');
    const [attempts, setAttempts] = useState(0);
    const [isLocked, setIsLocked] = useState(false);
    
    const inputRefs = useRef<(TextInput | null)[]>([]);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        startTimer();
        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
        };
    }, []);

    const startTimer = () => {
        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    setCanResend(true);
                    if (timerRef.current) {
                        clearInterval(timerRef.current);
                    }
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const handleMfaCodeChange = (text: string, index: number) => {
        const newCode = mfaCode.split('');
        newCode[index] = text;
        const updatedCode = newCode.join('');
        setMfaCode(updatedCode);

        // Auto-focus next input
        if (text && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyPress = (key: string, index: number) => {
        if (key === 'Backspace' && !mfaCode[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handleVerifyMFA = async () => {
        if (isLocked) {
            Alert.alert('Account Locked', 'Too many failed attempts. Please try again later.');
            return;
        }

        if (mfaCode.length !== 6) {
            Alert.alert('Error', 'Please enter the complete 6-digit code');
            return;
        }

        try {
            setIsLoading(true);

            // Simulate MFA verification - in a real app, you would call the backend
            await new Promise(resolve => setTimeout(resolve, 2000));

            // For demo purposes, accept any 6-digit code
            if (mfaCode === '123456') {
                // Use actual user data if available, otherwise use email
                onAuthSuccess({
                    name: userData?.name || 'User',
                    email: userData?.email || email,
                });
            } else {
                throw new Error('Invalid MFA code');
            }
        } catch (error: any) {
            console.error('MFA verification error:', error);
            
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);

            if (newAttempts >= 3) {
                setIsLocked(true);
                Alert.alert(
                    'Too Many Attempts',
                    'Your account has been temporarily locked due to multiple failed attempts.',
                    [{ text: 'OK' }]
                );
            } else {
                Alert.alert(
                    'Verification Failed',
                    error.message || 'Invalid MFA code. Please try again.'
                );
                setMfaCode('');
                inputRefs.current[0]?.focus();
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendCode = async () => {
        try {
            setIsLoading(true);
            setCanResend(false);
            setTimeLeft(300);
            setMfaCode('');
            startTimer();

            // Simulate resending code
            await new Promise(resolve => setTimeout(resolve, 1000));

            Alert.alert('Code Sent', 'A new verification code has been sent to your email.');
            inputRefs.current[0]?.focus();
        } catch (error) {
            console.error('Resend code error:', error);
            Alert.alert('Error', 'Failed to resend code. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleChangeMethod = (method: 'email' | 'sms' | 'app') => {
        setMfaMethod(method);
        setMfaCode('');
        setAttempts(0);
        setIsLocked(false);
        inputRefs.current[0]?.focus();
    };

    const getMethodDisplayName = (method: string) => {
        switch (method) {
            case 'email':
                return 'Email';
            case 'sms':
                return 'SMS';
            case 'app':
                return 'Authenticator App';
            default:
                return 'Email';
        }
    };

    const getMethodIcon = (method: string) => {
        switch (method) {
            case 'email':
                return '📧';
            case 'sms':
                return '📱';
            case 'app':
                return '🔐';
            default:
                return '📧';
        }
    };

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>
                    
                    <View style={styles.logoContainer}>
                        <Text style={styles.mfaIcon}>🔐</Text>
                    </View>
                    
                    <Text style={styles.title}>Two-Factor Authentication</Text>
                    <Text style={styles.subtitle}>
                        Enter the 6-digit code sent to your {getMethodDisplayName(mfaMethod).toLowerCase()}
                    </Text>
                </View>

                {/* MFA Method Selection */}
                <View style={styles.methodSelection}>
                    <Text style={styles.methodTitle}>Verification Method</Text>
                    <View style={styles.methodButtons}>
                        {(['email', 'sms', 'app'] as const).map((method) => (
                            <TouchableOpacity
                                key={method}
                                style={[
                                    styles.methodButton,
                                    mfaMethod === method && styles.methodButtonActive,
                                ]}
                                onPress={() => handleChangeMethod(method)}
                            >
                                <Text style={styles.methodIcon}>{getMethodIcon(method)}</Text>
                                <Text style={[
                                    styles.methodText,
                                    mfaMethod === method && styles.methodTextActive,
                                ]}>
                                    {getMethodDisplayName(method)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* MFA Code Input */}
                <View style={styles.codeInputContainer}>
                    <Text style={styles.codeInputTitle}>Enter Verification Code</Text>
                    <View style={styles.codeInputs}>
                        {Array.from({ length: 6 }, (_, index) => (
                            <TextInput
                                key={index}
                                ref={(ref) => (inputRefs.current[index] = ref)}
                                style={[
                                    styles.codeInput,
                                    mfaCode[index] && styles.codeInputFilled,
                                ]}
                                value={mfaCode[index] || ''}
                                onChangeText={(text) => handleMfaCodeChange(text, index)}
                                onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                                keyboardType="numeric"
                                maxLength={1}
                                selectTextOnFocus
                                editable={!isLoading && !isLocked}
                            />
                        ))}
                    </View>
                </View>

                {/* Timer and Resend */}
                <View style={styles.timerContainer}>
                    {timeLeft > 0 ? (
                        <Text style={styles.timerText}>
                            Code expires in {formatTime(timeLeft)}
                        </Text>
                    ) : (
                        <TouchableOpacity
                            style={styles.resendButton}
                            onPress={handleResendCode}
                            disabled={isLoading}
                        >
                            <Text style={styles.resendButtonText}>Resend Code</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Attempts Counter */}
                {attempts > 0 && !isLocked && (
                    <View style={styles.attemptsContainer}>
                        <Text style={styles.attemptsText}>
                            Failed attempts: {attempts}/3
                        </Text>
                    </View>
                )}

                {/* Verify Button */}
                <TouchableOpacity
                    style={[
                        styles.verifyButton,
                        (isLoading || isLocked || mfaCode.length !== 6) && styles.verifyButtonDisabled,
                    ]}
                    onPress={handleVerifyMFA}
                    disabled={isLoading || isLocked || mfaCode.length !== 6}
                >
                    {isLoading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator color="#fff" size="small" />
                            <Text style={styles.verifyButtonText}>Verifying...</Text>
                        </View>
                    ) : (
                        <Text style={styles.verifyButtonText}>
                            {isLocked ? 'Account Locked' : 'Verify Code'}
                        </Text>
                    )}
                </TouchableOpacity>

                {/* Security Info */}
                <View style={styles.securityInfo}>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>🛡️</Text>
                        <Text style={styles.securityText}>Enhanced security protection</Text>
                    </View>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>⏰</Text>
                        <Text style={styles.securityText}>Code expires in 5 minutes</Text>
                    </View>
                    <View style={styles.securityItem}>
                        <Text style={styles.securityIcon}>🔒</Text>
                        <Text style={styles.securityText}>Your account is protected</Text>
                    </View>
                </View>

                {/* Alternative Options */}
                <View style={styles.alternativeOptions}>
                    <TouchableOpacity
                        style={styles.alternativeButton}
                        onPress={onSkipMFA}
                    >
                        <Text style={styles.alternativeButtonText}>
                            Skip MFA (Less Secure)
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Demo Code Hint */}
                <View style={styles.demoHint}>
                    <Text style={styles.demoHintText}>
                        Demo: Use code 123456
                    </Text>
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
    mfaIcon: {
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
    methodSelection: {
        marginBottom: 30,
    },
    methodTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
    },
    methodButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    methodButton: {
        flex: 1,
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginHorizontal: 4,
        borderWidth: 1,
        borderColor: '#333',
    },
    methodButtonActive: {
        borderColor: '#2196F3',
        backgroundColor: '#1a2e3a',
    },
    methodIcon: {
        fontSize: 24,
        marginBottom: 8,
    },
    methodText: {
        color: '#999',
        fontSize: 14,
        fontWeight: '500',
    },
    methodTextActive: {
        color: '#2196F3',
    },
    codeInputContainer: {
        marginBottom: 30,
    },
    codeInputTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
        textAlign: 'center',
    },
    codeInputs: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    codeInput: {
        width: 50,
        height: 60,
        backgroundColor: '#1a1a1a',
        borderWidth: 2,
        borderColor: '#333',
        borderRadius: 12,
        textAlign: 'center',
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff',
    },
    codeInputFilled: {
        borderColor: '#2196F3',
        backgroundColor: '#1a2e3a',
    },
    timerContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    timerText: {
        color: '#ff9800',
        fontSize: 16,
        fontWeight: '500',
    },
    resendButton: {
        backgroundColor: '#2196F3',
        borderRadius: 12,
        paddingHorizontal: 24,
        paddingVertical: 12,
    },
    resendButtonText: {
        color: '#fff',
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
    verifyButton: {
        backgroundColor: '#2196F3',
        borderRadius: 16,
        paddingVertical: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        shadowColor: '#2196F3',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    verifyButtonDisabled: {
        opacity: 0.5,
        backgroundColor: '#666',
    },
    verifyButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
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
        marginBottom: 20,
    },
    alternativeButton: {
        paddingVertical: 12,
    },
    alternativeButtonText: {
        color: '#666',
        fontSize: 16,
        fontWeight: '500',
    },
    demoHint: {
        backgroundColor: '#1a1a1a',
        borderRadius: 8,
        padding: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#333',
    },
    demoHintText: {
        color: '#ff9800',
        fontSize: 14,
        fontWeight: '500',
    },
});
