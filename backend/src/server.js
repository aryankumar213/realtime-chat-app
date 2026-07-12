import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db/db.js';
import apiRouter from './routes/routes.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Setup CORS middleware
app.use(cors({
  origin: '*', // For development, allow any origin. In production, restrict to frontend URL.
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

// Setup JSON parsing middleware
app.use(express.json());

// Request logging middleware (very helpful for debugging!)
app.use((req, res, next) => {
  console.log(`[REST] ${req.method} ${req.url} - ${new Date().toISOString()}`);
  next();
});

// Bind API Router
app.use('/api', apiRouter);

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Serve frontend assets if deployed as a mono-repo (fallback route)
app.use(express.static(path.join(__dirname, '../public')));

// Create HTTP server wrapping the Express app
const httpServer = createServer(app);

// Initialize Socket.io on the HTTP server with CORS policy
const io = new Server(httpServer, {
  cors: {
    origin: '*', // Allow connections from frontend
    methods: ['GET', 'POST'],
    credentials: true
  },
  pingTimeout: 60000 // Close connection if client is unresponsive for 60s
});

// In-memory registry to map active Socket IDs to Usernames
// Structure: { [socketId]: { username, avatar } }
const socketToUserRegistry = {};

// Helper: Get list of all online users based on active sockets
const getOnlineUsers = () => {
  const online = {};
  Object.values(socketToUserRegistry).forEach(user => {
    if (user.username) {
      online[user.username] = {
        username: user.username,
        avatar: user.avatar,
        isOnline: true
      };
    }
  });
  return Object.values(online);
};

// WebSocket Server Handlers
io.on('connection', (socket) => {
  console.log(`[Socket] New connection established. Socket ID: ${socket.id}`);

  /**
   * Event: 'join'
   * Triggered when a user enters their username and joins the chat dashboard.
   */
  socket.on('join', async (userData) => {
    const { username, avatar } = userData;
    if (!username) return;

    console.log(`[Socket] User "${username}" joined. Mapping to socket: ${socket.id}`);

    // Store in our active socket registry
    socketToUserRegistry[socket.id] = { username, avatar };

    try {
      // Persist user registration in database and set online status
      await db.saveUser(username, { avatar, isOnline: true });

      // Notify the joining user that they joined successfully
      socket.emit('joined', { username, avatar });

      // Broadcast updated online user list to ALL connected sockets
      io.emit('user_list_update', getOnlineUsers());

      // Mark unread messages from other users as read since this user is now online
      const updated = await db.markMessagesAsRead(username);
      if (updated) {
        // Notify others to update their read receipts
        io.emit('messages_read_update', { reader: username });
      }
    } catch (error) {
      console.error('[Socket] Error in "join" handler:', error);
      socket.emit('error_notification', { message: 'Failed to process join action.' });
    }
  });

  /**
   * Event: 'send_message'
   * Triggered when a client broadcasts a message.
   */
  socket.on('send_message', async (messageData) => {
    const { sender, text, avatar } = messageData;
    
    if (!sender || !text || text.trim() === '') {
      console.warn('[Socket] Attempted to send invalid message:', messageData);
      return;
    }

    try {
      // Save message to persistent database
      const savedMsg = await db.saveMessage({
        sender,
        text,
        avatar
      });

      console.log(`[Socket] Msg from ${sender}: "${text.substring(0, 20)}..." saved and broadcasting.`);

      // Broadcast the saved message to all connected clients (including sender to confirm delivery)
      io.emit('receive_message', savedMsg);
    } catch (error) {
      console.error('[Socket] Error in "send_message" handler:', error);
      socket.emit('error_notification', { message: 'Failed to deliver message.' });
    }
  });

  /**
   * Event: 'typing'
   * Triggered when a user starts or stops typing.
   */
  socket.on('typing', (typingData) => {
    const { username, isTyping } = typingData;
    if (!username) return;

    // Broadcast typing event to everyone EXCEPT the sender
    socket.broadcast.emit('typing_status', { username, isTyping });
  });

  /**
   * Event: 'mark_as_read'
   * Triggered when a user opens the chat and reads messages.
   */
  socket.on('mark_as_read', async (data) => {
    const { username } = data;
    if (!username) return;

    try {
      const updated = await db.markMessagesAsRead(username);
      if (updated) {
        // Broadcast that messages have been read
        io.emit('messages_read_update', { reader: username });
      }
    } catch (error) {
      console.error('[Socket] Error in "mark_as_read" handler:', error);
    }
  });

  /**
   * Event: 'disconnect'
   * Triggered when a WebSocket connection drops (e.g. closing tab).
   */
  socket.on('disconnect', async () => {
    console.log(`[Socket] Connection closed. Socket ID: ${socket.id}`);
    
    const user = socketToUserRegistry[socket.id];
    if (user) {
      const { username } = user;
      console.log(`[Socket] User "${username}" disconnected.`);

      // Remove from socket registry
      delete socketToUserRegistry[socket.id];

      // Check if the user has other open sockets (multiple tabs)
      const remainingSockets = Object.values(socketToUserRegistry).filter(
        u => u.username === username
      );

      // If no other tabs are open, set user as offline in database
      if (remainingSockets.length === 0) {
        try {
          await db.setUserStatus(username, false);
          console.log(`[Socket] User "${username}" is now fully offline.`);
        } catch (error) {
          console.error('[Socket] Error marking user offline on disconnect:', error);
        }
      }

      // Broadcast updated online list
      io.emit('user_list_update', getOnlineUsers());
    }
  });
});

// Initialize database storage, then boot up the HTTP server
db.init()
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(`=========================================`);
      console.log(`🚀 Chat Server running on port ${PORT}`);
      console.log(`🔗 Local Address: http://localhost:${PORT}`);
      console.log(`🔗 WS Address: ws://localhost:${PORT}`);
      console.log(`=========================================`);
    });
  })
  .catch((err) => {
    console.error('CRITICAL: Server startup failed due to database init failure:', err);
    process.exit(1);
  });

// Handle graceful shutdown signals (SIGINT, SIGTERM)
const shutdownGracefully = (signal) => {
  console.log(`\n[${signal}] Shutting down server gracefully...`);
  
  // Close HTTP server
  httpServer.close(() => {
    console.log('HTTP Server closed.');
    
    // Close Database if needed (clean up file streams)
    console.log('Database shut down completed.');
    process.exit(0);
  });

  // Force shutdown after 5 seconds
  setTimeout(() => {
    console.error('Forced shutdown due to timeout.');
    process.exit(1);
  }, 5000);
};

process.on('SIGINT', () => shutdownGracefully('SIGINT'));
process.on('SIGTERM', () => shutdownGracefully('SIGTERM'));
