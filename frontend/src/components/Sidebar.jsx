import React from 'react';
import { useSocket } from '../context/SocketContext';
import { Users, LogOut, Radio } from 'lucide-react';

const Sidebar = () => {
  const { currentUser, onlineUsers, logout, isConnected } = useSocket();

  // Filter out the current user so they don't show twice
  const otherUsers = onlineUsers.filter(u => u.username !== currentUser?.username);

  return (
    <div className="sidebar glass-panel">
      {/* Current User Profile Header */}
      <div className="profile-section">
        <div className="user-profile">
          <div className="avatar-badge">
            <span className="profile-avatar">{currentUser?.avatar}</span>
            <span className={`status-dot ${isConnected ? 'online' : 'offline'}`}></span>
          </div>
          <div className="profile-details">
            <h3>{currentUser?.username}</h3>
            <span>{isConnected ? 'Connected' : 'Offline'}</span>
          </div>
        </div>
        <button 
          onClick={logout} 
          className="logout-btn" 
          title="Sign Out"
        >
          <LogOut size={18} />
        </button>
      </div>

      {/* Online/Active Users List */}
      <div className="directory-section">
        <div className="directory-header">
          <Users size={16} />
          <h4>Online Users ({onlineUsers.length})</h4>
          {isConnected && <Radio size={12} className="pulse-icon" />}
        </div>

        <div className="users-list">
          {/* Always display yourself at the top of the list if online */}
          {currentUser && (
            <div className="user-card self-card">
              <div className="user-avatar-wrapper">
                <span className="user-avatar">{currentUser.avatar}</span>
                <span className="status-indicator online"></span>
              </div>
              <div className="user-info">
                <span className="username">{currentUser.username}</span>
                <span className="user-tag">You</span>
              </div>
            </div>
          )}

          {/* Display other online users */}
          {otherUsers.map((user) => (
            <div key={user.username} className="user-card animate-fade-in">
              <div className="user-avatar-wrapper">
                <span className="user-avatar">{user.avatar}</span>
                <span className="status-indicator online"></span>
              </div>
              <div className="user-info">
                <span className="username">{user.username}</span>
              </div>
            </div>
          ))}

          {otherUsers.length === 0 && (
            <div className="empty-directory">
              <p>No other active crew members online.</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .sidebar {
          width: 280px;
          height: 100%;
          border-radius: 20px 0 0 20px;
          display: flex;
          flex-direction: column;
          border-right: none;
          background: var(--bg-sidebar);
        }

        .profile-section {
          padding: 20px;
          border-bottom: 1px solid var(--border-glass);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .user-profile {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .avatar-badge {
          position: relative;
          width: 44px;
          height: 44px;
          background: rgba(255, 255, 255, 0.05);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.6rem;
          border: 1px solid var(--border-glass);
        }

        .status-dot {
          position: absolute;
          bottom: 0;
          right: 0;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          border: 2px solid #0f1020;
        }

        .status-dot.online {
          background-color: var(--color-success);
        }

        .status-dot.offline {
          background-color: var(--text-dim);
        }

        .profile-details h3 {
          font-size: 0.95rem;
          font-weight: 600;
          color: var(--text-main);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 130px;
        }

        .profile-details span {
          font-size: 0.75rem;
          color: var(--text-muted);
        }

        .logout-btn {
          background: transparent;
          border: none;
          color: var(--text-dim);
          cursor: pointer;
          padding: 8px;
          border-radius: 8px;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .logout-btn:hover {
          color: #ef4444;
          background: rgba(239, 68, 68, 0.1);
        }

        .directory-section {
          flex: 1;
          display: flex;
          flex-direction: column;
          padding: 20px;
          overflow: hidden;
        }

        .directory-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 16px;
          color: var(--text-muted);
        }

        .directory-header h4 {
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          flex: 1;
        }

        .pulse-icon {
          color: var(--color-success);
          animation: pulse 2s infinite;
        }

        .users-list {
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-right: 4px;
        }

        .user-card {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.01);
          border: 1px solid transparent;
          transition: all 0.2s ease;
        }

        .user-card:hover {
          background: rgba(255, 255, 255, 0.03);
          border-color: var(--border-glass);
        }

        .self-card {
          background: rgba(139, 92, 246, 0.05);
          border-color: rgba(139, 92, 246, 0.1);
        }

        .self-card:hover {
          background: rgba(139, 92, 246, 0.08);
          border-color: rgba(139, 92, 246, 0.2);
        }

        .user-avatar-wrapper {
          position: relative;
          width: 36px;
          height: 36px;
          background: rgba(255, 255, 255, 0.04);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.3rem;
          border: 1px solid var(--border-glass);
        }

        .status-indicator {
          position: absolute;
          bottom: -1px;
          right: -1px;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          border: 1px solid #111224;
          background-color: var(--color-success);
        }

        .user-info {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          overflow: hidden;
        }

        .username {
          font-size: 0.88rem;
          font-weight: 500;
          color: var(--text-main);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .user-tag {
          font-size: 0.7rem;
          padding: 2px 6px;
          border-radius: 4px;
          background: var(--gradient-primary);
          color: white;
          font-weight: 600;
        }

        .empty-directory {
          text-align: center;
          padding: 30px 10px;
          color: var(--text-dim);
          font-size: 0.82rem;
        }
      `}</style>
    </div>
  );
};

export default Sidebar;
