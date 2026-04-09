import React from 'react';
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
    ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import authService, { RegisterRequest } from '../services/auth.service';

interface AuthScreenProps {
    onAuthSuccess: (userData: { name: string; email: string }) => void;
    onShowPasswordRecovery: () => void;
}

interface AuthScreenState {
    isLogin: boolean;
    name: string;
    email: string;
    password: string;
    isLoading: boolean;
}

export class AuthScreen extends React.Component<AuthScreenProps, AuthScreenState> {
    constructor(props: AuthScreenProps) {
        super(props);
        this.state = {
            isLogin: false,
            name: '',
            email: '',
            password: '',
            isLoading: false,
        };
    }

    handleAuth = async () => {
        const { name, email, password, isLogin } = this.state;

        if (!name.trim() || !email.trim() || !password.trim()) {
            Alert.alert('Error', 'Please fill in all fields');
            return;
        }

        this.setState({ isLoading: true });

        try {
            if (isLogin) {
                // Login with backend - device info is now handled internally by authService
                const response = await authService.login({
                    email: email.trim(),
                    password: password,
                });

                this.props.onAuthSuccess({
                    name: response.user.firstName || response.user.username,
                    email: response.user.email
                });
            } else {
                // Register with backend
                const registerData: RegisterRequest = {
                    email: email.trim(),
                    username: name.trim(),
                    password: password,
                    firstName: name.trim(),
                };

                const response = await authService.register(registerData);

                this.props.onAuthSuccess({
                    name: response.user.firstName || response.user.username,
                    email: response.user.email
                });
            }
        } catch (error: any) {
            // Error handling is now done in authService
            console.error('Authentication error:', error);
        } finally {
            this.setState({ isLoading: false });
        }
    };

    toggleMode = () => {
        this.setState({
            isLogin: !this.state.isLogin,
            name: '',
            email: '',
            password: '',
        });
    };

    render() {
        const { isLogin, name, email, password, isLoading } = this.state;
        const { onShowPasswordRecovery } = this.props;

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
                        {/* Header */}
                        <View style={styles.header}>
                            <View style={styles.logoContainer}>
                                <Text style={styles.logo}>🔐</Text>
                            </View>
                            <Text style={styles.title}>
                                {isLogin ? 'Welcome Back' : 'Create Account'}
                            </Text>
                            <Text style={styles.subtitle}>
                                {isLogin
                                    ? 'Sign in to continue to your secure video calls'
                                    : 'Join our secure video calling platform'
                                }
                            </Text>
                        </View>

                        {/* Form Section */}
                        <View style={styles.formSection}>
                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>Full Name</Text>
                                <View style={styles.inputContainer}>
                                    <Text style={styles.inputIcon}>👤</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter your full name"
                                        placeholderTextColor="#666"
                                        value={name}
                                        onChangeText={(text) => this.setState({ name: text })}
                                        autoCapitalize="words"
                                        returnKeyType="next"
                                    />
                                </View>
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
                                        onChangeText={(text) => this.setState({ email: text })}
                                        keyboardType="email-address"
                                        autoCapitalize="none"
                                        returnKeyType="next"
                                    />
                                </View>
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>Password</Text>
                                <View style={styles.inputContainer}>
                                    <Text style={styles.inputIcon}>🔒</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter your password"
                                        placeholderTextColor="#666"
                                        value={password}
                                        onChangeText={(text) => this.setState({ password: text })}
                                        secureTextEntry
                                        returnKeyType="done"
                                        onSubmitEditing={this.handleAuth}
                                    />
                                </View>
                            </View>
                        </View>

                        {/* Action Buttons */}
                        <View style={styles.buttonSection}>
                            <TouchableOpacity
                                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                                onPress={this.handleAuth}
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <View style={styles.loadingContainer}>
                                        <ActivityIndicator color="#fff" size="small" />
                                        <Text style={styles.primaryButtonText}>
                                            {isLogin ? 'Signing In...' : 'Creating Account...'}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text style={styles.primaryButtonText}>
                                        {isLogin ? 'Sign In' : 'Create Account'}
                                    </Text>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.secondaryButton}
                                onPress={this.toggleMode}
                            >
                                <Text style={styles.secondaryButtonText}>
                                    {isLogin
                                        ? "Don't have an account? Sign Up"
                                        : 'Already have an account? Sign In'
                                    }
                                </Text>
                            </TouchableOpacity>

                            {isLogin && (
                                <TouchableOpacity
                                    style={styles.forgotPasswordButton}
                                    onPress={onShowPasswordRecovery}
                                >
                                    <Text style={styles.forgotPasswordText}>
                                        Forgot Password?
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Security Features */}
                        <View style={styles.securitySection}>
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
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        );
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        minHeight: 800,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 40,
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
        fontSize: 32,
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
    formSection: {
        marginBottom: 30,
    },
    inputGroup: {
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
    buttonSection: {
        marginBottom: 30,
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
        paddingVertical: 12,
        alignItems: 'center',
    },
    secondaryButtonText: {
        color: '#666',
        fontSize: 16,
        fontWeight: '500',
    },
    forgotPasswordButton: {
        paddingVertical: 8,
        alignItems: 'center',
        marginTop: 8,
    },
    forgotPasswordText: {
        color: '#2196F3',
        fontSize: 14,
        fontWeight: '500',
    },
    securitySection: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#333',
    },
    securityItem: {
        alignItems: 'center',
        flex: 1,
    },
    securityIcon: {
        fontSize: 20,
        marginBottom: 4,
    },
    securityText: {
        color: '#999',
        fontSize: 12,
        textAlign: 'center',
        fontWeight: '500',
    },
});