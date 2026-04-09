import React, { useEffect, useState, useCallback, useRef } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { Alert, View, StyleSheet, Text, ActivityIndicator } from "react-native";
import {
    AuthMethodsScreen,
    AuthScreen,
    BiometricSetupScreen,
    BiometricLoginScreen,
    FaceUnlockSetupScreen,
    FaceUnlockLoginScreen,
    MFAScreen,
    AuthSettingsScreen,
    PasswordRecoveryScreen,
    SecuritySettingsScreen,
    HomeScreen,
    FriendsListScreen,
    AddFriendScreen,
    BroadcastScreen,
    ReceiveBroadcastScreen,
    IncomingCallScreen,
    VideoCall,
    AudioCallScreen,
} from "../screens";
import { IncomingBroadcastData } from '../services/broadcast.service';
import { createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import authService from '../services/auth.service';
import broadcastService from '../services/broadcast.service';
import signalingService from '../services/signaling.service';
import backgroundService from '../services/background.service';
import webRTCConfigService from '../services/webrtc-config.service';
import { Friend } from '../services/friends.service';
import { API_CONFIG } from '../config/api.config';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface UserData {
    name: string;
    email: string;
    _id?: string;
    id?: string;
}

interface IncomingCallConfig {
    callId: string;
    callerId: string;
    callerName: string;
    callerEmail: string;
    callType: string;
    roomId: string;
}

type PendingAuthData = { email: string; password: string; userData?: UserData };

type RootStackParamList = {
    AuthMethods: undefined;
    Auth: undefined;
    BiometricSetup: undefined;
    BiometricLogin: undefined;
    FaceUnlockSetup: undefined;
    FaceUnlockLogin: undefined;
    MFA: undefined;
    AuthSettings: undefined;
    PasswordRecovery: undefined;
    SecuritySettings: undefined;
    Home: undefined;
    Friends: undefined;
    FriendsForCall: undefined;
    FriendsForAudioCall: undefined;
    FriendsForBroadcast: undefined;
    AddFriend: undefined;
    Broadcast: { targetUserId: string; targetUsername?: string };
    ReceiveBroadcast: { broadcastData: IncomingBroadcastData };
    IncomingCall: IncomingCallConfig;
    VideoCall: { roomId: string; userId: string; userName: string };
    AudioCall: { roomId: string; userId: string; userName: string };
};

const navigationRef = createNavigationContainerRef<RootStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();


const Navigation: React.FC = () => {
    const [userData, setUserData] = useState<UserData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [pendingAuthData, setPendingAuthData] = useState<PendingAuthData | null>(null);
    const [isBroadcastServiceReady, setIsBroadcastServiceReady] = useState(false);
    const [isSignalingServiceReady, setIsSignalingServiceReady] = useState(false);
    const [navigationReady, setNavigationReady] = useState(false);
    const currentRouteNameRef = useRef<keyof RootStackParamList | undefined>('AuthMethods');
    const pendingNavigationActions = useRef<(() => void)[]>([]);

    const flushPendingNavigationActions = useCallback(() => {
        if (!navigationRef.isReady()) {
            return;
        }
        pendingNavigationActions.current.forEach(action => action());
        pendingNavigationActions.current = [];
    }, []);

    useEffect(() => {
        if (navigationReady) {
            flushPendingNavigationActions();
        }
    }, [navigationReady, flushPendingNavigationActions]);

    const runAfterNavigationReady = useCallback(
        (action: () => void) => {
            if (navigationRef.isReady()) {
                action();
            } else {
                pendingNavigationActions.current.push(action);
            }
        },
        []
    );

    const navigate = useCallback(
        <T extends keyof RootStackParamList>(name: T, params?: RootStackParamList[T]) => {
            runAfterNavigationReady(() => {
                if (typeof params !== 'undefined') {
                    navigationRef.navigate(name as any, params as any);
                } else {
                    navigationRef.navigate(name as any);
                }
            });
        },
        [runAfterNavigationReady]
    );

    const resetTo = useCallback(
        <T extends keyof RootStackParamList>(name: T, params?: RootStackParamList[T]) => {
            runAfterNavigationReady(() => {
                const route = (typeof params !== 'undefined'
                    ? { name, params }
                    : { name }) as any;

                navigationRef.reset({
                    index: 0,
                    routes: [route],
                });
            });
        },
        [runAfterNavigationReady]
    );

    const goBack = useCallback(() => {
        runAfterNavigationReady(() => {
            if (navigationRef.canGoBack()) {
                navigationRef.goBack();
            }
        });
    }, [runAfterNavigationReady]);

    const refreshUserProfile = useCallback(async () => {
        try {
            const profile = await authService.getProfile();
            if (profile) {
                const normalizedUser: UserData = {
                    name:
                        profile.firstName?.trim() ||
                        profile.username?.trim() ||
                        profile.email?.split('@')[0] ||
                        'User',
                    email: profile.email,
                    _id: (profile as any)._id?.toString?.() || (profile as any).id,
                    id: (profile as any)._id?.toString?.() || (profile as any).id,
                };
                setUserData(normalizedUser);
                return normalizedUser;
            }
        } catch (error) {
            console.log('Failed to refresh user profile:', error);
        }
        return null;
    }, []);
    const checkAuthStatus = useCallback(async () => {
        try {
            const user = await authService.initializeSession();
            if (user) {
                const normalizedUser: UserData = {
                    name: user.firstName || user.username,
                    email: user.email,
                    _id: (user as any)._id || (user as any).id,
                    id: (user as any)._id || (user as any).id,
                };
                setUserData(normalizedUser);
                resetTo('Home');
                await refreshUserProfile();
            } else {
                setUserData(null);
                resetTo('AuthMethods');
            }
        } catch (error) {
            console.log('Error checking auth status:', error);
            setUserData(null);
            resetTo('AuthMethods');
        } finally {
            setIsLoading(false);
        }
    }, [resetTo, refreshUserProfile]);

    useEffect(() => {
        checkAuthStatus();
    }, [checkAuthStatus]);

    const initializeEnhancedServices = async () => {
        try {
            console.log('🚀 Initializing enhanced services...');

            await backgroundService.initialize();

            webRTCConfigService.updateNetworkConditions({
                connectionType: 'wifi',
                effectiveType: '4g',
                downlink: 10,
                rtt: 50,
            });

            console.log('Enhanced services initialized');
        } catch (error) {
            console.error('❌ Error initializing enhanced services:', error);
        }
    };

    const initializeBroadcastService = async () => {
        try {
            const accessToken = await AsyncStorage.getItem('accessToken');

            if (accessToken) {
                await broadcastService.connect(API_CONFIG.BASE_URL, accessToken);
                setIsBroadcastServiceReady(true);

                broadcastService.onIncomingBroadcast = (data: IncomingBroadcastData) => {
                    Alert.alert(
                        '📡 Incoming Broadcast',
                        `${data.broadcasterUsername} is broadcasting to you!`,
                        [
                            { text: 'Ignore', style: 'cancel' },
                            {
                                text: 'Watch',
                                onPress: () => {
                                    navigate('ReceiveBroadcast', { broadcastData: data });
                                },
                            },
                        ]
                    );
                };

                console.log('Broadcast service initialized');
            }
        } catch (error) {
            console.error('❌ Failed to initialize broadcast service:', error);
        }
    };

    useEffect(() => {
        if (userData && !isBroadcastServiceReady) {
            initializeBroadcastService();
        }
        if (userData && !isSignalingServiceReady) {
            initializeSignalingService();
        }
        if (userData) {
            initializeEnhancedServices();
        }
    }, [userData, isBroadcastServiceReady, isSignalingServiceReady]);
    const handleAuthSuccess = useCallback(
        (user: UserData) => {
            setPendingAuthData(null);
            setUserData({
                ...user,
                _id: user._id || user.id,
                id: user._id || user.id,
            });
            resetTo('Home');
            refreshUserProfile();
        },
        [resetTo, refreshUserProfile]
    );

    const handleLogout = async () => {
        try {
            teardownRealtimeServices();

            backgroundService.cleanup();

            await authService.logout();
            setUserData(null);
            setPendingAuthData(null);
            resetTo('AuthMethods');
        } catch (error) {
            console.log('Error logging out:', error);
            setUserData(null);
            setPendingAuthData(null);
            resetTo('AuthMethods');
        }
    };

    const handleShowPasswordRecovery = () => {
        navigate('PasswordRecovery');
    };

    const handleShowSecuritySettings = () => {
        navigate('SecuritySettings');
    };

    const handleBackToAuth = () => {
        resetTo('AuthMethods');
    };

    const handleStartCall = (roomId: string, userName: string, userDatabaseId?: string) => {
        const fallbackId = `${userName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
        const resolvedUserId =
            userDatabaseId ||
            userData?.id ||
            userData?._id ||
            fallbackId;

        console.log('🎬 Starting call with userId:', resolvedUserId, 'roomId:', roomId);

        navigate('VideoCall', {
            roomId,
            userId: String(resolvedUserId),
            userName,
        });
    };

    const handleStartAudioCall = (roomId: string, userName: string, userDatabaseId?: string) => {
        const fallbackId = `${userName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
        const resolvedUserId =
            userDatabaseId ||
            userData?.id ||
            userData?._id ||
            fallbackId;

        console.log('🎤 Starting audio call with userId:', resolvedUserId, 'roomId:', roomId);

        navigate('AudioCall', {
            roomId,
            userId: String(resolvedUserId),
            userName,
        });
    };

    const teardownRealtimeServices = useCallback(() => {
        if (isBroadcastServiceReady) {
            broadcastService.disconnect();
            setIsBroadcastServiceReady(false);
        }
        if (isSignalingServiceReady) {
            signalingService.disconnect();
            setIsSignalingServiceReady(false);
        }
    }, [isBroadcastServiceReady, isSignalingServiceReady]);

    const handleEndCall = () => {
        teardownRealtimeServices();
        resetTo('Home');
    };

    const initializeSignalingService = async () => {
        try {
            const SERVER_URL = API_CONFIG.BASE_URL;
            const accessToken = await AsyncStorage.getItem('accessToken');

            signalingService.connect(
                SERVER_URL,
                accessToken || undefined,
                async () => {
                    console.log('Signaling service connected');

                    // Verify signaling service is working correctly
                    const isHealthy = await signalingService.verifyServiceHealth();
                    if (!isHealthy) {
                        console.error('⚠️ Signaling service health check failed, but continuing with initialization');
                    }

                    setIsSignalingServiceReady(true);

                    signalingService.onIncomingCall((data) => {
                        console.log('Incoming call received:', data);

                        if (
                            currentRouteNameRef.current !== 'VideoCall' &&
                            currentRouteNameRef.current !== 'IncomingCall'
                        ) {
                            navigate('IncomingCall', {
                                callId: data.callId,
                                callerId: data.callerId,
                                callerName: data.callerUsername || 'Unknown',
                                callerEmail: data.callerEmail,
                                callType: data.callType,
                                roomId: data.roomId,
                            });
                        }
                    });

                    signalingService.onCallAccepted((data) => {
                        console.log('Call accepted by:', data.userId);
                        Alert.alert('Call Accepted', 'The other user accepted your call!');
                    });

                    signalingService.onCallRejected((data) => {
                        console.log('Call rejected by:', data.userId);
                        Alert.alert('Call Declined', 'The other user declined your call.');

                        if (currentRouteNameRef.current === 'VideoCall') {
                            handleEndCall();
                        }
                    });

                    signalingService.onCallEnded(() => {
                        console.log('Call ended by remote');
                        handleEndCall();
                    });
                },
                (error) => {
                    console.error('Signaling service connection error:', error);
                }
            );
        } catch (error) {
            console.error('Failed to initialize signaling service:', error);
        }
    };

    const handleStartBroadcast = (targetUserId: string) => {
        if (!isBroadcastServiceReady) {
            Alert.alert('Not Ready', 'Broadcast service is initializing. Please try again.');
            return;
        }

        navigate('Broadcast', {
            targetUserId,
            targetUsername: 'User',
        });
    };

    const handleViewBroadcasts = async () => {
        if (!isBroadcastServiceReady) {
            Alert.alert('Not Ready', 'Broadcast service is initializing. Please try again.');
            return;
        }

        try {
            const broadcasts = await broadcastService.getActiveBroadcasts();

            if (broadcasts.incoming.length === 0 && broadcasts.outgoing.length === 0) {
                Alert.alert('No Broadcasts', 'There are no active broadcasts at the moment.');
                return;
            }

            let message = '';

            if (broadcasts.incoming.length > 0) {
                message += `Incoming: ${broadcasts.incoming.length}\n`;
            }

            if (broadcasts.outgoing.length > 0) {
                message += `Outgoing: ${broadcasts.outgoing.length}`;
            }

            Alert.alert('Active Broadcasts', message || 'No active broadcasts');
        } catch (error) {
            console.error('❌ Error fetching broadcasts:', error);
            Alert.alert('Error', 'Failed to fetch broadcasts');
        }
    };

    const handleEndBroadcast = () => {
        resetTo('Home');
    };

    const handleLeaveBroadcast = () => {
        resetTo('Home');
    };

    const handleShowFriends = () => {
        navigate('Friends');
    };

    const handleShowFriendsForCall = () => {
        navigate('FriendsForCall');
    };

    const handleShowFriendsForAudioCall = () => {
        navigate('FriendsForAudioCall');
    };

    const handleShowFriendsForBroadcast = () => {
        navigate('FriendsForBroadcast');
    };

    const handleAddFriend = () => {
        navigate('AddFriend');
    };

    const handleStartCallWithFriend = (friend: Friend) => {
        const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
        const userName = userData?.name || 'User';
        const myUserId = userData?.id || userData?._id;

        if (isSignalingServiceReady) {
            signalingService.initiateCall(
                friend._id,
                roomId,
                userName,
                'video',
                (response: any) => {
                    console.log('Call initiation response:', response);

                    if (response?.success) {
                        handleStartCall(roomId, userName, myUserId);
                        Alert.alert('Calling...', `Calling ${friend.username || friend.email}...`);
                    } else {
                        Alert.alert('Call Failed', response?.message || 'Failed to initiate call');
                    }
                }
            );
        } else {
            Alert.alert('Not Ready', 'Call service is initializing. Please try again.');
        }
    };

    const handleStartAudioCallWithFriend = (friend: Friend) => {
        const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
        const userName = userData?.name || 'User';
        const myUserId = userData?.id || userData?._id;

        if (isSignalingServiceReady) {
            signalingService.initiateCall(
                friend._id,
                roomId,
                userName,
                'audio',
                (response: any) => {
                    console.log('Audio call initiation response:', response);

                    if (response?.success) {
                        handleStartAudioCall(roomId, userName, myUserId);
                        Alert.alert('Calling...', `Audio calling ${friend.username || friend.email}...`);
                    } else {
                        Alert.alert('Call Failed', response?.message || 'Failed to initiate audio call');
                    }
                }
            );
        } else {
            Alert.alert('Not Ready', 'Call service is initializing.', [{ text: 'try again', onPress: () => { } }]);
        }
    };

    const handleStartBroadcastToFriend = (friend: Friend) => {
        if (!isBroadcastServiceReady) {
            Alert.alert('Not Ready', 'Broadcast service is initializing. Please try again.');
            return;
        }

        navigate('Broadcast', {
            targetUserId: friend._id,
            targetUsername: friend.username || friend.email,
        });
    };

    const handleEmailPasswordAuth = () => {
        navigate('Auth');
    };

    const handleBiometricAuth = () => {
        navigate('BiometricLogin');
    };

    const handleFaceUnlockAuth = () => {
        navigate('FaceUnlockLogin');
    };

    const handleMFAAuth = () => {
        if (pendingAuthData) {
            navigate('MFA');
        } else {
            navigate('Auth');
        }
    };

    const handleShowAuthSettings = () => {
        navigate('AuthSettings');
    };

    const handleSetupBiometric = () => {
        navigate('BiometricSetup');
    };

    const handleSetupFaceUnlock = () => {
        navigate('FaceUnlockSetup');
    };

    const handleChangePassword = () => {
        Alert.alert('Change Password', 'Password change functionality can be implemented here');
    };

    const handleSkipMFA = () => {
        if (pendingAuthData && pendingAuthData.userData) {
            handleAuthSuccess(pendingAuthData.userData);
            setPendingAuthData(null);
        }
    };

    const handleFallbackToPassword = () => {
        navigate('Auth');
    };

    const handleRejectCall = (config: IncomingCallConfig) => {
        if (isSignalingServiceReady) {
            const { callId, callerId, roomId } = config;

            console.log('Rejecting call:', { callId, callerId, roomId });

            signalingService.rejectCall(callerId, roomId, callId, () => {
                teardownRealtimeServices();
                resetTo('Home');
            });
        } else {
            teardownRealtimeServices();
            resetTo('Home');
        }
    };

    const handleAcceptCall = (config: IncomingCallConfig) => {
        if (!isSignalingServiceReady) {
            Alert.alert('Not Ready', 'Signaling service is still initializing. Please try again.');
            return;
        }

        const { callerId, roomId, callId } = config;
        const userId = userData?.id || userData?._id || 'unknown_user';
        const userName = userData?.name || 'User';

        signalingService.acceptCall(callerId, roomId, callId, (response: any) => {
            if (response?.success) {
                navigate('VideoCall', {
                    roomId,
                    userId: String(userId),
                    userName,
                });
            } else {
                Alert.alert('Call Accept Failed', response?.message || 'Unable to accept the call.');
            }
        });
    };

    const shutdownBroadcastService = useCallback(() => {
        if (isBroadcastServiceReady) {
            broadcastService.disconnect();
            setIsBroadcastServiceReady(false);
        }
    }, [isBroadcastServiceReady]);

    if (isLoading) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <View style={styles.loadingContent}>
                    <Text style={styles.loadingLogo}>🔐</Text>
                    <Text style={styles.loadingTitle}>Blowner</Text>
                    <Text style={styles.loadingSubtitle}>Checking auth and services...</Text>
                    <ActivityIndicator size="large" color="#2196F3" style={styles.loadingSpinner} />
                </View>
            </View>
        );
    }

    return (
        <NavigationContainer
            ref={navigationRef}
            onReady={() => {
                setNavigationReady(true);
                currentRouteNameRef.current = navigationRef.getCurrentRoute()?.name as keyof RootStackParamList;
                flushPendingNavigationActions();
            }}
            onStateChange={() => {
                currentRouteNameRef.current = navigationRef.getCurrentRoute()?.name as keyof RootStackParamList;
            }}
        >
            <Stack.Navigator initialRouteName="AuthMethods" screenOptions={{ headerShown: false }}>
                <Stack.Screen name="AuthMethods">
                    {() => (
                        <AuthMethodsScreen
                            onEmailPasswordAuth={handleEmailPasswordAuth}
                            onBiometricAuth={handleBiometricAuth}
                            onFaceUnlockAuth={handleFaceUnlockAuth}
                            onMFAAuth={handleMFAAuth}
                            onAuthSuccess={handleAuthSuccess}
                            onShowAuthSettings={handleShowAuthSettings}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="Auth">
                    {() => (
                        <AuthScreen
                            onAuthSuccess={(user) => {
                                setPendingAuthData({
                                    email: user.email,
                                    password: 'stored',
                                    userData: user,
                                });
                                navigate('MFA');
                            }}
                            onShowPasswordRecovery={handleShowPasswordRecovery}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="BiometricSetup">
                    {() => (
                        <BiometricSetupScreen
                            onSetupComplete={goBack}
                            onBack={goBack}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="BiometricLogin">
                    {() => (
                        <BiometricLoginScreen
                            onAuthSuccess={handleAuthSuccess}
                            onBack={handleBackToAuth}
                            onFallbackToPassword={handleFallbackToPassword}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="FaceUnlockSetup">
                    {() => (
                        <FaceUnlockSetupScreen
                            onSetupComplete={goBack}
                            onBack={goBack}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="FaceUnlockLogin">
                    {() => (
                        <FaceUnlockLoginScreen
                            onAuthSuccess={handleAuthSuccess}
                            onBack={handleBackToAuth}
                            onFallbackToPassword={handleFallbackToPassword}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="MFA">
                    {() =>
                        pendingAuthData ? (
                            <MFAScreen
                                onAuthSuccess={handleAuthSuccess}
                                onBack={goBack}
                                onSkipMFA={handleSkipMFA}
                                email={pendingAuthData.email}
                                password={pendingAuthData.password}
                                userData={pendingAuthData.userData}
                            />
                        ) : (
                            <View style={styles.container} />
                        )
                    }
                </Stack.Screen>
                <Stack.Screen name="AuthSettings">
                    {() => (
                        <AuthSettingsScreen
                            onBack={goBack}
                            onSetupBiometric={handleSetupBiometric}
                            onSetupFaceUnlock={handleSetupFaceUnlock}
                            onChangePassword={handleChangePassword}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="PasswordRecovery">
                    {() => (
                        <PasswordRecoveryScreen
                            onBack={goBack}
                            onSuccess={goBack}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="SecuritySettings">
                    {() =>
                        userData ? (
                            <SecuritySettingsScreen
                                onBack={goBack}
                                userData={userData}
                            />
                        ) : (
                            <View style={styles.container} />
                        )
                    }
                </Stack.Screen>
                <Stack.Screen name="Home">
                    {() => (
                        <HomeScreen
                            onStartCall={handleStartCall}
                            onStartAudioCall={handleShowFriendsForAudioCall}
                            onStartBroadcast={isBroadcastServiceReady ? handleStartBroadcast : undefined}
                            onViewBroadcasts={isBroadcastServiceReady ? handleViewBroadcasts : undefined}
                            onShowFriends={handleShowFriends}
                            onShowFriendsForCall={handleShowFriendsForCall}
                            onShowFriendsForBroadcast={isBroadcastServiceReady ? handleShowFriendsForBroadcast : undefined}
                            userData={userData}
                            onLogout={handleLogout}
                            onShowSecuritySettings={handleShowSecuritySettings}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="Friends">
                    {() => (
                        <FriendsListScreen
                            onStartCall={handleStartCallWithFriend}
                            onStartAudioCall={handleStartAudioCallWithFriend}
                            onStartBroadcast={handleStartBroadcastToFriend}
                            onAddFriend={handleAddFriend}
                            onBack={goBack}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="FriendsForCall">
                    {() => (
                        <FriendsListScreen
                            onStartCall={handleStartCallWithFriend}
                            onStartAudioCall={handleStartAudioCallWithFriend}
                            onAddFriend={handleAddFriend}
                            onBack={goBack}
                            route={{ params: { actionType: 'call' } } as any}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="FriendsForAudioCall">
                    {() => (
                        <FriendsListScreen
                            onStartAudioCall={handleStartAudioCallWithFriend}
                            onAddFriend={handleAddFriend}
                            onBack={goBack}
                            route={{ params: { actionType: 'audioCall' } } as any}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="FriendsForBroadcast">
                    {() => (
                        <FriendsListScreen
                            onStartBroadcast={handleStartBroadcastToFriend}
                            onAddFriend={handleAddFriend}
                            onBack={goBack}
                            route={{ params: { actionType: 'broadcast' } } as any}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="AddFriend">
                    {() => (
                        <AddFriendScreen
                            onBack={goBack}
                            onFriendAdded={() => {
                                Alert.alert('Success', 'Friend request sent!', [
                                    { text: 'OK', onPress: goBack },
                                ]);
                            }}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="Broadcast">
                    {({ route }) => (
                        <BroadcastScreen
                            targetUserId={route.params.targetUserId}
                            targetUsername={route.params.targetUsername}
                            onEnd={handleEndBroadcast}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="ReceiveBroadcast">
                    {({ route }) => (
                        <ReceiveBroadcastScreen
                            broadcastData={route.params.broadcastData}
                            onLeave={handleLeaveBroadcast}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="IncomingCall">
                    {({ route }) => (
                        <IncomingCallScreen
                            callerName={route.params.callerName}
                            callerId={route.params.callerId}
                            roomId={route.params.roomId}
                            callType={route.params.callType}
                            callerEmail={route.params.callerEmail}
                            onAccept={() => handleAcceptCall(route.params)}
                            onReject={() => handleRejectCall(route.params)}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="VideoCall">
                    {({ route }) => (
                        <VideoCall
                            roomId={route.params.roomId}
                            userId={route.params.userId}
                            onLeave={handleEndCall}
                        />
                    )}
                </Stack.Screen>
                <Stack.Screen name="AudioCall">
                    {({ route }) => (
                        <AudioCallScreen
                            roomId={route.params.roomId}
                            userId={route.params.userId}
                            onLeave={handleEndCall}
                        />
                    )}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>
    );
}

export default Navigation;

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#0a0a0a',
    },
    loadingContent: {
        alignItems: 'center',
    },
    loadingLogo: {
        fontSize: 60,
        marginBottom: 20,
    },
    loadingTitle: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 8,
    },
    loadingSubtitle: {
        fontSize: 16,
        color: '#999',
        marginBottom: 40,
    },
    loadingSpinner: {
        marginTop: 20,
    },
});
