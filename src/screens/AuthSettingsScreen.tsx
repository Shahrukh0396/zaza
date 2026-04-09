import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    ActivityIndicator,
    Switch,
} from 'react-native';
import authService, { AuthMethods } from '../services/auth.service';
import { BiometricAuth } from '../services/biometric.service';

interface AuthSettingsScreenProps {
    onBack: () => void;
    onSetupBiometric: () => void;
    onSetupFaceUnlock: () => void;
    onChangePassword: () => void;
}

export const AuthSettingsScreen: React.FC<AuthSettingsScreenProps> = ({
    onBack,
    onSetupBiometric,
    onSetupFaceUnlock,
    onChangePassword,
}) => {
    const [availableMethods, setAvailableMethods] = useState<AuthMethods>({
        password: true,
        biometric: false,
        faceUnlock: false,
    });
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [biometricType, setBiometricType] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        loadAuthSettings();
    }, []);

    const loadAuthSettings = async () => {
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
            console.error('Error loading auth settings:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleToggleBiometric = async (enabled: boolean) => {
        if (enabled) {
            onSetupBiometric();
        } else {
            Alert.alert(
                'Disable Biometric Authentication',
                'Are you sure you want to disable biometric authentication? You will need to use your password for login.',
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Disable',
                        style: 'destructive',
                        onPress: async () => {
                            try {
                                setIsUpdating(true);
                                await BiometricAuth.deleteKeys();
                                await BiometricAuth.clearStoredCredentials();
                                setAvailableMethods(prev => ({ ...prev, biometric: false }));
                                Alert.alert('Success', 'Biometric authentication has been disabled.');
                            } catch (error) {
                                console.error('Error disabling biometric:', error);
                                Alert.alert('Error', 'Failed to disable biometric authentication.');
                            } finally {
                                setIsUpdating(false);
                            }
                        },
                    },
                ]
            );
        }
    };

    const handleToggleFaceUnlock = async (enabled: boolean) => {
        if (enabled) {
            onSetupFaceUnlock();
        } else {
            Alert.alert(
                'Disable Face Unlock',
                'Are you sure you want to disable face unlock? You will need to use your password for login.',
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Disable',
                        style: 'destructive',
                        onPress: async () => {
                            try {
                                setIsUpdating(true);
                                // In a real app, you would call the backend to disable face unlock
                                setAvailableMethods(prev => ({ ...prev, faceUnlock: false }));
                                Alert.alert('Success', 'Face unlock has been disabled.');
                            } catch (error) {
                                console.error('Error disabling face unlock:', error);
                                Alert.alert('Error', 'Failed to disable face unlock.');
                            } finally {
                                setIsUpdating(false);
                            }
                        },
                    },
                ]
            );
        }
    };

    const handleDeleteAllBiometricData = () => {
        Alert.alert(
            'Delete All Biometric Data',
            'This will permanently delete all stored biometric data and disable biometric authentication. This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete All',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setIsUpdating(true);
                            await BiometricAuth.deleteKeys();
                            await BiometricAuth.clearStoredCredentials();
                            setAvailableMethods(prev => ({ 
                                ...prev, 
                                biometric: false,
                                faceUnlock: false 
                            }));
                            Alert.alert('Success', 'All biometric data has been deleted.');
                        } catch (error) {
                            console.error('Error deleting biometric data:', error);
                            Alert.alert('Error', 'Failed to delete biometric data.');
                        } finally {
                            setIsUpdating(false);
                        }
                    },
                },
            ]
        );
    };

    const renderSettingItem = (
        icon: string,
        title: string,
        description: string,
        value: boolean,
        onToggle: (enabled: boolean) => void,
        available: boolean = true,
        isSetup: boolean = false
    ) => (
        <View style={[styles.settingItem, !available && styles.settingItemDisabled]}>
            <View style={styles.settingContent}>
                <Text style={styles.settingIcon}>{icon}</Text>
                <View style={styles.settingInfo}>
                    <Text style={[styles.settingTitle, !available && styles.disabledText]}>
                        {title}
                    </Text>
                    <Text style={[styles.settingDescription, !available && styles.disabledText]}>
                        {description}
                    </Text>
                </View>
            </View>
            <View style={styles.settingAction}>
                {isSetup ? (
                    <TouchableOpacity
                        style={styles.setupButton}
                        onPress={() => onToggle(true)}
                        disabled={!available || isUpdating}
                    >
                        <Text style={styles.setupButtonText}>Setup</Text>
                    </TouchableOpacity>
                ) : (
                    <Switch
                        value={value}
                        onValueChange={onToggle}
                        disabled={!available || isUpdating}
                        trackColor={{ false: '#333', true: '#2196F3' }}
                        thumbColor={value ? '#fff' : '#999'}
                    />
                )}
            </View>
        </View>
    );

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#2196F3" />
                <Text style={styles.loadingText}>Loading authentication settings...</Text>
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
                    <Text style={styles.title}>Authentication Settings</Text>
                    <Text style={styles.subtitle}>
                        Manage your authentication methods and security preferences
                    </Text>
                </View>

                {/* Authentication Methods */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Authentication Methods</Text>
                    
                    {renderSettingItem(
                        '📧',
                        'Email & Password',
                        'Traditional email and password authentication',
                        availableMethods.password,
                        () => {}, // Password is always enabled
                        true,
                        false
                    )}

                    {renderSettingItem(
                        '👆',
                        'Biometric Authentication',
                        `Use ${biometricType.toLowerCase()} for secure access`,
                        availableMethods.biometric,
                        handleToggleBiometric,
                        biometricAvailable,
                        !availableMethods.biometric
                    )}

                    {renderSettingItem(
                        '👤',
                        'Face Unlock',
                        'Advanced facial recognition technology',
                        availableMethods.faceUnlock,
                        handleToggleFaceUnlock,
                        true,
                        !availableMethods.faceUnlock
                    )}
                </View>

                {/* Security Options */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Security Options</Text>
                    
                    <TouchableOpacity
                        style={styles.actionItem}
                        onPress={onChangePassword}
                    >
                        <View style={styles.actionContent}>
                            <Text style={styles.actionIcon}>🔒</Text>
                            <View style={styles.actionInfo}>
                                <Text style={styles.actionTitle}>Change Password</Text>
                                <Text style={styles.actionDescription}>
                                    Update your account password
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.actionArrow}>→</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.actionItem}
                        onPress={handleDeleteAllBiometricData}
                    >
                        <View style={styles.actionContent}>
                            <Text style={styles.actionIcon}>🗑️</Text>
                            <View style={styles.actionInfo}>
                                <Text style={styles.actionTitle}>Delete All Biometric Data</Text>
                                <Text style={styles.actionDescription}>
                                    Permanently remove all stored biometric data
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.actionArrow}>→</Text>
                    </TouchableOpacity>
                </View>

                {/* Security Information */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Security Information</Text>
                    
                    <View style={styles.infoCard}>
                        <View style={styles.infoItem}>
                            <Text style={styles.infoIcon}>🛡️</Text>
                            <Text style={styles.infoText}>All authentication methods use end-to-end encryption</Text>
                        </View>
                        <View style={styles.infoItem}>
                            <Text style={styles.infoIcon}>🔐</Text>
                            <Text style={styles.infoText}>Biometric data is stored securely on your device</Text>
                        </View>
                        <View style={styles.infoItem}>
                            <Text style={styles.infoIcon}>👁️</Text>
                            <Text style={styles.infoText}>Face unlock uses advanced AI recognition</Text>
                        </View>
                        <View style={styles.infoItem}>
                            <Text style={styles.infoIcon}>⚡</Text>
                            <Text style={styles.infoText}>Quick authentication for better user experience</Text>
                        </View>
                    </View>
                </View>

                {/* Device Information */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Device Information</Text>
                    
                    <View style={styles.deviceInfo}>
                        <View style={styles.deviceItem}>
                            <Text style={styles.deviceLabel}>Biometric Type:</Text>
                            <Text style={styles.deviceValue}>
                                {biometricAvailable ? BiometricAuth.getBiometricTypeDisplayName(biometricType as any) : 'Not Available'}
                            </Text>
                        </View>
                        <View style={styles.deviceItem}>
                            <Text style={styles.deviceLabel}>Biometric Available:</Text>
                            <Text style={styles.deviceValue}>
                                {biometricAvailable ? 'Yes' : 'No'}
                            </Text>
                        </View>
                        <View style={styles.deviceItem}>
                            <Text style={styles.deviceLabel}>Face Unlock Supported:</Text>
                            <Text style={styles.deviceValue}>Yes</Text>
                        </View>
                    </View>
                </View>

                {/* Help Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Need Help?</Text>
                    
                    <TouchableOpacity style={styles.helpItem}>
                        <View style={styles.helpContent}>
                            <Text style={styles.helpIcon}>❓</Text>
                            <View style={styles.helpInfo}>
                                <Text style={styles.helpTitle}>Authentication FAQ</Text>
                                <Text style={styles.helpDescription}>
                                    Common questions about authentication methods
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.helpArrow}>→</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.helpItem}>
                        <View style={styles.helpContent}>
                            <Text style={styles.helpIcon}>📞</Text>
                            <View style={styles.helpInfo}>
                                <Text style={styles.helpTitle}>Contact Support</Text>
                                <Text style={styles.helpDescription}>
                                    Get help with authentication issues
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.helpArrow}>→</Text>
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
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#333',
    },
    settingItemDisabled: {
        opacity: 0.5,
    },
    settingContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    settingIcon: {
        fontSize: 24,
        marginRight: 16,
    },
    settingInfo: {
        flex: 1,
    },
    settingTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 4,
    },
    settingDescription: {
        fontSize: 14,
        color: '#999',
        lineHeight: 20,
    },
    settingAction: {
        marginLeft: 16,
    },
    setupButton: {
        backgroundColor: '#2196F3',
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    setupButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '500',
    },
    disabledText: {
        color: '#666',
    },
    actionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#333',
    },
    actionContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    actionIcon: {
        fontSize: 24,
        marginRight: 16,
    },
    actionInfo: {
        flex: 1,
    },
    actionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 4,
    },
    actionDescription: {
        fontSize: 14,
        color: '#999',
        lineHeight: 20,
    },
    actionArrow: {
        fontSize: 18,
        color: '#666',
    },
    infoCard: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#333',
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    infoIcon: {
        fontSize: 16,
        marginRight: 12,
    },
    infoText: {
        fontSize: 14,
        color: '#999',
        flex: 1,
        lineHeight: 20,
    },
    deviceInfo: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#333',
    },
    deviceItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    deviceLabel: {
        fontSize: 14,
        color: '#999',
    },
    deviceValue: {
        fontSize: 14,
        color: '#fff',
        fontWeight: '500',
    },
    helpItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#333',
    },
    helpContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    helpIcon: {
        fontSize: 24,
        marginRight: 16,
    },
    helpInfo: {
        flex: 1,
    },
    helpTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 4,
    },
    helpDescription: {
        fontSize: 14,
        color: '#999',
        lineHeight: 20,
    },
    helpArrow: {
        fontSize: 18,
        color: '#666',
    },
});
