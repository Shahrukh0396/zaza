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
} from 'react-native';

interface UserData {
    name: string;
    email: string;
}

interface HomeScreenProps {
    onStartCall: (roomId: string, userName: string) => void;
    onStartAudioCall?: () => void;
    onStartBroadcast?: (targetUserId: string) => void;
    onViewBroadcasts?: () => void;
    onShowFriends?: () => void;
    onShowFriendsForCall?: () => void;
    onShowFriendsForBroadcast?: () => void;
    userData: UserData | null;
    onLogout: () => void;
    onShowSecuritySettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
    onStartCall,
    onStartAudioCall,
    onStartBroadcast,
    onViewBroadcasts,
    onShowFriends,
    onShowFriendsForCall,
    onShowFriendsForBroadcast,
    userData,
    onLogout,
    onShowSecuritySettings
}) => {
    const [roomId, setRoomId] = useState('');
    const [userName, setUserName] = useState(userData?.name || '');

    React.useEffect(() => {
        console.log(userData, "data");
    }, [])

    const handleJoinRoom = () => {
        if (roomId.trim() && userName.trim()) {
            onStartCall(roomId.trim(), userName.trim());
        }
    };

    const handleCreateRoom = () => {
        if (userName.trim()) {
            // Generate a random room ID
            const newRoomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            onStartCall(newRoomId, userName.trim());
        }
    };

    const handleStartAudioCall = () => {
        // Navigate to friend selection screen
        onStartAudioCall?.();
    };

    const isJoinDisabled = !roomId.trim() || !userName.trim();
    const isCreateDisabled = !userName.trim();

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.content}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.userInfo}>
                            <Text style={styles.welcomeText}>Welcome back,</Text>
                            <Text style={styles.userName}>{userData?.name}</Text>
                            <View style={styles.userActions}>
                                <TouchableOpacity style={styles.settingsButton} onPress={onShowSecuritySettings}>
                                    <Text style={styles.settingsText}>⚙️</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
                                    <Text style={styles.logoutText}>Logout</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <Text style={styles.title}>📞 Video Call</Text>
                        <Text style={styles.subtitle}>
                            Connect with anyone, anywhere
                        </Text>
                    </View>

                    {/* Input Section */}
                    <View style={styles.inputSection}>
                        <Text style={styles.label}>Your Name</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter your name"
                            placeholderTextColor="#999"
                            value={userName}
                            onChangeText={setUserName}
                            autoCapitalize="words"
                            returnKeyType="next"
                        />

                        <Text style={styles.label}>Room ID (Optional)</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter room ID to join"
                            placeholderTextColor="#999"
                            value={roomId}
                            onChangeText={(text) => setRoomId(text.toUpperCase())}
                            autoCapitalize="characters"
                            returnKeyType="done"
                            onSubmitEditing={handleJoinRoom}
                        />
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.buttonSection}>
                        <TouchableOpacity
                            style={[
                                styles.button,
                                styles.joinButton,
                                isJoinDisabled && styles.buttonDisabled,
                            ]}
                            onPress={handleJoinRoom}
                            disabled={isJoinDisabled}
                        >
                            <Text style={styles.buttonText}>Join Room</Text>
                        </TouchableOpacity>

                        <View style={styles.divider}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>OR</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        <TouchableOpacity
                            style={[
                                styles.button,
                                styles.createButton,
                                isCreateDisabled && styles.buttonDisabled,
                            ]}
                            onPress={handleCreateRoom}
                            disabled={isCreateDisabled}
                        >
                            <Text style={styles.buttonText}>Create New Room</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Audio Call Button */}
                    {onStartAudioCall && (
                        <View style={styles.buttonSection}>
                            <TouchableOpacity
                                style={[styles.button, styles.audioCallButton]}
                                onPress={handleStartAudioCall}
                            >
                                <Text style={styles.buttonText}>🎤 Audio Call</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Friends & Communication Section */}
                    {onShowFriends && (
                        <>
                            <View style={styles.divider}>
                                <View style={styles.dividerLine} />
                                <Text style={styles.dividerText}>FRIENDS</Text>
                                <View style={styles.dividerLine} />
                            </View>

                            <View style={styles.friendsSection}>
                                <TouchableOpacity
                                    style={[styles.button, styles.friendsButton]}
                                    onPress={onShowFriends}
                                >
                                    <Text style={styles.buttonText}>👥 My Friends</Text>
                                </TouchableOpacity>

                                {onShowFriendsForCall && (
                                    <TouchableOpacity
                                        style={[styles.button, styles.videoCallButton]}
                                        onPress={onShowFriendsForCall}
                                    >
                                        <Text style={styles.buttonText}>📞 Call a Friend</Text>
                                    </TouchableOpacity>
                                )}

                                {onShowFriendsForBroadcast && (
                                    <TouchableOpacity
                                        style={[styles.button, styles.broadcastButton]}
                                        onPress={onShowFriendsForBroadcast}
                                    >
                                        <Text style={styles.buttonText}>📡 Broadcast to Friend</Text>
                                    </TouchableOpacity>
                                )}

                                {onViewBroadcasts && (
                                    <TouchableOpacity
                                        style={[styles.button, styles.viewBroadcastsButton]}
                                        onPress={onViewBroadcasts}
                                    >
                                        <Text style={styles.buttonText}>📺 Active Broadcasts</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </>
                    )}

                    {/* Info Section */}
                    <View style={styles.infoSection}>
                        <Text style={styles.infoText}>
                            💡 Tip: Share the room ID with others to join the same call
                        </Text>
                        {onShowFriends && (
                            <Text style={styles.infoText}>
                                👥 Add friends to easily call them and send broadcasts
                            </Text>
                        )}
                    </View>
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
    header: {
        alignItems: 'center',
        marginBottom: 50,
    },
    userInfo: {
        alignItems: 'center',
        marginBottom: 20,
    },
    welcomeText: {
        fontSize: 16,
        color: '#999',
        marginBottom: 4,
    },
    userName: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 8,
    },
    logoutButton: {
        backgroundColor: '#333',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    logoutText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    userActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    settingsButton: {
        backgroundColor: '#333',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
    },
    settingsText: {
        fontSize: 16,
    },
    title: {
        fontSize: 48,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: '#999',
        textAlign: 'center',
    },
    inputSection: {
        marginBottom: 30,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
        marginBottom: 8,
        marginTop: 16,
    },
    input: {
        backgroundColor: '#1a1a1a',
        borderWidth: 2,
        borderColor: '#333',
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        color: '#fff',
        fontWeight: '500',
    },
    buttonSection: {
        marginBottom: 30,
    },
    button: {
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    joinButton: {
        backgroundColor: '#2196F3',
        marginBottom: 20,
    },
    createButton: {
        backgroundColor: '#4CAF50',
        marginTop: 20,
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 10,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#333',
    },
    dividerText: {
        color: '#666',
        paddingHorizontal: 16,
        fontSize: 14,
        fontWeight: '600',
    },
    infoSection: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#333',
    },
    infoText: {
        color: '#999',
        fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
        marginVertical: 4,
    },
    friendsSection: {
        marginBottom: 30,
    },
    friendsButton: {
        backgroundColor: '#9C27B0',
        marginTop: 12,
    },
    videoCallButton: {
        backgroundColor: '#2196F3',
        marginTop: 12,
    },
    broadcastButton: {
        backgroundColor: '#FF5722',
        marginTop: 12,
    },
    viewBroadcastsButton: {
        backgroundColor: '#673AB7',
        marginTop: 12,
    },
    audioCallButton: {
        backgroundColor: '#FF9800',
        marginTop: 12,
    },
});

