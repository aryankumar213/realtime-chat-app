import express from 'express';
import db from '../db/db.js';

const router = express.Router();

/**
 * @route   GET /api/messages
 * @desc    Fetch entire chat history
 * @access  Public
 */
router.get('/messages', async (req, res) => {
  try {
    const messages = await db.getMessages();
    res.json(messages);
  } catch (error) {
    console.error('REST API Error: Failed to fetch messages:', error);
    res.status(500).json({ error: 'Internal server error while fetching chat history.' });
  }
});

/**
 * @route   POST /api/messages
 * @desc    Send/save a new message via REST API
 * @access  Public
 */
router.post('/messages', async (req, res) => {
  const { sender, text, avatar } = req.body;

  // Simple validation block (very typical validation check an intern would implement!)
  if (!sender || typeof sender !== 'string' || sender.trim() === '') {
    return res.status(400).json({ error: 'Sender name is required.' });
  }
  if (!text || typeof text !== 'string' || text.trim() === '') {
    return res.status(400).json({ error: 'Message text cannot be empty.' });
  }

  try {
    const message = await db.saveMessage({
      sender: sender.trim(),
      text: text.trim(),
      avatar: avatar || 'default'
    });

    res.status(201).json(message);
  } catch (error) {
    console.error('REST API Error: Failed to save message:', error);
    res.status(500).json({ error: 'Internal server error while saving message.' });
  }
});

/**
 * @route   GET /api/users
 * @desc    Fetch all users in the system (with active status)
 * @access  Public
 */
router.get('/users', async (req, res) => {
  try {
    const usersMap = await db.getUsers();
    // Convert users object map to a convenient list for frontend consumption
    const usersList = Object.values(usersMap);
    res.json(usersList);
  } catch (error) {
    console.error('REST API Error: Failed to fetch users:', error);
    res.status(500).json({ error: 'Internal server error while fetching users.' });
  }
});

/**
 * @route   POST /api/users/login
 * @desc    Register or update user details for dummy authentication
 * @access  Public
 */
router.post('/users/login', async (req, res) => {
  const { username, avatar } = req.body;

  if (!username || typeof username !== 'string' || username.trim() === '') {
    return res.status(400).json({ error: 'Username is required to log in.' });
  }

  const cleanUsername = username.trim();

  try {
    // Register/update user as online
    const user = await db.saveUser(cleanUsername, {
      avatar: avatar || 'default',
      isOnline: true
    });

    res.json({
      message: 'Logged in successfully.',
      user
    });
  } catch (error) {
    console.error('REST API Error: Failed to log in user:', error);
    res.status(500).json({ error: 'Internal server error during login.' });
  }
});

export default router;
