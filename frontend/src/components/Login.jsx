import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { MessageSquare, User, AlertCircle } from 'lucide-react';

const AVATAR_OPTIONS = [
  { emoji: '🦊', color: 'rgba(245, 158, 11, 0.2)', name: 'Fox' },
  { emoji: '🦄', color: 'rgba(236, 72, 153, 0.2)', name: 'Unicorn' },
  { emoji: '🐼', color: 'rgba(255, 255, 255, 0.1)', name: 'Panda' },
  { emoji: '🐯', color: 'rgba(239, 68, 68, 0.2)', name: 'Tiger' },
  { emoji: '🐨', color: 'rgba(16, 185, 129, 0.2)', name: 'Koala' },
  { emoji: '🦉', color: 'rgba(99, 102, 241, 0.2)', name: 'Owl' }
];

const Login = () => {
  const { loginAndConnect, error, setError } = useSocket();
  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0].emoji);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('Please enter a username to proceed.');
      return;
    }
    if (username.length > 15) {
      setError('Username must be 15 characters or less.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await loginAndConnect(username, selectedAvatar);
    } catch (err) {
      console.error('Failed to log in:', err);
      // Error state is managed by the context, but let's reset loading
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container animate-fade-in">
      <div className="login-card glass-panel">
        <div className="brand-header">
          <div className="logo-box">
            <MessageSquare size={32} className="logo-icon" />
          </div>
          <h1>NebulaChat</h1>
          <p>Enter the atmosphere of instant communication</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="username">Choose a Username</label>
            <div className="input-wrapper">
              <User size={18} className="input-icon" />
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Type your username..."
                className="glass-input"
                maxLength={15}
                disabled={isLoading}
                autoFocus
                autoComplete="off"
              />
            </div>
          </div>

          <div className="avatar-section">
            <label>Select your Avatar</label>
            <div className="avatar-grid">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => !isLoading && setSelectedAvatar(opt.emoji)}
                  className={`avatar-choice ${selectedAvatar === opt.emoji ? 'selected' : ''}`}
                  style={{
                    backgroundColor: opt.color,
                    borderColor: selectedAvatar === opt.emoji ? 'var(--color-primary)' : 'var(--border-glass)'
                  }}
                  disabled={isLoading}
                >
                  <span className="avatar-emoji">{opt.emoji}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="error-message">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="glass-btn login-btn" disabled={isLoading}>
            {isLoading ? (
              <>
                <span className="spinner"></span>
                Connecting to Space...
              </>
            ) : (
              'Enter Nebula'
            )}
          </button>
        </form>
      </div>

      <style>{`
        .login-container {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100vw;
          height: 100vh;
        }

        .login-card {
          width: 100%;
          max-width: 440px;
          padding: 40px;
          display: flex;
          flex-direction: column;
          gap: 30px;
        }

        .brand-header {
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }

        .logo-box {
          background: var(--gradient-primary);
          padding: 12px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 24px rgba(139, 92, 246, 0.4);
        }

        .logo-icon {
          color: #fff;
        }

        .brand-header h1 {
          font-size: 2.2rem;
          font-weight: 700;
          letter-spacing: -0.5px;
          background: var(--gradient-accent);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .brand-header p {
          color: var(--text-muted);
          font-size: 0.95rem;
        }

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .form-group label, .avatar-section label {
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .input-icon {
          position: absolute;
          left: 14px;
          color: var(--text-dim);
        }

        .input-wrapper input {
          width: 100%;
          padding-left: 44px;
        }

        .avatar-section {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .avatar-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
        }

        .avatar-choice {
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          border: 1px solid var(--border-glass);
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .avatar-choice:hover {
          transform: translateY(-2px) scale(1.05);
          box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        }

        .avatar-choice.selected {
          transform: translateY(-2px) scale(1.05);
          box-shadow: 0 0 12px rgba(139, 92, 246, 0.3);
          border-width: 2px;
        }

        .avatar-emoji {
          font-size: 1.6rem;
        }

        .error-message {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #ef4444;
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.2);
          border-radius: 10px;
          padding: 10px 12px;
          font-size: 0.85rem;
        }

        .login-btn {
          width: 100%;
          font-size: 1rem;
          padding: 14px;
          margin-top: 10px;
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-radius: 50%;
          border-top-color: #fff;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Login;
