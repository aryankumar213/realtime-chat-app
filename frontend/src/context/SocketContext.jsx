import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

// Backend Base URLs
const API_BASE_URL = 'http://localhost:5000/api';
const SOCKET_URL = 'http://localhost:5000';

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({}); // e.g. { username: true }
  const [error, setError] = useState(null);

  // Use a ref to access latest messages state inside socket event listeners
  const messagesRef = useRef([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Load chat history from REST API
  const fetchChatHistory = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/messages`);
      if (!response.ok) {
        throw new Error('Failed to fetch chat history');
      }
      const data = await response.json();
      setMessages(data);
    } catch (err) {
      console.error('Failed to load chat history:', err);
      setError('Could not retrieve previous messages. Please try again.');
    }
  };

  // Perform login (dummy auth) and connect websocket
  const loginAndConnect = async (username, avatar) => {
    setError(null);
    try {
      // 1. Authenticate with REST API
      const response = await fetch(`${API_BASE_URL}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, avatar })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Login failed');
      }

      const result = await response.json();
      const user = result.user;
      setCurrentUser(user);

      // Save user to sessionStorage to support refreshing
      sessionStorage.setItem('chat_user', JSON.stringify(user));

      // 2. Load historical messages
      await fetchChatHistory();

      // 3. Connect to WebSocket
      const newSocket = io(SOCKET_URL, {
        transports: ['websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
      });

      // Socket connection event bindings
      newSocket.on('connect', () => {
        setIsConnected(true);
        console.log('Connected to chat socket server. ID:', newSocket.id);
        
        // Notify server that user is joining
        newSocket.emit('join', { username: user.username, avatar: user.avatar });
      });

      newSocket.on('disconnect', () => {
        setIsConnected(false);
        console.log('Disconnected from chat socket server.');
      });

      newSocket.on('connect_error', (err) => {
        console.error('Socket connection error:', err);
        setError('Real-time connection failed. Retrying...');
      });

      // Real-time Event: Receive incoming message
      newSocket.on('receive_message', (message) => {
        // Append message to state using ref to avoid closure issues
        setMessages((prev) => [...prev, message]);
        
        // If message is from someone else, we read it
        if (message.sender !== user.username) {
          newSocket.emit('mark_as_read', { username: user.username });
        }
      });

      // Real-time Event: Update list of online users
      newSocket.on('user_list_update', (users) => {
        setOnlineUsers(users);
      });

      // Real-time Event: Show/hide typing status of other users
      newSocket.on('typing_status', (data) => {
        const { username, isTyping } = data;
        setTypingUsers((prev) => {
          const updated = { ...prev };
          if (isTyping) {
            updated[username] = true;
          } else {
            delete updated[username];
          }
          return updated;
        });
      });

      // Real-time Event: Mark all messages as read
      newSocket.on('messages_read_update', (data) => {
        const { reader } = data;
        // Mark all messages sent by current user as read in local UI
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg.sender !== reader ? { ...msg, status: 'read' } : msg
          )
        );
      });

      newSocket.on('error_notification', (data) => {
        console.error('Socket error received:', data.message);
        setError(data.message);
      });

      setSocket(newSocket);
    } catch (err) {
      console.error('Login or Connection error:', err);
      setError(err.message || 'Server connection failed.');
      throw err;
    }
  };

  // Log out/Disconnect
  const logout = () => {
    if (socket) {
      socket.disconnect();
    }
    sessionStorage.removeItem('chat_user');
    setCurrentUser(null);
    setSocket(null);
    setIsConnected(false);
    setOnlineUsers([]);
    setTypingUsers({});
  };

  // Send a chat message
  const sendMessage = (text) => {
    if (!socket || !currentUser) return;

    socket.emit('send_message', {
      sender: currentUser.username,
      text: text,
      avatar: currentUser.avatar
    });
  };

  // Broadcast typing status
  const sendTypingStatus = (isTyping) => {
    if (!socket || !currentUser) return;
    socket.emit('typing', {
      username: currentUser.username,
      isTyping
    });
  };

  // Reconnect automatically on app reload if user exists in session storage
  useEffect(() => {
    const savedUser = sessionStorage.getItem('chat_user');
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        loginAndConnect(parsedUser.username, parsedUser.avatar).catch(() => {
          // If connection fails, clear session storage
          sessionStorage.removeItem('chat_user');
        });
      } catch (e) {
        sessionStorage.removeItem('chat_user');
      }
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        currentUser,
        messages,
        onlineUsers,
        typingUsers,
        error,
        setError,
        loginAndConnect,
        logout,
        sendMessage,
        sendTypingStatus
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
