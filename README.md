# NebulaChat 🚀

Welcome to **NebulaChat**, a real-time, dark-mode, glassmorphic chat application built with **React (Vite)** on the frontend and **Node.js, Express, and Socket.io** on the backend. This project features instant messaging, typing indicators, online/offline user directory, and persistent chat history.

---

## 📂 Project Structure

```text
realtime-chat-app/
├── backend/
│   ├── data/                 # Persistent storage (JSON database)
│   ├── src/
│   │   ├── controllers/      # Future scaling API controllers
│   │   ├── db/               # JSON-file-based repository layer (db.js)
│   │   ├── routes/           # REST endpoints definition (routes.js)
│   │   └── server.js         # Express app bootstrap & Socket.io server logic
│   ├── .env                  # Environment configurations
│   ├── package.json          # Node dependencies & launch scripts
│   └── package-lock.json
│
├── frontend/
│   ├── src/
│   │   ├── components/       # UI Components (Login.jsx, Sidebar.jsx, ChatWindow.jsx)
│   │   ├── context/          # React State Providers (SocketContext.jsx)
│   │   ├── App.jsx           # Dashboard assembly and router shell
│   │   ├── index.css         # Styling system (Glassmorphism & animations)
│   │   └── main.jsx          # React renderer entry point
│   ├── index.html            # Core page container with SEO meta
│   ├── package.json          # React dependencies & Vite scripts
│   └── vite.config.js        # Vite compiler configurations
│
└── README.md                 # Project handbook (this file!)
```

---

## 🛠️ Technical Stack & Dependencies

### Frontend (Client)
- **Vite + React**: Quick boot times, modern development workflow, and fast module replacement.
- **Socket.io Client**: Real-time event communication with the backend websocket server.
- **Lucide React**: Clean vector icon toolkit.
- **Vanilla CSS (Outfit Font)**: Dynamic glassmorphism layouts, custom scrollbars, and keyframe slide animations.

### Backend (Server)
- **Node.js + Express**: Scalable routing framework.
- **Socket.io Server**: WebSocket server orchestration.
- **CORS**: Handles cross-origin requests from the React client.
- **Dotenv**: Standard configuration variables.
- **fs/promises (Atomic Write)**: Lightweight local file storage mimicking a database repository.

---

## ⚙️ Project Setup & Installation

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).

### 1. Clone & Workspace Setup
Extract or download the workspace directory. We recommend running both the frontend and backend concurrently in separate terminals.

### 2. Backend Installation & Start
Navigate to the `backend/` directory:
```bash
cd backend
```

Install the dependencies:
```bash
# On Windows (PowerShell/CMD)
npm.cmd install

# On macOS/Linux
npm install
```

Start the dev server:
```bash
# Starts Node server at http://localhost:5000
npm start
```

### 3. Frontend Installation & Start
Open a **new** terminal session and navigate to the `frontend/` directory:
```bash
cd frontend
```

Install the dependencies:
```bash
# On Windows (PowerShell/CMD)
npm.cmd install

# On macOS/Linux
npm install
```

Start the local Vite development server:
```bash
# Starts local web app at http://localhost:5173
npm run dev
```

Open your browser and navigate to `http://localhost:5173`. You can open multiple browser tabs or incognito windows under different usernames to simulate a live multi-user chat room!

---

## 🌐 Environment Variables

### Backend (`backend/.env`)
Create a `.env` file in the root of the `backend/` folder (we have created a default one for you):
```ini
# Port where the Express and Socket.io server runs
PORT=5000

# Environment state
NODE_ENV=development
```

---

## 🎨 Design Decisions

### 1. Persistent Storage: JSON-file database vs. SQLite / MongoDB
As an intern, I wanted to ensure this application runs perfectly on **any developer's computer (especially Windows)** without complex installation steps.
- **Decision**: I built a custom, file-backed database layer (`backend/src/db/db.js`) that performs thread-safe, **atomic write operations** using Node's `fs/promises`.
- **Why**: Native SQLite (`sqlite3` / `better-sqlite3`) and MongoDB drivers require local C++ compilers (like MSBuild/node-gyp on Windows), which frequently fail to compile during `npm install`. The atomic JSON-file database provides **100% platform portability**, requires zero database engines to be running, and guarantees that chat history is saved and persists even if the server is restarted.

### 2. Immersive UI Theme (Dark Mode + Glassmorphism)
Instead of a generic, basic chat layout, I wanted to make the design feel premium and state-of-the-art:
- **Styling**: Utilized a modern `Outfit` typography face with a subtle gradient background (`indigo-to-cyan` accents).
- **Glassmorphism**: Translucent panels (`backdrop-filter: blur(16px)`) with thin borders mimic clean glass cards.
- **Transitions**: Smooth slide-in animations when messages load or when users send text, giving a tactile feel.

### 3. Typing Debounce Algorithm
To prevent the client from spamming WebSocket events during heavy typing:
- **Logic**: Implemented a 1.5-second debounce timer. When a user presses a key, the `typing` event is emitted. The system sets a timeout to emit `typing(false)` after 1.5 seconds of inactivity. This keeps network traffic low and typing indicators accurate.

---

## 🧠 Assumptions Made

1. **Dummy Authentication Model**: There is no password verification or database hashing. Users register their name and select an avatar. If the username is already active on another open socket, they share the chat state (like logging in on multiple devices).
2. **Global Chat Room**: All connected sockets share a single default chat lobby ("Main Atmosphere"). This allows instant multi-client verification without implementing complex multi-room systems in version 1.0.
3. **Local Dev URLs**: The frontend connects to `http://localhost:5000` for REST calls and websocket connection. If hosting in production, these variables can be mapped to environment targets.
