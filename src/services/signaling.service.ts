import io, { Socket } from 'socket.io-client';

class SignalingService {
    private socket: Socket | null = null;

    connect(serverUrl: string, token?: string, onConnected?: () => void, onError?: (error: any) => void) {
        console.log('Connecting to signaling server:', serverUrl);
        
        // Connect to /signaling namespace as required by the backend
        this.socket = io(`${serverUrl}/signaling`, {
            transports: ['websocket', 'polling'], // Try websocket first, fallback to polling
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 5,
            timeout: 10000,
            forceNew: true,
            auth: token ? { token } : undefined,
            query: token ? { token } : undefined, // Also send token in query for compatibility
            extraHeaders: token
                ? {
                    Authorization: `Bearer ${token}`,
                }
                : undefined,
        });

        this.socket.onAny((event, ...args) => {
            console.log('Signaling event:', event, args?.[0]);
        });

        // Connection event
        this.socket.on('connect', () => {
            console.log('Connected to signaling server');
            console.log('Socket ID:', this.socket?.id);
            if (onConnected) onConnected();
        });

        // Connection error
        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
            if (onError) onError(error);
        });

        // Disconnect event
        this.socket.on('disconnect', (reason) => {
            console.log('Disconnected from signaling server:', reason);
        });

        // Error event
        this.socket.on('error', (error) => {
            console.error('Socket error:', error);
        });

        return this.socket;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }

    joinRoom(roomId: string, userId: string, callback?: (response: any) => void) {
        if (this.socket) {
            console.log(`Joining room: ${roomId} as user: ${userId}`);
            this.socket.emit('join-room', { roomId, userId }, callback);
        } else {
            console.error('Cannot join room: Socket not connected');
        }
    }

    leaveRoom(roomId: string, userId: string) {
        if (this.socket) {
            console.log(`Leaving room: ${roomId}`);
            this.socket.emit('leave-room', { roomId, userId });
        }
    }

    sendOffer(target: string, sdp: any, sender: string) {
        if (this.socket) {
            console.log(`Sending offer to: ${target}`);
            this.socket.emit('offer', { target, sdp, sender });
        }
    }

    sendAnswer(target: string, sdp: any, sender: string) {
        if (this.socket) {
            console.log(`Sending answer to: ${target}`);
            this.socket.emit('answer', { target, sdp, sender });
        }
    }

    sendIceCandidate(target: string, candidate: any, sender: string) {
        if (this.socket) {
            console.log(`Sending ICE candidate to: ${target}`);
            this.socket.emit('ice-candidate', { target, candidate, sender });
        }
    }

    getRoomInfo(roomId: string, callback?: (response: any) => void) {
        if (this.socket) {
            this.socket.emit('get-room-info', { roomId }, callback);
        }
    }

    // Event listeners
    onUserJoined(callback: (data: { userId: string }) => void) {
        if (this.socket) {
            this.socket.on('user-joined', (data) => {
                console.log('User joined:', data.userId);
                callback(data);
            });
        }
    }

    onUserLeft(callback: (data: { userId: string }) => void) {
        if (this.socket) {
            this.socket.on('user-left', (data) => {
                console.log('User left:', data.userId);
                callback(data);
            });
        }
    }

    onOffer(callback: (data: { sdp: any; sender: string }) => void) {
        if (this.socket) {
            this.socket.on('offer', (data) => {
                console.log('Received offer from:', data.sender);
                callback(data);
            });
        }
    }

    onAnswer(callback: (data: { sdp: any; sender: string }) => void) {
        if (this.socket) {
            this.socket.on('answer', (data) => {
                console.log('Received answer from:', data.sender);
                callback(data);
            });
        }
    }

    onIceCandidate(callback: (data: { candidate: any; sender: string }) => void) {
        if (this.socket) {
            this.socket.on('ice-candidate', (data) => {
                console.log('Received ICE candidate from:', data.sender);
                callback(data);
            });
        }
    }

    // Call invitation methods
    initiateCall(
        targetUserId: string,
        roomId: string,
        callerName: string,
        callType: 'audio' | 'video' | 'screen_share' = 'video',
        callback?: (response: any) => void,
    ) {
        if (!this.socket) {
            console.error('Cannot initiate call: Socket not connected');
            return;
        }

        console.log(`Initiating ${callType} call to: ${targetUserId}`);

        const payload = {
            targetUserId,
            roomId,
            callType,
        };

        this.socket.emit('initiate-call', payload, (response: any) => {
            callback?.(response);
        });
    }

    acceptCall(callerId: string, roomId: string, callId?: string, callback?: (response: any) => void) {
        if (this.socket) {
            console.log(`Accepting call from: ${callerId}`);
            this.socket.emit('accept-call', {
                callerId,
                roomId,
                callId, // Optional: helps backend find the exact call
            }, callback);
        }
    }

    rejectCall(callerId: string, roomId: string, callId?: string, callback?: (response: any) => void) {
        if (this.socket) {
            console.log(`Rejecting call from: ${callerId}`);
            this.socket.emit('reject-call', {
                callerId,
                roomId,
                callId, // Optional: helps backend find the exact call
            }, callback);
        }
    }

    // Event listeners for call invitations
    onIncomingCall(
        callback: (data: {
            callId: string;
            callerId: string;
            callerEmail: string;
            callerUsername: string;
            callType: string;
            roomId: string;
            offer?: any;
        }) => void,
    ) {
        if (!this.socket) {
            return;
        }

        const handler = (data: any) => {
            console.log('Incoming call event received:', data);
            callback(data);
        };

        this.socket.on('incoming-call', handler);
        // Support new underscore naming if backend switched to direct-call events
        this.socket.on('incoming_call', handler);
    }

    onCallAccepted(
        callback: (data: {
            userId: string;
            roomId: string;
            callId?: string;
        }) => void,
    ) {
        if (!this.socket) {
            return;
        }

        const handler = (data: any) => {
            console.log('Call accepted payload:', data);
            callback(data);
        };

        this.socket.on('call-accepted', handler);
        this.socket.on('call_answered', handler);
    }

    onCallRejected(
        callback: (data: {
            userId: string;
            roomId: string;
            callId?: string;
            reason?: string;
        }) => void,
    ) {
        if (!this.socket) {
            return;
        }

        const handler = (data: any) => {
            console.log('Call rejected payload:', data);
            callback(data);
        };

        this.socket.on('call-rejected', handler);
        this.socket.on('call_rejected', handler);
    }

    onCallCancelled(callback: (data: { callerId: string; roomId: string }) => void) {
        if (this.socket) {
            this.socket.on('call-cancelled', (data) => {
                console.log('Call cancelled by:', data.callerId);
                callback(data);
            });
        }
    }

    onCallAnswered(callback: (data: { callId: string; roomId: string }) => void) {
        if (this.socket) {
            this.socket.on('call-answered', (data) => {
                console.log('Call answered:', data.callId);
                callback(data);
            });
        }
    }

    onCallEnded(callback: (data: { callId: string }) => void) {
        if (this.socket) {
            this.socket.on('call-ended', (data) => {
                console.log('Call ended:', data.callId);
                callback(data);
            });
        }
    }

    removeAllListeners() {
        if (this.socket) {
            this.socket.removeAllListeners();
        }
    }

    isConnected() {
        return this.socket?.connected || false;
    }

    getSocket() {
        return this.socket;
    }

    async verifyServiceHealth(): Promise<boolean> {
        return new Promise((resolve) => {
            if (!this.isConnected()) {
                console.error('Signaling service health check failed: Socket not connected');
                resolve(false);
                return;
            }

            const timeout = setTimeout(() => {
                console.error('Signaling service health check failed: Timeout waiting for response');
                resolve(false);
            }, 5000);

            this.socket?.emit('ping', {}, (response: any) => {
                clearTimeout(timeout);
                console.log('Signaling service health check passed:', response);
                resolve(true);
            });
        });
    }
}

export default new SignalingService();