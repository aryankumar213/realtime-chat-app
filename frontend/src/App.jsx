import React from 'react';
import { SocketProvider, useSocket } from './context/SocketContext';
import Login from './components/Login';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';

const ChatDashboard = () => {
  const { currentUser } = useSocket();

  if (!currentUser) {
    return <Login />;
  }

  return (
    <div className="chat-dashboard-container animate-fade-in">
      <div className="dashboard-layout glass-panel">
        <Sidebar />
        <ChatWindow />
      </div>

      <style>{`
        .chat-dashboard-container {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100vw;
          height: 100vh;
          padding: 24px;
        }

        .dashboard-layout {
          width: 100%;
          max-width: 1100px;
          height: 100%;
          max-height: 800px;
          display: flex;
          overflow: hidden;
          background: rgba(17, 18, 36, 0.4);
          border: 1px solid var(--border-glass);
          box-shadow: var(--shadow-glass);
        }

        @media (max-width: 768px) {
          .chat-dashboard-container {
            padding: 0;
          }
          
          .dashboard-layout {
            height: 100vh;
            max-height: 100vh;
            border-radius: 0;
            border: none;
          }
        }
      `}</style>
    </div>
  );
};

function App() {
  return (
    <SocketProvider>
      <ChatDashboard />
    </SocketProvider>
  );
}

export default App;
