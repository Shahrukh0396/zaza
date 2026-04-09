import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    ActivityIndicator,
    TextInput,
    Dimensions,
} from 'react-native';
import authService from '../services/auth.service';

interface FaceUnlockSetupScreenProps {
    onSetupComplete: () => void;
    onBack: () => void;
}

const { width, height } = Dimensions.get('window');

export const FaceUnlockSetupScreen: React.FC<FaceUnlockSetupScreenProps> = ({
    onSetupComplete,
    onBack,
}) => {
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [step, setStep] = useState<'password' | 'capture' | 'validation' | 'complete'>('password');
    const [faceImage, setFaceImage] = useState<string>('');
    const [validationResult, setValidationResult] = useState<any>(null);
    const [captureAttempts, setCaptureAttempts] = useState(0);

    const handlePasswordSubmit = async () => {
        if (!password.trim()) {
            Alert.alert('Error', 'Please enter your password');
            return;
        }

        setStep('capture');
    };

    const handleFaceCapture = async () => {
        try {
            setIsLoading(true);
            
            // Simulate face capture - in a real app, you would use a camera library
            // For now, we'll simulate the capture process
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // Simulate captured face image (base64 encoded)
            const simulatedFaceImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=';
            
            setFaceImage(simulatedFaceImage);
            setStep('validation');
            
            // Validate the face image
            await validateFaceImage(simulatedFaceImage);
            
        } catch (error) {
            console.error('Face capture error:', error);
            Alert.alert('Capture Failed', 'Failed to capture face image. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const validateFaceImage = async (image: string) => {
        try {
            const result = await authService.validateFaceImage(image);
            setValidationResult(result);
            
            if (!result.isValid) {
                Alert.alert(
                    'Face Validation Failed',
                    `Please try again. Issues: ${result.issues.join(', ')}`
                );
                return false;
            }
            
            return true;
        } catch (error) {
            console.error('Face validation error:', error);
            Alert.alert('Validation Failed', 'Failed to validate face image. Please try again.');
            return false;
        }
    };

    const handleSetupComplete = async () => {
        try {
            setIsLoading(true);

            // Setup face unlock with backend
            const response = await authService.setupFaceUnlock({
                faceImage: faceImage,
                password: password,
            });

            if (response.success) {
                setStep('complete');
            } else {
                throw new Error('Failed to setup face unlock');
            }
        } catch (error: any) {
            console.error('Face unlock setup error:', error);
            Alert.alert(
                'Setup Failed',
                error.message || 'Failed to setup face unlock. Please try again.'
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
                    Enter your current password to enable face unlock authentication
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

    const renderCaptureStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.stepHeader}>
                <Text style={styles.faceIcon}>👤</Text>
                <Text style={styles.stepTitle}>Face Registration</Text>
                <Text style={styles.stepDescription}>
                    Position your face within the frame and ensure good lighting
                </Text>
            </View>

            {/* Face Capture Area */}
            <View style={styles.faceCaptureArea}>
                <View style={styles.faceFrame}>
                    <View style={styles.faceGuidelines}>
                        <View style={styles.guideline} />
                        <View style={styles.guideline} />
                        <View style={styles.guideline} />
                        <View style={styles.guideline} />
                    </View>
                    <Text style={styles.faceCaptureText}>
                        {isLoading ? 'Capturing...' : 'Position your face here'}
                    </Text>
                </View>
            </View>

            {/* Instructions */}
            <View style={styles.instructionsContainer}>
                <Text style={styles.instructionsTitle}>Instructions:</Text>
                <View style={styles.instructionItem}>
                    <Text style={styles.instructionIcon}>💡</Text>
                    <Text style={styles.instructionText}>Ensure good lighting</Text>
                </View>
                <View style={styles.instructionItem}>
                    <Text style={styles.instructionIcon}>👁️</Text>
                    <Text style={styles.instructionText}>Look directly at the camera</Text>
                </View>
                <View style={styles.instructionItem}>
                    <Text style={styles.instructionIcon}>😊</Text>
                    <Text style={styles.instructionText}>Keep a neutral expression</Text>
                </View>
                <View style={styles.instructionItem}>
                    <Text style={styles.instructionIcon}>📱</Text>
                    <Text style={styles.instructionText}>Hold the device steady</Text>
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                onPress={handleFaceCapture}
                disabled={isLoading}
            >
                {isLoading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator color="#fff" size="small" />
                        <Text style={styles.primaryButtonText}>Capturing...</Text>
                    </View>
                ) : (
                    <Text style={styles.primaryButtonText}>Capture Face</Text>
                )}
            </TouchableOpacity>
        </View>
    );

    const renderValidationStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.stepHeader}>
                <Text style={styles.validationIcon}>🔍</Text>
                <Text style={styles.stepTitle}>Face Validation</Text>
                <Text style={styles.stepDescription}>
                    Validating your face image for security and quality
                </Text>
            </View>

            {/* Validation Results */}
            {validationResult && (
                <View style={styles.validationContainer}>
                    <View style={styles.validationItem}>
                        <Text style={styles.validationLabel}>Quality:</Text>
                        <Text style={[
                            styles.validationValue,
                            validationResult.isValid ? styles.validationSuccess : styles.validationError
                        ]}>
                            {validationResult.isValid ? '✓ Good' : '✗ Poor'}
                        </Text>
                    </View>
                    
                    {validationResult.confidence && (
                        <View style={styles.validationItem}>
                            <Text style={styles.validationLabel}>Confidence:</Text>
                            <Text style={styles.validationValue}>
                                {Math.round(validationResult.confidence * 100)}%
                            </Text>
                        </View>
                    )}

                    {validationResult.issues && validationResult.issues.length > 0 && (
                        <View style={styles.issuesContainer}>
                            <Text style={styles.issuesTitle}>Issues found:</Text>
                            {validationResult.issues.map((issue: string, index: number) => (
                                <Text key={index} style={styles.issueText}>• {issue}</Text>
                            ))}
                        </View>
                    )}
                </View>
            )}

            <TouchableOpacity
                style={[
                    styles.primaryButton,
                    (isLoading || !validationResult?.isValid) && styles.primaryButtonDisabled,
                ]}
                onPress={handleSetupComplete}
                disabled={isLoading || !validationResult?.isValid}
            >
                {isLoading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator color="#fff" size="small" />
                        <Text style={styles.primaryButtonText}>Setting up...</Text>
                    </View>
                ) : (
                    <Text style={styles.primaryButtonText}>Complete Setup</Text>
                )}
            </TouchableOpacity>

            {validationResult && !validationResult.isValid && (
                <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => setStep('capture')}
                >
                    <Text style={styles.secondaryButtonText}>Retry Capture</Text>
                </TouchableOpacity>
            )}
        </View>
    );

    const renderCompleteStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.completeContainer}>
                <Text style={styles.successIcon}>✅</Text>
                <Text style={styles.completeTitle}>Face Unlock Setup Complete!</Text>
                <Text style={styles.completeDescription}>
                    Your face has been successfully registered for secure authentication. 
                    You can now use face unlock for quick and secure access to your account.
                </Text>
            </View>

            <View style={styles.nextStepsContainer}>
                <Text style={styles.nextStepsTitle}>What's next?</Text>
                <View style={styles.nextStepItem}>
                    <Text style={styles.nextStepIcon}>👤</Text>
                    <Text style={styles.nextStepText}>Use face unlock for quick login</Text>
                </View>
                <View style={styles.nextStepItem}>
                    <Text style={styles.nextStepIcon}>⚙️</Text>
                    <Text style={styles.nextStepText}>Manage your authentication methods in settings</Text>
                </View>
                <View style={styles.nextStepItem}>
                    <Text style={styles.nextStepIcon}>🔒</Text>
                    <Text style={styles.nextStepText}>Your face data is encrypted and secure</Text>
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

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← Back</Text>
                    </TouchableOpacity>
                    <Text style={styles.title}>Face Unlock Setup</Text>
                    <View style={styles.progressContainer}>
                        <View style={[styles.progressDot, step !== 'password' && styles.progressDotActive]} />
                        <View style={[styles.progressLine, step !== 'password' && styles.progressLineActive]} />
                        <View style={[styles.progressDot, step === 'validation' && styles.progressDotActive]} />
                        <View style={[styles.progressLine, step === 'complete' && styles.progressLineActive]} />
                        <View style={[styles.progressDot, step === 'complete' && styles.progressDotActive]} />
                    </View>
                </View>

                {/* Step Content */}
                {step === 'password' && renderPasswordStep()}
                {step === 'capture' && renderCaptureStep()}
                {step === 'validation' && renderValidationStep()}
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
        width: 30,
        height: 2,
        backgroundColor: '#333',
        marginHorizontal: 6,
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
    faceIcon: {
        fontSize: 64,
        marginBottom: 20,
    },
    validationIcon: {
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
    secondaryButton: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#333',
    },
    secondaryButtonText: {
        color: '#2196F3',
        fontSize: 16,
        fontWeight: '500',
    },
    faceCaptureArea: {
        alignItems: 'center',
        marginBottom: 30,
    },
    faceFrame: {
        width: width * 0.7,
        height: width * 0.7,
        borderRadius: width * 0.35,
        borderWidth: 3,
        borderColor: '#2196F3',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1a1a1a',
        position: 'relative',
    },
    faceGuidelines: {
        position: 'absolute',
        width: '100%',
        height: '100%',
    },
    guideline: {
        position: 'absolute',
        backgroundColor: '#2196F3',
        opacity: 0.3,
    },
    faceCaptureText: {
        color: '#999',
        fontSize: 16,
        textAlign: 'center',
        marginTop: 20,
    },
    instructionsContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: '#333',
    },
    instructionsTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 16,
    },
    instructionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    instructionIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    instructionText: {
        fontSize: 16,
        color: '#999',
        flex: 1,
    },
    validationContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 20,
        marginBottom: 30,
        borderWidth: 1,
        borderColor: '#333',
    },
    validationItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    validationLabel: {
        fontSize: 16,
        color: '#999',
    },
    validationValue: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    validationSuccess: {
        color: '#4CAF50',
    },
    validationError: {
        color: '#f44336',
    },
    issuesContainer: {
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#333',
    },
    issuesTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#f44336',
        marginBottom: 8,
    },
    issueText: {
        fontSize: 14,
        color: '#999',
        marginBottom: 4,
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
