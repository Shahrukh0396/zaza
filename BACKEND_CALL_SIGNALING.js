/**
 * Backend Call Signaling Implementation
 * 
 * This file contains the complete implementation for handling call signaling
 * in your Socket.IO server. Copy this code to your backend server.
 * 
 * Dependencies:
 * - socket.io
 * - express (optional, for HTTP server)
 */

// ========================================
// OPTION 1: In-Memory Implementation (Single Server)
// ========================================

const express = require('express');
const http = require('http');
const socketIO = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Store user ID to socket ID mapping
const userSocketMap = new Map();

// Store user ID to user details mapping
const userDetailsMap = new Map();

// Signaling namespace
const signalingNamespace = io.of('/signaling');

signalingNamespace.on('connection', (socket) => {
  console.log('🔌 New connection:', socket.id);
  
  let currentUserId = null;
  let currentRoomId = null;

  // ========================================
  // JOIN ROOM - Existing functionality
  // ========================================
  socket.on('join-room', ({ roomId, userId }, callback) => {
    console.log(`User ${userId} joining room: ${roomId}`);
    
    currentUserId = userId;
    currentRoomId = roomId;
    
    // Join the room
    socket.join(roomId);
    
    // Map user ID to socket ID
    userSocketMap.set(userId, socket.id);
    userDetailsMap.set(userId, { socketId: socket.id, roomId });
    
    // Get other users in the room
    const room = signalingNamespace.adapter.rooms.get(roomId);
    const users = room ? Array.from(room) : [];
    const otherUsers = users.filter(id => id !== socket.id);
    
    console.log(`Room ${roomId} now has ${users.length} user(s)`);
    
    // Notify others in the room
    socket.to(roomId).emit('user-joined', { userId });
    
    if (callback) {
      callback({
        success: true,
        roomSize: users.length,
        users: otherUsers,
      });
    }
  });

  // ========================================
  // INITIATE CALL - New functionality
  // ========================================
  socket.on('initiate-call', async ({ targetUserId, roomId, callerName }, callback) => {
    console.log(`${callerName} (${currentUserId}) calling ${targetUserId}`);
    console.log(`Room ID: ${roomId}`);
    
    try {
      // Find target user's socket
      const targetSocketId = userSocketMap.get(targetUserId);
      
      if (targetSocketId) {
        const targetSocket = signalingNamespace.sockets.get(targetSocketId);
        
        if (targetSocket && targetSocket.connected) {
          // Send incoming call notification to target user
          targetSocket.emit('incoming-call', {
            callerId: currentUserId,
            callerName: callerName,
            roomId: roomId,
          });
          
          console.log(`Call notification sent to ${targetUserId}`);
          
          if (callback) {
            callback({ 
              success: true, 
              message: 'Call initiated successfully' 
            });
          }
        } else {
          console.log(`Target user ${targetUserId} socket disconnected`);
          
          if (callback) {
            callback({ 
              success: false, 
              message: 'User is not available' 
            });
          }
        }
      } else {
        console.log(`Target user ${targetUserId} not found`);
        
        if (callback) {
          callback({ 
            success: false, 
            message: 'User not found or offline' 
          });
        }
      }
    } catch (error) {
      console.error('❌ Error initiating call:', error);
      
      if (callback) {
        callback({ 
          success: false, 
          message: 'Server error' 
        });
      }
    }
  });

  // ========================================
  // ACCEPT CALL - New functionality
  // ========================================
  socket.on('accept-call', ({ callerId, roomId }, callback) => {
    console.log(`User ${currentUserId} accepted call from ${callerId}`);
    console.log(`Room ID: ${roomId}`);
    
    try {
      // Find caller's socket
      const callerSocketId = userSocketMap.get(callerId);
      
      if (callerSocketId) {
        const callerSocket = signalingNamespace.sockets.get(callerSocketId);
        
        if (callerSocket && callerSocket.connected) {
          // Notify caller that the call was accepted
          callerSocket.emit('call-accepted', {
            userId: currentUserId,
            roomId: roomId,
          });
          
          console.log(`Call acceptance notification sent to ${callerId}`);
          
          if (callback) {
            callback({ success: true });
          }
        } else {
          console.log(`Caller ${callerId} socket disconnected`);
          
          if (callback) {
            callback({ 
              success: false, 
              message: 'Caller disconnected' 
            });
          }
        }
      } else {
        console.log(`Caller ${callerId} not found`);
        
        if (callback) {
          callback({ 
            success: false, 
            message: 'Caller not found' 
          });
        }
      }
    } catch (error) {
      console.error('❌ Error accepting call:', error);
      
      if (callback) {
        callback({ 
          success: false, 
          message: 'Server error' 
        });
      }
    }
  });

  // ========================================
  // REJECT CALL - New functionality
  // ========================================
  socket.on('reject-call', ({ callerId, roomId }, callback) => {
    console.log(`User ${currentUserId} rejected call from ${callerId}`);
    console.log(`Room ID: ${roomId}`);
    
    try {
      // Find caller's socket
      const callerSocketId = userSocketMap.get(callerId);
      
      if (callerSocketId) {
        const callerSocket = signalingNamespace.sockets.get(callerSocketId);
        
        if (callerSocket && callerSocket.connected) {
          // Notify caller that the call was rejected
          callerSocket.emit('call-rejected', {
            userId: currentUserId,
            roomId: roomId,
            reason: 'User declined the call',
          });
          
          console.log(`Call rejection notification sent to ${callerId}`);
          
          if (callback) {
            callback({ success: true });
          }
        } else {
          console.log(`Caller ${callerId} socket disconnected`);
          
          if (callback) {
            callback({ 
              success: false, 
              message: 'Caller already disconnected' 
            });
          }
        }
      } else {
        console.log(`Caller ${callerId} not found`);
        
        if (callback) {
          callback({ 
            success: false, 
            message: 'Caller not found' 
          });
        }
      }
    } catch (error) {
      console.error('❌ Error rejecting call:', error);
      
      if (callback) {
        callback({ 
          success: false, 
          message: 'Server error' 
        });
      }
    }
  });

  // ========================================
  // EXISTING SIGNALING EVENTS
  // ========================================
  
  socket.on('offer', ({ target, sdp, sender }) => {
    console.log(`📤 Offer from ${sender} to ${target}`);
    socket.to(currentRoomId).emit('offer', { sdp, sender });
  });

  socket.on('answer', ({ target, sdp, sender }) => {
    console.log(`📤 Answer from ${sender} to ${target}`);
    socket.to(currentRoomId).emit('answer', { sdp, sender });
  });

  socket.on('ice-candidate', ({ target, candidate, sender }) => {
    console.log(`🧊 ICE candidate from ${sender} to ${target}`);
    socket.to(currentRoomId).emit('ice-candidate', { candidate, sender });
  });

  socket.on('leave-room', ({ roomId, userId }) => {
    console.log(`👋 User ${userId} leaving room: ${roomId}`);
    
    socket.leave(roomId);
    socket.to(roomId).emit('user-left', { userId });
  });

  socket.on('get-room-info', ({ roomId }, callback) => {
    const room = signalingNamespace.adapter.rooms.get(roomId);
    const users = room ? Array.from(room) : [];
    
    if (callback) {
      callback({
        success: true,
        roomSize: users.length,
        users: users,
      });
    }
  });

  // ========================================
  // DISCONNECT
  // ========================================
  socket.on('disconnect', () => {
    console.log('🔌 User disconnected:', socket.id);
    
    if (currentUserId) {
      // Remove from maps
      userSocketMap.delete(currentUserId);
      userDetailsMap.delete(currentUserId);
      
      // Notify others in the room
      if (currentRoomId) {
        socket.to(currentRoomId).emit('user-left', { userId: currentUserId });
      }
    }
  });
});

// ========================================
// START SERVER
// ========================================
const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log('=================================');
  console.log(`🚀 Server running on port ${PORT}`);
  console.log('=================================');
  console.log('Call Signaling Events:');
  console.log('   - initiate-call');
  console.log('   - accept-call');
  console.log('   - reject-call');
  console.log('=================================');
});

// ========================================
// OPTION 2: Redis Implementation (Multi-Server)
// ========================================
// 
// If you're running multiple server instances, use Redis for state management:
// 
// const Redis = require('ioredis');
// const redisClient = new Redis();
// 
// // Store user-socket mapping
// async function setUserSocket(userId, socketId) {
//   await redisClient.setex(`user:socket:${userId}`, 3600, socketId);
// }
// 
// // Get user socket
// async function getUserSocket(userId) {
//   return await redisClient.get(`user:socket:${userId}`);
// }
// 
// // Use Socket.IO Redis Adapter
// const redisAdapter = require('socket.io-redis');
// io.adapter(redisAdapter({ host: 'localhost', port: 6379 }));
//
// Then replace userSocketMap.set/get with setUserSocket/getUserSocket

// ========================================
// MONITORING & DEBUGGING
// ========================================

// Log all connected users (for debugging)
setInterval(() => {
  const connectedUsers = userSocketMap.size;
  const rooms = signalingNamespace.adapter.rooms.size;
  
  console.log(`Stats: ${connectedUsers} users, ${rooms} rooms`);
}, 60000); // Every minute

// Export for testing
module.exports = { server, io };

