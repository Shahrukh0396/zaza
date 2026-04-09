/**
 * Friends List Screen
 * 
 * Shows all friends and allows users to:
 * - View all friends
 * - Start video calls with friends
 * - Start broadcasts to friends
 * - Manage friend requests
 * - Add new friends
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import friendsService, { Friend, FriendRequest } from '../services/friends.service';
import friendsRealtimeService, {
  FriendRequestReceivedData,
  FriendAddedData,
  FriendRemovedData,
  FriendStatusChangedData,
} from '../services/friends-realtime.service';
import { SafeAreaView } from 'react-native-safe-area-context';

interface FriendsListScreenProps {
  onStartCall?: (friend: Friend) => void;
  onStartAudioCall?: (friend: Friend) => void;
  onStartBroadcast?: (friend: Friend) => void;
  onAddFriend?: () => void;
  onBack?: () => void;
  navigation?: any;
  route?: any;
}

export const FriendsListScreen: React.FC<FriendsListScreenProps> = ({
  onStartCall,
  onStartAudioCall,
  onStartBroadcast,
  onAddFriend,
  onBack,
  navigation,
  route,
}) => {
  const params = route?.params || {};
  const actionType = params.actionType || 'select'; // 'select', 'call', 'broadcast'

  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');

  useEffect(() => {
    loadData();
    connectToRealtimeService();

    return () => {
      // Cleanup: disconnect when component unmounts
      disconnectFromRealtimeService();
    };
  }, []);

  // Connect to real-time service for notifications
  const connectToRealtimeService = async () => {
    try {
      const connected = await friendsRealtimeService.connect();
      
      if (connected) {
        console.log('Connected to friends real-time service');
        
        // Set up event handlers
        setupRealtimeEventHandlers();
      }
    } catch (error) {
      console.log('Failed to connect to real-time service:', error);
      // Continue without real-time features
    }
  };

  // Disconnect from real-time service
  const disconnectFromRealtimeService = () => {
    try {
      friendsRealtimeService.disconnect();
      console.log('Disconnected from friends real-time service');
    } catch (error) {
      console.error('Error disconnecting from real-time service:', error);
    }
  };

  // Set up real-time event handlers
  const setupRealtimeEventHandlers = () => {
    // Friend request received
    friendsRealtimeService.onFriendRequestReceived = (data: FriendRequestReceivedData) => {
      Alert.alert(
        'Friend Request',
        `${data.sender.username} sent you a friend request!`,
        [
          { text: 'View', onPress: () => setActiveTab('requests') },
          { text: 'Later', style: 'cancel' },
        ]
      );
      
      // Reload friend requests to show the new one
      loadFriendRequests();
    };

    // Friend added
    friendsRealtimeService.onFriendAdded = (data: FriendAddedData) => {
      Alert.alert(
        'New Friend',
        'You are now friends! 🎉',
        [{ text: 'OK' }]
      );
      
      // Reload friends list
      loadFriends();
    };

    // Friend removed
    friendsRealtimeService.onFriendRemoved = (data: FriendRemovedData) => {
      // Reload friends list
      loadFriends();
    };

    // Friend status changed (online/offline)
    friendsRealtimeService.onFriendStatusChanged = (data: FriendStatusChangedData) => {
      // Update the friend's status in the list
      setFriends(prevFriends =>
        prevFriends.map(friend =>
          friend._id === data.friendId
            ? { ...friend, status: data.isOnline ? 'online' : 'offline' }
            : friend
        )
      );
    };

    // Reconnected
    friendsRealtimeService.onReconnected = () => {
      console.log('Reconnected to friends real-time service');
      // Reload data after reconnection
      loadData();
    };
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      await Promise.all([loadFriends(), loadFriendRequests()]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadFriends = async () => {
    try {
      const response = await friendsService.getFriends();
      setFriends(response.friends);
    } catch (error) {
      console.error('Error loading friends:', error);
    }
  };

  const loadFriendRequests = async () => {
    try {
      const response = await friendsService.getFriendRequests();
      setFriendRequests(response.incoming);
    } catch (error) {
      console.error('Error loading friend requests:', error);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const handleFriendPress = (friend: Friend) => {
    if (actionType === 'call') {
      if (onStartCall) {
        onStartCall(friend);
      }
    } else if (actionType === 'audioCall') {
      if (onStartAudioCall) {
        onStartAudioCall(friend);
      }
    } else if (actionType === 'broadcast') {
      if (onStartBroadcast) {
        onStartBroadcast(friend);
      }
    } else {
      showFriendActions(friend);
    }
  };

  const showFriendActions = (friend: Friend) => {
    const actions = [
      { text: '📞 Video Call', onPress: () => onStartCall?.(friend) },
      { text: '🎤 Audio Call', onPress: () => onStartAudioCall?.(friend) },
      { text: '📡 Broadcast', onPress: () => onStartBroadcast?.(friend) },
      { text: '❌ Remove Friend', onPress: () => handleRemoveFriend(friend), style: 'destructive' },
      { text: 'Cancel', style: 'cancel' },
    ];

    Alert.alert(
      friendsService.getFriendDisplayName(friend),
      friend.email,
      actions as any
    );
  };

  const handleRemoveFriend = async (friend: Friend) => {
    Alert.alert(
      'Remove Friend',
      `Are you sure you want to remove ${friendsService.getFriendDisplayName(friend)} from your friends?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await friendsService.removeFriend(friend._id);
              await loadFriends();
              Alert.alert('Success', 'Friend removed successfully');
            } catch (error) {
              console.error('Error removing friend:', error);
            }
          },
        },
      ]
    );
  };

  const handleAcceptRequest = async (request: FriendRequest) => {
    try {
      await friendsService.acceptFriendRequest(request._id);
      await loadData();
      Alert.alert('Success', `You are now friends with ${friendsService.getFriendDisplayName(request.from)}`);
    } catch (error) {
      console.error('Error accepting friend request:', error);
    }
  };

  const handleRejectRequest = async (request: FriendRequest) => {
    try {
      await friendsService.rejectFriendRequest(request._id);
      await loadFriendRequests();
      Alert.alert('Success', 'Friend request rejected');
    } catch (error) {
      console.error('Error rejecting friend request:', error);
    }
  };

  const filteredFriends = friends.filter((friend) => {
    if (!searchQuery) return true;
    const displayName = friendsService.getFriendDisplayName(friend).toLowerCase();
    const email = friend.email.toLowerCase();
    const query = searchQuery.toLowerCase();
    return displayName.includes(query) || email.includes(query);
  });

  const renderFriendItem = ({ item }: { item: Friend }) => (
    <TouchableOpacity
      style={styles.friendItem}
      onPress={() => handleFriendPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {friendsService.getFriendInitials(item)}
        </Text>
        <View
          style={[
            styles.statusIndicator,
            { backgroundColor: friendsService.getStatusColor(item.status) },
          ]}
        />
      </View>
      <View style={styles.friendInfo}>
        <Text style={styles.friendName}>
          {friendsService.getFriendDisplayName(item)}
        </Text>
        <Text style={styles.friendEmail}>{item.email}</Text>
        {item.lastSeen && (
          <Text style={styles.lastSeen}>
            {item.status === 'online' ? '🟢 Online' : friendsService.formatLastSeen(item.lastSeen)}
          </Text>
        )}
      </View>
      <View style={styles.friendActions}>
        {actionType === 'call' && <Text style={styles.actionIcon}>📞</Text>}
        {actionType === 'audioCall' && <Text style={styles.actionIcon}>🎤</Text>}
        {actionType === 'broadcast' && <Text style={styles.actionIcon}>📡</Text>}
        {actionType === 'select' && <Text style={styles.actionIcon}>▶️</Text>}
      </View>
    </TouchableOpacity>
  );

  const renderRequestItem = ({ item }: { item: FriendRequest }) => (
    <View style={styles.requestItem}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {friendsService.getFriendInitials(item.from)}
        </Text>
      </View>
      <View style={styles.requestInfo}>
        <Text style={styles.friendName}>
          {friendsService.getFriendDisplayName(item.from)}
        </Text>
        <Text style={styles.friendEmail}>{item.from.email}</Text>
        <Text style={styles.requestDate}>
          {new Date(item.createdAt).toLocaleDateString()}
        </Text>
      </View>
      <View style={styles.requestActions}>
        <TouchableOpacity
          style={[styles.requestBtn, styles.acceptBtn]}
          onPress={() => handleAcceptRequest(item)}
        >
          <Text style={styles.requestBtnText}>✓</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.requestBtn, styles.rejectBtn]}
          onPress={() => handleRejectRequest(item)}
        >
          <Text style={styles.requestBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>
        {activeTab === 'friends' ? '👥' : '📬'}
      </Text>
      <Text style={styles.emptyTitle}>
        {activeTab === 'friends' ? 'No Friends Yet' : 'No Friend Requests'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {activeTab === 'friends'
          ? 'Add friends to start video calling and broadcasting'
          : 'No pending friend requests at the moment'}
      </Text>
      {activeTab === 'friends' && (
        <TouchableOpacity
          style={styles.addFriendBtn}
          onPress={onAddFriend}
        >
          <Text style={styles.addFriendBtnText}>+ Add Friends</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading friends...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.headerTitle}>
          {actionType === 'call' && 'Select Friend to Call'}
          {actionType === 'audioCall' && 'Select Friend for Audio Call'}
          {actionType === 'broadcast' && 'Select Friend to Broadcast'}
          {actionType === 'select' && 'Friends'}
        </Text>
        <TouchableOpacity style={styles.addButton} onPress={onAddFriend}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'friends' && styles.activeTab]}
          onPress={() => setActiveTab('friends')}
        >
          <Text style={[styles.tabText, activeTab === 'friends' && styles.activeTabText]}>
            Friends ({friends.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'requests' && styles.activeTab]}
          onPress={() => setActiveTab('requests')}
        >
          <Text style={[styles.tabText, activeTab === 'requests' && styles.activeTabText]}>
            Requests ({friendRequests.length})
          </Text>
          {friendRequests.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{friendRequests.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Search Bar (Friends tab only) */}
      {activeTab === 'friends' && friends.length > 0 && (
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search friends..."
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* List */}
      {activeTab === 'friends' ? (
        <FlatList
          data={filteredFriends}
          renderItem={renderFriendItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={renderEmptyState}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#2196F3"
            />
          }
        />
      ) : (
        <FlatList
          data={friendRequests}
          renderItem={renderRequestItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={renderEmptyState}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#2196F3"
            />
          }
        />
      )}
    </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0a0a0a',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    color: '#2196F3',
    fontSize: 28,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  addButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#2196F3',
    borderRadius: 20,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#2196F3',
  },
  tabText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#2196F3',
  },
  badge: {
    backgroundColor: '#ff4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    margin: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    paddingVertical: 12,
  },
  clearIcon: {
    color: '#666',
    fontSize: 18,
    padding: 8,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    marginVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  requestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    marginVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    position: 'relative',
  },
  avatarText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#1a1a1a',
  },
  friendInfo: {
    flex: 1,
  },
  requestInfo: {
    flex: 1,
  },
  friendName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  friendEmail: {
    color: '#999',
    fontSize: 14,
    marginBottom: 2,
  },
  lastSeen: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
  requestDate: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
  friendActions: {
    marginLeft: 12,
  },
  actionIcon: {
    fontSize: 24,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  requestBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  acceptBtn: {
    backgroundColor: '#4CAF50',
  },
  rejectBtn: {
    backgroundColor: '#f44336',
  },
  requestBtnText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 40,
  },
  addFriendBtn: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  addFriendBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default FriendsListScreen;


