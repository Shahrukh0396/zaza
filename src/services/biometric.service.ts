import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface BiometricInfo {
    available: boolean;
    biometryType?: BiometryTypes;
    error?: string;
}

export interface StoredCredentials {
    email: string;
    name: string;
    biometricData: string;
}

class BiometricService {
    private rnBiometrics: ReactNativeBiometrics;

    constructor() {
        this.rnBiometrics = new ReactNativeBiometrics();
    }

    // Check if biometric authentication is available
    async isAvailable(): Promise<BiometricInfo> {
        try {
            const { available, biometryType, error } = await this.rnBiometrics.isSensorAvailable();
            
            return {
                available,
                biometryType,
                error,
            };
        } catch (error) {
            console.error('Error checking biometric availability:', error);
            return {
                available: false,
                error: 'Failed to check biometric availability',
            };
        }
    }

    // Create biometric keys
    async createKeys(): Promise<{ publicKey: string; privateKey: string } | null> {
        try {
            const { publicKey } = await this.rnBiometrics.createKeys();
            
            if (publicKey) {
                return {
                    publicKey,
                    privateKey: 'stored_in_secure_enclave', // Private key is stored in secure enclave
                };
            }
            
            return null;
        } catch (error) {
            console.error('Error creating biometric keys:', error);
            return null;
        }
    }

    // Authenticate with biometric
    async authenticate(promptMessage: string = 'Authenticate with biometric'): Promise<{ success: boolean; signature?: string; error?: string }> {
        try {
            const { success, signature, error } = await this.rnBiometrics.createSignature({
                promptMessage,
                payload: 'biometric_auth_payload',
            });

            return {
                success,
                signature,
                error,
            };
        } catch (error) {
            console.error('Error during biometric authentication:', error);
            return {
                success: false,
                error: 'Biometric authentication failed',
            };
        }
    }

    // Store credentials for quick biometric login
    async storeCredentials(email: string, name: string, biometricData: string): Promise<boolean> {
        try {
            const credentials: StoredCredentials = {
                email,
                name,
                biometricData,
            };
            
            await AsyncStorage.setItem('biometric_credentials', JSON.stringify(credentials));
            return true;
        } catch (error) {
            console.error('Error storing biometric credentials:', error);
            return false;
        }
    }

    // Get stored credentials
    async getStoredCredentials(): Promise<StoredCredentials | null> {
        try {
            const stored = await AsyncStorage.getItem('biometric_credentials');
            if (stored) {
                return JSON.parse(stored);
            }
            return null;
        } catch (error) {
            console.error('Error getting stored biometric credentials:', error);
            return null;
        }
    }

    // Clear stored credentials
    async clearStoredCredentials(): Promise<boolean> {
        try {
            await AsyncStorage.removeItem('biometric_credentials');
            return true;
        } catch (error) {
            console.error('Error clearing biometric credentials:', error);
            return false;
        }
    }

    // Delete biometric keys
    async deleteKeys(): Promise<boolean> {
        try {
            await this.rnBiometrics.deleteKeys();
            return true;
        } catch (error) {
            console.error('Error deleting biometric keys:', error);
            return false;
        }
    }

    // Check if keys exist
    async keysExist(): Promise<boolean> {
        try {
            const { keysExist } = await this.rnBiometrics.biometricKeysExist();
            return keysExist;
        } catch (error) {
            console.error('Error checking if biometric keys exist:', error);
            return false;
        }
    }

    // Get biometric type display name
    getBiometricTypeDisplayName(biometryType?: BiometryTypes): string {
        switch (biometryType) {
            case BiometryTypes.TouchID:
                return 'Touch ID';
            case BiometryTypes.FaceID:
                return 'Face ID';
            case BiometryTypes.Biometrics:
                return 'Biometric';
            default:
                return 'Biometric';
        }
    }

    // Get biometric icon
    getBiometricIcon(biometryType?: BiometryTypes): string {
        switch (biometryType) {
            case BiometryTypes.TouchID:
                return '👆';
            case BiometryTypes.FaceID:
                return '👤';
            case BiometryTypes.Biometrics:
                return '🔐';
            default:
                return '🔐';
        }
    }
}

// Export singleton instance
export const BiometricAuth = new BiometricService();
export default BiometricAuth;
