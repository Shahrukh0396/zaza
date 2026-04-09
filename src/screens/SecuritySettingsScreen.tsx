import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    Switch,
    Animated,
} from 'react-native';
import ReactNativeBiometrics from 'react-native-biometrics';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SecuritySettingsScreenProps {
    onBack: () => void;
    userData: { name: string; email: string };
}

export const SecuritySettingsScreen: React.FC<SecuritySettingsScreenProps> = ({ onBack, userData }) => {
    const [biometricEnabled, setBiometricEnabled] = useState(false);
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [biometricType, setBiometricType] = useState<string>('');
    const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
    const [sessionTimeout, setSessionTimeout] = useState(30); // minutes
    const [isLoading, setIsLoading] = useState(false);
    
    // Animation values
    const fadeAnim = new Animated.Value(0);
    const slideAnim = new Animated.Value(50);

    useEffect(() => {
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

        loadSecuritySettings();
        checkBiometricAvailability();
    }, []);

    const loadSecuritySettings = async () => {
        try {
            const storedUserData = await AsyncStorage.getItem('userData');
            if (storedUserData) {
                const userData = JSON.parse(storedUserData);
                setBiometricEnabled(userData.biometricEnabled || false);
                setTwoFactorEnabled(userData.twoFactorEnabled || false);
                setSessionTimeout(userData.sessionTimeout || 30);
            }
        } catch (error) {
            console.log('Error loading security settings:', error);
        }
    };

    const checkBiometricAvailability = async () => {
        try {
            const rnBiometrics = new ReactNativeBiometrics();
            const { available, biometryType } = await rnBiometrics.isSensorAvailable();
            
            if (available) {
                setBiometricAvailable(true);
                setBiometricType(biometryType || '');
            }
        } catch (error) {
            console.log('Biometric check failed:', error);
        }
    };

    const handleBiometricToggle = async (enabled: boolean) => {
        if (!biometricAvailable) {
            Alert.alert('Not Available', 'Biometric authentication is not available on this device');
            return;
        }

        if (enabled) {
            // Test biometric authentication
            try {
                setIsLoading(true);
                const rnBiometrics = new ReactNativeBiometrics();
                
                const { success } = await rnBiometrics.simplePrompt({
                    promptMessage: 'Enable biometric authentication',
                    cancelButtonText: 'Cancel',
                });

                if (success) {
                    setBiometricEnabled(true);
                    await saveSecuritySettings({ biometricEnabled: true });
                    Alert.alert('Success', 'Biometric authentication enabled');
                }
            } catch (error) {
                Alert.alert('Error', 'Failed to enable biometric authentication');
            } finally {
                setIsLoading(false);
            }
        } else {
            setBiometricEnabled(false);
            await saveSecuritySettings({ biometricEnabled: false });
            Alert.alert('Disabled', 'Biometric authentication disabled');
        }
    };

    const handleTwoFactorToggle = async (enabled: boolean) => {
        if (enabled) {
            Alert.alert(
                'Two-Factor Authentication',
                'Two-factor authentication will be implemented in a future update.',
                [{ text: 'OK' }]
            );
        } else {
            setTwoFactorEnabled(false);
            await saveSecuritySettings({ twoFactorEnabled: false });
        }
    };

    const handleSessionTimeoutChange = (timeout: number) => {
        setSessionTimeout(timeout);
        saveSecuritySettings({ sessionTimeout: timeout });
    };

    const saveSecuritySettings = async (settings: any) => {
        try {
            const storedUserData = await AsyncStorage.getItem('userData');
            if (storedUserData) {
                const userData = JSON.parse(storedUserData);
                const updatedData = { ...userData, ...settings };
                await AsyncStorage.setItem('userData', JSON.stringify(updatedData));
            }
        } catch (error) {
            console.log('Error saving security settings:', error);
        }
    };

    const handleChangePassword = () => {
        Alert.alert(
            'Change Password',
            'Password change functionality will be implemented in a future update.',
            [{ text: 'OK' }]
        );
    };

    const handleExportData = () => {
        Alert.alert(
            'Export Data',
            'Data export functionality will be implemented in a future update.',
            [{ text: 'OK' }]
        );
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            'Delete Account',
            'Are you sure you want to delete your account? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                { 
                    text: 'Delete', 
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(
                            'Account Deletion',
                            'Account deletion will be implemented in a future update.',
                            [{ text: 'OK' }]
                        );
                    }
                }
            ]
        );
    };

    const getBiometricIcon = () => {
        switch (biometricType) {
            case 'FaceID':
                return '👤';
            case 'TouchID':
                return '👆';
            case 'Biometrics':
                return '🔐';
            default:
                return '🔒';
        }
    };

    const getBiometricText = () => {
        switch (biometricType) {
            case 'FaceID':
                return 'Face ID';
            case 'TouchID':
                return 'Touch ID';
            case 'Biometrics':
                return 'Biometric';
            default:
                return 'Biometric';
        }
    };

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View
                    style={[
                        styles.content,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideAnim }],
                        },
                    ]}
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <TouchableOpacity style={styles.backButton} onPress={onBack}>
                            <Text style={styles.backButtonText}>← Back</Text>
                        </TouchableOpacity>
                        <Text style={styles.title}>Security Settings</Text>
                        <Text style={styles.subtitle}>
                            Manage your account security and privacy
                        </Text>
                    </View>

                    {/* Authentication Section */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Authentication</Text>
                        
                        {/* Biometric Authentication */}
                        <View style={styles.settingItem}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>
                                        {getBiometricIcon()}
                                    </Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={styles.settingTitle}>
                                        {getBiometricText()} Authentication
                                    </Text>
                                    <Text style={styles.settingDescription}>
                                        {biometricAvailable 
                                            ? 'Use biometric authentication for faster login'
                                            : 'Biometric authentication not available on this device'
                                        }
                                    </Text>
                                </View>
                            </View>
                            <Switch
                                value={biometricEnabled}
                                onValueChange={handleBiometricToggle}
                                disabled={!biometricAvailable || isLoading}
                                trackColor={{ false: '#333', true: '#2196F3' }}
                                thumbColor={biometricEnabled ? '#fff' : '#f4f3f4'}
                            />
                        </View>

                        {/* Two-Factor Authentication */}
                        <View style={styles.settingItem}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>🔐</Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={styles.settingTitle}>
                                        Two-Factor Authentication
                                    </Text>
                                    <Text style={styles.settingDescription}>
                                        Add an extra layer of security to your account
                                    </Text>
                                </View>
                            </View>
                            <Switch
                                value={twoFactorEnabled}
                                onValueChange={handleTwoFactorToggle}
                                trackColor={{ false: '#333', true: '#2196F3' }}
                                thumbColor={twoFactorEnabled ? '#fff' : '#f4f3f4'}
                            />
                        </View>

                        {/* Change Password */}
                        <TouchableOpacity style={styles.settingItem} onPress={handleChangePassword}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>🔑</Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={styles.settingTitle}>Change Password</Text>
                                    <Text style={styles.settingDescription}>
                                        Update your account password
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.arrow}>→</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Privacy Section */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Privacy</Text>
                        
                        {/* Session Timeout */}
                        <View style={styles.settingItem}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>⏰</Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={styles.settingTitle}>Session Timeout</Text>
                                    <Text style={styles.settingDescription}>
                                        Auto-logout after {sessionTimeout} minutes of inactivity
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.timeoutSelector}>
                                {[15, 30, 60, 120].map((time) => (
                                    <TouchableOpacity
                                        key={time}
                                        style={[
                                            styles.timeoutOption,
                                            sessionTimeout === time && styles.timeoutOptionActive
                                        ]}
                                        onPress={() => handleSessionTimeoutChange(time)}
                                    >
                                        <Text style={[
                                            styles.timeoutOptionText,
                                            sessionTimeout === time && styles.timeoutOptionTextActive
                                        ]}>
                                            {time}m
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>

                    {/* Data Management Section */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Data Management</Text>
                        
                        {/* Export Data */}
                        <TouchableOpacity style={styles.settingItem} onPress={handleExportData}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>📤</Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={styles.settingTitle}>Export Data</Text>
                                    <Text style={styles.settingDescription}>
                                        Download a copy of your account data
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.arrow}>→</Text>
                        </TouchableOpacity>

                        {/* Delete Account */}
                        <TouchableOpacity style={styles.settingItem} onPress={handleDeleteAccount}>
                            <View style={styles.settingInfo}>
                                <View style={styles.settingIcon}>
                                    <Text style={styles.settingIconText}>🗑️</Text>
                                </View>
                                <View style={styles.settingDetails}>
                                    <Text style={[styles.settingTitle, styles.dangerText]}>
                                        Delete Account
                                    </Text>
                                    <Text style={styles.settingDescription}>
                                        Permanently delete your account and all data
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.arrow}>→</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Security Status */}
                    <View style={styles.securityStatus}>
                        <Text style={styles.securityStatusTitle}>Security Status</Text>
                        <View style={styles.securityStatusItem}>
                            <Text style={styles.securityStatusIcon}>🛡️</Text>
                            <Text style={styles.securityStatusText}>
                                {biometricEnabled ? 'High' : 'Standard'} Security Level
                            </Text>
                        </View>
                        <Text style={styles.securityStatusDescription}>
                            {biometricEnabled 
                                ? 'Your account is protected with biometric authentication'
                                : 'Enable biometric authentication for enhanced security'
                            }
                        </Text>
                    </View>
                </Animated.View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    scrollContent: {
        flexGrow: 1,
    },
    content: {
        flex: 1,
        paddingHorizontal: 24,
        paddingVertical: 40,
    },
    header: {
        marginBottom: 40,
    },
    backButton: {
        alignSelf: 'flex-start',
        marginBottom: 20,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    backButtonText: {
        color: '#2196F3',
        fontSize: 16,
        fontWeight: '600',
    },
    title: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: '#999',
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
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#333',
    },
    settingInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    settingIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#2a2a2a',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    settingIconText: {
        fontSize: 18,
    },
    settingDetails: {
        flex: 1,
    },
    settingTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
        marginBottom: 4,
    },
    settingDescription: {
        fontSize: 14,
        color: '#999',
        lineHeight: 18,
    },
    arrow: {
        fontSize: 18,
        color: '#666',
        marginLeft: 12,
    },
    timeoutSelector: {
        flexDirection: 'row',
        gap: 8,
    },
    timeoutOption: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: '#333',
    },
    timeoutOptionActive: {
        backgroundColor: '#2196F3',
    },
    timeoutOptionText: {
        fontSize: 12,
        color: '#999',
        fontWeight: '600',
    },
    timeoutOptionTextActive: {
        color: '#fff',
    },
    dangerText: {
        color: '#ff4444',
    },
    securityStatus: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 20,
        borderWidth: 1,
        borderColor: '#333',
        alignItems: 'center',
    },
    securityStatusTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 12,
    },
    securityStatusItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    securityStatusIcon: {
        fontSize: 20,
        marginRight: 8,
    },
    securityStatusText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
    },
    securityStatusDescription: {
        fontSize: 14,
        color: '#999',
        textAlign: 'center',
        lineHeight: 20,
    },
});
