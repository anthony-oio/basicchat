# BasicChat

A real-time collaborative messaging platform with live compose synchronization. Users can see messages as they are being typed, with role-based message attribution.

## Features

- Real-time messaging via WebSocket
- Live compose sync - see what others are typing before they send
- Role-based identity (Speaker, Clerk, Deputy Clerk, or custom)
- Configurable role colors
- Statistics dashboard
- Keyboard shortcuts (F6/F7 font size, F9 clear compose, F10 clear all)

## Prerequisites

- Node.js 18.x or higher
- npm

## Quick Start (Development)

### 1. Clone the repository

```bash
git clone https://github.com/anthony-oio/basicchat.git
cd basicchat
```

### 2. Install dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Start the backend

```bash
cd backend
npm start
```

The WebSocket server will start on port 5000.

### 4. Start the frontend

In a new terminal:

```bash
cd frontend
npm start
```

The React app will start on port 3000. Open http://localhost:3000 in your browser.

## Production Deployment (systemd)

For running as a service on Linux with systemd:

### 1. Create service files

Create `/tmp/basicchat-backend.service`:

```ini
[Unit]
Description=BasicChat WebSocket Backend
After=network.target

[Service]
Type=simple
User=YOUR_USERNAME
WorkingDirectory=/path/to/basicchat/backend
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Create `/tmp/basicchat-frontend.service`:

```ini
[Unit]
Description=BasicChat React Frontend
After=network.target

[Service]
Type=simple
User=YOUR_USERNAME
WorkingDirectory=/path/to/basicchat/frontend
Environment="NODE_ENV=development"
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### 2. Install and start services

```bash
# Copy service files
sudo cp /tmp/basicchat-backend.service /etc/systemd/system/
sudo cp /tmp/basicchat-frontend.service /etc/systemd/system/

# Reload systemd and enable services
sudo systemctl daemon-reload
sudo systemctl enable basicchat-backend.service basicchat-frontend.service

# Start services
sudo systemctl start basicchat-backend.service basicchat-frontend.service
```

### 3. Check status

```bash
sudo systemctl status basicchat-backend.service
sudo systemctl status basicchat-frontend.service
```

## Useful Commands

```bash
# View logs
sudo journalctl -u basicchat-backend -f
sudo journalctl -u basicchat-frontend -f

# Restart services
sudo systemctl restart basicchat-backend
sudo systemctl restart basicchat-frontend

# Stop services
sudo systemctl stop basicchat-backend
sudo systemctl stop basicchat-frontend
```

## Project Structure

```
basicchat/
├── backend/
│   ├── server.js           # WebSocket server
│   ├── package.json        # Backend dependencies
│   └── statistics-data.json # Persistent statistics (generated)
├── frontend/
│   ├── src/
│   │   ├── App.js          # Router configuration
│   │   ├── Chat.js         # Main chat component
│   │   ├── Status.js       # Statistics dashboard
│   │   └── ...
│   ├── public/
│   └── package.json        # Frontend dependencies
├── install-services.sh     # Service installation helper
├── viewconsole.sh          # Log viewer helper
└── AS-BUILT-DOCUMENTATION.md # Detailed technical documentation
```

## Configuration

The frontend automatically detects whether it's running locally or in production:
- **Local**: Connects to `ws://localhost:5000`
- **Production**: Connects to `wss://basicchat.zerostep.cc` (same origin as the page, via `window.location.host`)

To customize the WebSocket URL, modify the connection logic in `frontend/src/Chat.js`.

## License

MIT
