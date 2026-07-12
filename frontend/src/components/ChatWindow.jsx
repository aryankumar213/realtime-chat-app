import React, { useState, useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';
import { Send, Smile, Paperclip, Check, CheckCheck, HelpCircle } from 'lucide-react';

const ChatWindow = () => {
  const { 
    messages, 
    currentUser, 
    sendMessage, 
    sendTypingStatus, 
    typingUsers,
    isConnected
  } = useSocket();

  const [messageText, setMessageText] = useState('');
  const [isTypingLocal, setIsTypingLocal] = useState(false);
  
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Auto scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUsers]);

  // Handle typing debounce
  const handleInputChange = (e) => {
    setMessageText(e.target.value);

    if (!isTypingLocal) {
      setIsTypingLocal(true);
      sendTypingStatus(true);
    }

    // Reset typing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTypingLocal(false);
      sendTypingStatus(false);
    }, 1500); // 1.5s of inactivity
  };

  // Form submission handler
  const handleSend = (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    // Send via socket
    sendMessage(messageText.trim());
    
    // Reset typing state immediately
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    setIsTypingLocal(false);
    sendTypingStatus(false);
    
    setMessageText('');
  };

  // Clean up timeouts on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  // Format ISO timestamp to readable hours/minutes
  const formatTime = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  // Get other typing users list (excluding yourself)
  const typingList = Object.keys(typingUsers).filter(username => username !== currentUser?.username);

  return (
    <div className="chat-window glass-panel">
      {/* Chat Window Header */}
      <div className="chat-header">
        <div className="header-info">
          <h2>Main Atmosphere</h2>
          <div className="connection-pill">
            <span className={`pill-dot ${isConnected ? 'online' : 'connecting'}`}></span>
            <span>{isConnected ? 'Active Socket Connection' : 'Reconnecting...'}</span>
          </div>
        </div>
      </div>

      {/* Message Feed Area */}
      <div className="message-feed">
        {messages.length === 0 ? (
          <div className="empty-chat animate-fade-in">
            <div className="empty-icon-box">
              <Smile size={32} />
            </div>
            <h3>No transmissions yet</h3>
            <p>Be the first to send a message into the atmosphere!</p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isSelf = msg.sender === currentUser?.username;
            return (
              <div 
                key={msg.id || index} 
                className={`message-row ${isSelf ? 'row-self' : 'row-other'} animate-fade-in`}
              >
                {/* Avatar */}
                {!isSelf && (
                  <div className="message-avatar" title={msg.sender}>
                    {msg.avatar || '👽'}
                  </div>
                )}

                {/* Message Bubble Container */}
                <div className="bubble-wrapper">
                  {!isSelf && <span className="sender-name">{msg.sender}</span>}
                  
                  <div className={`message-bubble ${isSelf ? 'bubble-self' : 'bubble-other'}`}>
                    <p className="message-text">{msg.text}</p>
                    
                    <div className="message-meta">
                      <span className="message-time">{formatTime(msg.timestamp)}</span>
                      
                      {/* Checkmarks for delivery status (Self messages only) */}
                      {isSelf && (
                        <span className="status-receipt">
                          {msg.status === 'read' ? (
                            <CheckCheck size={14} className="receipt-read" title="Read" />
                          ) : (
                            <Check size={14} className="receipt-sent" title="Sent" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isSelf && (
                  <div className="message-avatar" title="You">
                    {msg.avatar || '🦊'}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Typing indicator bubble */}
        {typingList.length > 0 && (
          <div className="message-row row-other typing-row animate-fade-in">
            <div className="message-avatar">💬</div>
            <div className="bubble-wrapper">
              <div className="message-bubble bubble-other typing-bubble">
                <span className="typing-text">
                  {typingList.join(', ')} {typingList.length === 1 ? 'is' : 'are'} typing
                </span>
                <span className="typing-dots">
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                </span>
              </div>
            </div>
          </div>
        )}
        
        {/* Helper anchor to scroll to */}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Message Form Bar */}
      <form onSubmit={handleSend} className="chat-input-bar">
        <div className="input-field-wrapper">
          <input
            type="text"
            value={messageText}
            onChange={handleInputChange}
            placeholder={isConnected ? "Send a message..." : "Socket disconnected. Reconnecting..."}
            className="glass-input chat-input"
            disabled={!isConnected}
            autoFocus
            autoComplete="off"
          />
        </div>
        <button 
          type="submit" 
          className="glass-btn send-btn"
          disabled={!isConnected || !messageText.trim()}
        >
          <Send size={18} />
          <span className="btn-label">Send</span>
        </button>
      </form>

      <style>{`
        .chat-window {
          flex: 1;
          height: 100%;
          border-radius: 0 20px 20px 0;
          display: flex;
          flex-direction: column;
          background: rgba(17, 18, 36, 0.4);
          overflow: hidden;
        }

        .chat-header {
          padding: 20px 24px;
          border-bottom: 1px solid var(--border-glass);
          background: rgba(10, 11, 24, 0.3);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .header-info h2 {
          font-size: 1.2rem;
          font-weight: 600;
          letter-spacing: -0.2px;
        }

        .connection-pill {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 4px;
        }

        .pill-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }

        .pill-dot.online {
          background-color: var(--color-success);
          box-shadow: 0 0 8px var(--color-success);
        }

        .pill-dot.connecting {
          background-color: var(--color-warning);
          box-shadow: 0 0 8px var(--color-warning);
          animation: pulse 1.5s infinite;
        }

        .connection-pill span:last-child {
          font-size: 0.72rem;
          color: var(--text-muted);
          font-weight: 500;
        }

        .message-feed {
          flex: 1;
          padding: 24px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .empty-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: var(--text-dim);
          gap: 12px;
        }

        .empty-icon-box {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid var(--border-glass);
          padding: 20px;
          border-radius: 50%;
          color: var(--text-muted);
        }

        .empty-chat h3 {
          font-size: 1.1rem;
          color: var(--text-main);
          font-weight: 600;
        }

        .empty-chat p {
          font-size: 0.88rem;
          max-width: 260px;
        }

        .message-row {
          display: flex;
          align-items: flex-end;
          gap: 12px;
          max-width: 75%;
        }

        .row-self {
          align-self: flex-end;
          flex-direction: row;
        }

        .row-other {
          align-self: flex-start;
          flex-direction: row;
        }

        .message-avatar {
          width: 32px;
          height: 32px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid var(--border-glass);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.18rem;
          flex-shrink: 0;
          margin-bottom: 2px;
        }

        .bubble-wrapper {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .sender-name {
          font-size: 0.76rem;
          font-weight: 600;
          color: var(--text-muted);
          margin-left: 12px;
        }

        .message-bubble {
          padding: 12px 16px;
          border-radius: 18px;
          position: relative;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          word-break: break-word;
        }

        .bubble-self {
          background: var(--gradient-primary);
          color: white;
          border-bottom-right-radius: 4px;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }

        .bubble-other {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-glass);
          color: var(--text-main);
          border-bottom-left-radius: 4px;
        }

        .message-text {
          font-size: 0.92rem;
          line-height: 1.4;
        }

        .message-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          margin-top: 6px;
          font-size: 0.68rem;
          opacity: 0.75;
        }

        .bubble-self .message-time {
          color: rgba(255, 255, 255, 0.8);
        }

        .bubble-other .message-time {
          color: var(--text-muted);
        }

        .status-receipt {
          display: flex;
          align-items: center;
        }

        .receipt-sent {
          color: rgba(255, 255, 255, 0.6);
        }

        .receipt-read {
          color: var(--color-secondary);
        }

        .typing-bubble {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          background: rgba(255, 255, 255, 0.02);
        }

        .typing-text {
          font-size: 0.8rem;
          color: var(--text-muted);
          font-style: italic;
        }

        .typing-dots {
          display: flex;
          gap: 3px;
        }

        .chat-input-bar {
          padding: 20px 24px;
          border-top: 1px solid var(--border-glass);
          background: rgba(10, 11, 24, 0.2);
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .input-field-wrapper {
          flex: 1;
        }

        .chat-input {
          width: 100%;
          border-radius: 14px;
          padding: 14px 18px;
          font-size: 0.92rem;
        }

        .send-btn {
          border-radius: 14px;
          padding: 14px 22px;
          height: 100%;
        }

        @media (max-width: 480px) {
          .btn-label {
            display: none;
          }
          .send-btn {
            padding: 14px;
          }
        }
      `}</style>
    </div>
  );
};

export default ChatWindow;
