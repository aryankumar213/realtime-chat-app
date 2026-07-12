import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

// Helper to get directory name in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define storage paths inside backend/data directory
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

/**
 * FileDatabase class provides atomic, file-backed JSON storage.
 * It functions as a lightweight repository layer for our application data.
 */
class FileDatabase {
  constructor() {
    this.initialized = false;
  }

  /**
   * Initializes the database, creating the data directory and files if they do not exist.
   */
  async init() {
    if (this.initialized) return;

    try {
      // Ensure the directory exists
      await fs.mkdir(DATA_DIR, { recursive: true });

      // Initialize messages file if missing
      try {
        await fs.access(MESSAGES_FILE);
      } catch {
        await fs.writeFile(MESSAGES_FILE, JSON.stringify([], null, 2), 'utf8');
      }

      // Initialize users file if missing
      try {
        await fs.access(USERS_FILE);
      } catch {
        await fs.writeFile(USERS_FILE, JSON.stringify({}, null, 2), 'utf8');
      }

      this.initialized = true;
      console.log('Database initialized successfully at:', DATA_DIR);
    } catch (error) {
      console.error('Failed to initialize local JSON database:', error);
      throw error;
    }
  }

  /**
   * Reads and parses a JSON file helper.
   * @param {string} filePath - Absolute path to JSON file
   * @returns {Promise<any>}
   */
  async _readJson(filePath) {
    await this.init();
    try {
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error reading database file at ${filePath}:`, error);
      return [];
    }
  }

  /**
   * Writes data to a JSON file atomically to prevent data corruption.
   * It writes to a temp file first and then renames it.
   * @param {string} filePath - Target file path
   * @param {any} data - Data to stringify and write
   */
  async _writeJsonAtomically(filePath, data) {
    await this.init();
    const tempPath = `${filePath}.tmp`;
    try {
      const content = JSON.stringify(data, null, 2);
      await fs.writeFile(tempPath, content, 'utf8');
      await fs.rename(tempPath, filePath);
    } catch (error) {
      console.error(`Error writing database file at ${filePath}:`, error);
      // Clean up temp file if it exists
      try {
        await fs.unlink(tempPath);
      } catch {}
      throw error;
    }
  }

  // --- Messages Operations ---

  /**
   * Fetch all messages from storage.
   * @returns {Promise<Array>}
   */
  async getMessages() {
    return await this._readJson(MESSAGES_FILE);
  }

  /**
   * Save a single message.
   * @param {Object} message - The message payload
   * @returns {Promise<Object>} The saved message
   */
  async saveMessage(message) {
    const messages = await this.getMessages();
    
    // Add default properties if they don't exist
    const newMsg = {
      id: message.id || `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      sender: message.sender,
      text: message.text,
      timestamp: message.timestamp || new Date().toISOString(),
      avatar: message.avatar || 'default',
      status: message.status || 'sent' // status can be: sent, read
    };

    messages.push(newMsg);
    await this._writeJsonAtomically(MESSAGES_FILE, messages);
    return newMsg;
  }

  /**
   * Update message status (e.g. mark as 'read')
   * @param {string} messageId 
   * @param {string} status 
   */
  async updateMessageStatus(messageId, status) {
    const messages = await this.getMessages();
    const index = messages.findIndex(m => m.id === messageId);
    if (index !== -1) {
      messages[index].status = status;
      await this._writeJsonAtomically(MESSAGES_FILE, messages);
      return messages[index];
    }
    return null;
  }

  /**
   * Mark all messages not sent by the current user as read
   * @param {string} currentUsername 
   */
  async markMessagesAsRead(currentUsername) {
    const messages = await this.getMessages();
    let updated = false;
    
    const updatedMessages = messages.map(msg => {
      if (msg.sender !== currentUsername && msg.status !== 'read') {
        updated = true;
        return { ...msg, status: 'read' };
      }
      return msg;
    });

    if (updated) {
      await this._writeJsonAtomically(MESSAGES_FILE, updatedMessages);
    }
    return updated;
  }

  // --- Users Operations ---

  /**
   * Fetch all registered users.
   * @returns {Promise<Object>} Map of usernames to user data
   */
  async getUsers() {
    return await this._readJson(USERS_FILE);
  }

  /**
   * Save or update user info.
   * @param {string} username 
   * @param {Object} userData 
   */
  async saveUser(username, userData) {
    const users = await this.getUsers();
    users[username] = {
      username,
      avatar: userData.avatar || 'default',
      isOnline: userData.isOnline !== undefined ? userData.isOnline : true,
      lastSeen: new Date().toISOString(),
      ...userData
    };
    await this._writeJsonAtomically(USERS_FILE, users);
    return users[username];
  }

  /**
   * Update user online status.
   * @param {string} username 
   * @param {boolean} isOnline 
   */
  async setUserStatus(username, isOnline) {
    const users = await this.getUsers();
    if (users[username]) {
      users[username].isOnline = isOnline;
      users[username].lastSeen = new Date().toISOString();
      await this._writeJsonAtomically(USERS_FILE, users);
      return users[username];
    }
    return null;
  }
}

const db = new FileDatabase();
export default db;
