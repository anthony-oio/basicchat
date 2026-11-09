# Basic Chat - As-Built Documentation

**Document Type:** Enterprise Architecture As-Built
**Version:** 2.0
**Last Updated:** 2025-11-29
**Classification:** Internal

---

## Executive Summary

Basic Chat is a real-time collaborative messaging platform designed for legislative chamber environments. The system enables role-based communication with live compose synchronization, allowing multiple participants to see messages as they are being typed. The platform is accessible via web browsers without requiring software installation.

---

## 1. System Overview

### 1.1 Purpose
Basic Chat provides a lightweight, real-time communication tool optimized for environments requiring:
- Role-based message attribution (Speaker, Clerk, Deputy Clerk)
- Live visibility of message composition across all connected clients
- Minimal latency for time-sensitive communications
- Browser-based access with no client installation

### 1.2 Public Access Points
| Endpoint | URL | Purpose |
|----------|-----|---------|
| Web Application | https://basicchat.zerostep.cc | Primary user interface |
| WebSocket API | wss://basicchat.zerostep.cc | Real-time messaging endpoint (same origin) |

---

## 2. Architecture

### 2.1 High-Level Architecture Diagram

```
                                    ┌─────────────────────────────────┐
                                    │         CLOUDFLARE              │
                                    │   (DNS, CDN, SSL Termination)   │
                                    └─────────────┬───────────────────┘
                                                  │
                              ┌───────────────────┼───────────────────┐
                              │                   │                   │
                              ▼                   ▼                   ▼
                    ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
                    │   Browser #1    │ │   Browser #2    │ │   Browser #N    │
                    │   (React SPA)   │ │   (React SPA)   │ │   (React SPA)   │
                    └────────┬────────┘ └────────┬────────┘ └────────┬────────┘
                             │                   │                   │
                             │ HTTPS (3000)      │                   │
                             ▼                   ▼                   ▼
                    ┌─────────────────────────────────────────────────────────┐
                    │                    CLOUDFLARE TUNNEL                     │
                    │              (Secure Ingress to Host Server)             │
                    └─────────────────────────┬───────────────────────────────┘
                                              │
                    ┌─────────────────────────┼───────────────────────────────┐
                    │                   HOST SERVER                            │
                    │  ┌──────────────────────┴────────────────────────────┐  │
                    │  │                                                    │  │
                    │  │  ┌────────────────────┐  ┌─────────────────────┐  │  │
                    │  │  │   FRONTEND         │  │   BACKEND           │  │  │
                    │  │  │   React App        │  │   Node.js           │  │  │
                    │  │  │   Port 3000        │  │   Port 5000         │  │  │
                    │  │  │                    │  │                     │  │  │
                    │  │  │  ┌──────────────┐  │  │  ┌───────────────┐  │  │  │
                    │  │  │  │ Chat.js      │  │  │  │ WebSocket     │  │  │  │
                    │  │  │  │ Status.js    │◄─┼──┼─►│ Server        │  │  │  │
                    │  │  │  │ Settings.js  │  │  │  │               │  │  │  │
                    │  │  │  └──────────────┘  │  │  └───────┬───────┘  │  │  │
                    │  │  │                    │  │          │          │  │  │
                    │  │  └────────────────────┘  │  ┌───────▼───────┐  │  │  │
                    │  │                          │  │ Statistics    │  │  │  │
                    │  │                          │  │ (JSON File)   │  │  │  │
                    │  │                          │  └───────────────┘  │  │  │
                    │  │                          └─────────────────────┘  │  │
                    │  │                                                    │  │
                    │  │                    systemd Services                │  │
                    │  └────────────────────────────────────────────────────┘  │
                    │                                                          │
                    └──────────────────────────────────────────────────────────┘
```

### 2.2 Component Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND (React SPA)                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐  │
│  │   App.js    │    │  Chat.js    │    │ Settings.js │    │  Status.js  │  │
│  │  (Router)   │───►│  (Main UI)  │    │ (Config)    │    │ (Analytics) │  │
│  └─────────────┘    └──────┬──────┘    └─────────────┘    └─────────────┘  │
│                            │                                                 │
│                     ┌──────▼──────┐                                         │
│                     │  WebSocket  │                                         │
│                     │   Client    │                                         │
│                     └──────┬──────┘                                         │
└────────────────────────────┼────────────────────────────────────────────────┘
                             │ WSS
┌────────────────────────────┼────────────────────────────────────────────────┐
│                            ▼           BACKEND (Node.js)                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         server.js                                    │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────┐   │   │
│  │  │ Express HTTP  │  │  WebSocket    │  │   State Management    │   │   │
│  │  │   Server      │  │   Server (ws) │  │                       │   │   │
│  │  │               │  │               │  │  - clients Map        │   │   │
│  │  │  /status API  │  │  Bidirectional│  │  - messages Array     │   │   │
│  │  │  CORS Headers │  │  Messaging    │  │  - composeTexts Map   │   │   │
│  │  │  CSP Headers  │  │  Broadcasting │  │  - testMode Boolean   │   │   │
│  │  └───────────────┘  └───────────────┘  │  - roleColors Object  │   │   │
│  │                                         └───────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    statistics-data.json                              │   │
│  │         (Persistent storage for message/connection metadata)         │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.3 Deployment Architecture

| Layer | Technology | Purpose |
|-------|------------|---------|
| CDN/Proxy | Cloudflare | DNS management, SSL termination, DDoS protection |
| Ingress | Cloudflare Tunnel | Secure tunnel from Cloudflare to host server |
| Application | Node.js + React | Frontend SPA and WebSocket backend |
| Process Management | systemd | Service lifecycle management, auto-restart |
| Host OS | Ubuntu Linux | Server operating system |

---

## 3. Technology Stack

### 3.1 Backend Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| Node.js | 18.x+ | JavaScript runtime environment |
| Express.js | 4.x | HTTP server framework |
| ws | 8.x | WebSocket server library |
| cors | 2.x | Cross-Origin Resource Sharing middleware |

### 3.2 Frontend Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.x | Component-based UI framework |
| React Router | 6.x | Client-side routing |
| Create React App | 5.x | Build toolchain and development server |

### 3.3 Infrastructure Technologies

| Technology | Purpose |
|------------|---------|
| Cloudflare | DNS, SSL, CDN, Tunnel |
| systemd | Linux service management |
| Ubuntu Linux | Host operating system |

---

## 4. Features

### 4.1 Core Features

| Feature | Description |
|---------|-------------|
| **Real-time Messaging** | Instant message delivery to all connected clients via WebSocket |
| **Live Compose Sync** | See what other users are typing before they submit |
| **Role-based Identity** | Messages attributed to roles (Speaker, Clerk, Deputy Clerk) |
| **Role Colour Coding** | Visual differentiation of messages by role with configurable colours |
| **Dual-window Interface** | Separate areas for message history and live composition |

### 4.2 User Interface Features

| Feature | Description |
|---------|-------------|
| **Expandable Compose Window** | Toggle between compact (200px) and expanded (500px) views |
| **Keyboard Shortcuts** | F6/F7 (font size), F9 (clear compose), F10 (clear all), Enter (send) |
| **Clickable Action Labels** | Footer labels act as buttons for keyboard shortcut actions |
| **Auto-scroll** | Message window automatically scrolls to show newest messages |
| **Font Size Control** | Adjustable font size (12px - 48px range) |

### 4.3 Administrative Features

| Feature | Description |
|---------|-------------|
| **Test Mode** | Displays client identifiers (IP address, session ID) for troubleshooting |
| **Server-side Role Colours** | Colour settings synchronized across all clients |
| **Statistics Dashboard** | Message and connection analytics with timeline visualizations |
| **Persistent Statistics** | Connection and message metadata survives server restarts |

### 4.4 Client Identification

| Identifier | Storage | Purpose |
|------------|---------|---------|
| Session ID | localStorage | Persistent animal name + random suffix (e.g., "Elephant-A3F9K") |
| IP Address | Server-side | Extracted from X-Forwarded-For header (Cloudflare) |
| Client ID | Server-side | Generated per WebSocket connection |

### 4.5 Settings (Configurable)

| Setting | Scope | Storage | Description |
|---------|-------|---------|-------------|
| User Role | Per-client | localStorage | Speaker, Clerk, Deputy Clerk, or custom |
| Character Limit | Per-client | localStorage | Auto-send threshold (100-5000 chars) |
| Test Mode | Global | Server memory | Enable/disable diagnostic information |
| Role Colours | Global | Server memory | Customizable colour per role |

---

## 5. Data Architecture

### 5.1 Data Flow

```
┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│   Client A   │         │    Server    │         │   Client B   │
│              │         │              │         │              │
│  Compose     │ ──WSS──►│  Broadcast   │──WSS───►│  Display     │
│  Message     │         │  to All      │         │  Live Text   │
│              │         │              │         │              │
│  Submit      │ ──WSS──►│  Store &     │──WSS───►│  Display     │
│  (Enter)     │         │  Broadcast   │         │  Message     │
└──────────────┘         └──────────────┘         └──────────────┘
```

### 5.2 Server-side Data Structures

| Structure | Type | Persistence | Contents |
|-----------|------|-------------|----------|
| `clients` | Map | Memory | Active WebSocket connections with client metadata |
| `messages` | Array | Memory | Submitted message history (role, text, timestamp, clientId) |
| `composeTexts` | Map | Memory | Current compose text per client |
| `messageMetadata` | Array | File (JSON) | Message statistics (role, timestamp, character count) |
| `connectionMetadata` | Array | File (JSON) | Connection events (connect/disconnect, role, timestamp) |

### 5.3 Client-side Storage (localStorage)

| Key | Value | Purpose |
|-----|-------|---------|
| `userRole` | String | Persisted role selection |
| `persistentSessionId` | String | Unique client identifier (animal-XXXXX format) |
| `characterLimit` | Number | Auto-send character threshold |

---

## 6. Security Architecture

### 6.1 Transport Security

| Layer | Implementation |
|-------|----------------|
| External | HTTPS/WSS via Cloudflare SSL termination |
| Internal | Cloudflare Tunnel (encrypted) |

### 6.2 Security Headers

| Header | Value | Purpose |
|--------|-------|---------|
| Content-Security-Policy | Restrictive policy | Prevent XSS, limit resource origins |
| X-Content-Type-Options | nosniff | Prevent MIME sniffing |
| X-Frame-Options | DENY | Prevent clickjacking |
| X-XSS-Protection | 1; mode=block | Enable XSS filter |

### 6.3 CORS Policy

Allowed origins:
- `https://basicchat.zerostep.cc`
- `http://localhost:3000`
- `http://192.168.1.35:3000`

### 6.4 Security Considerations

| Consideration | Current State |
|---------------|---------------|
| Authentication | Not implemented - open access |
| Authorization | Not implemented - all users equal |
| Message Encryption | Transport-level only (TLS) |
| Audit Logging | Statistics metadata only (no message content) |
| Rate Limiting | Not implemented |

---

## 7. Integration Points

### 7.1 API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/` | GET | Health check (returns "Basic Chat Server is running") |
| `/status` | GET | Server status and statistics |

### 7.2 WebSocket Protocol

**Connection:** `wss://basicchat.zerostep.cc` (same host as the web application)

**Message Types (Client to Server):**
| Type | Purpose |
|------|---------|
| `__client_info__` | Client identification on connect |
| `compose_update` | Real-time typing broadcast |
| `submit_message` | Final message submission |
| `clear_compose` | Clear own compose text |
| `clear_all` | Clear all messages (broadcast) |
| `set_test_mode` | Toggle test mode |
| `set_role_color` | Update role colour |

**Message Types (Server to Client):**
| Type | Purpose |
|------|---------|
| `initial_state` | Full state on connect |
| `new_message` | Broadcast new message |
| `compose_update` | Broadcast typing from others |
| `compose_clear` | Broadcast compose cleared |
| `clear_all` | Broadcast full clear |
| `test_mode_update` | Test mode state change |
| `role_color_update` | Role colour change |

---

## 8. Operational Characteristics

### 8.1 Service Management

| Service | Unit Name | Port |
|---------|-----------|------|
| Frontend | basicchat-frontend.service | 3000 |
| Backend | basicchat-backend.service | 5000 |

### 8.2 Recovery Behaviour

| Scenario | Behaviour |
|----------|-----------|
| Service crash | Auto-restart after 10 seconds (systemd) |
| Server reboot | Services start automatically (systemd enabled) |
| Statistics | Persisted to disk, loaded on restart |
| Messages | Lost on restart (in-memory only) |

### 8.3 Monitoring

| Metric | Source |
|--------|--------|
| Service status | `systemctl status` |
| Application logs | `journalctl -u <service>` |
| Connection count | `/status` API endpoint |
| Message statistics | Statistics dashboard (`/status` page) |

---

## 9. Performance Characteristics

### 9.1 Current Capacity

| Metric | Limit |
|--------|-------|
| Concurrent connections | Limited by server memory and Node.js defaults |
| Message history | Unbounded (in-memory) |
| Compose text size | 600 characters default (configurable) |

### 9.2 Latency

| Operation | Expected Latency |
|-----------|------------------|
| Message delivery | <100ms (local network) |
| Compose sync | <50ms (WebSocket) |
| Initial page load | ~2-3 seconds |

---

## 10. Directory Structure

```
/home/anthony/basicchat/
├── backend/
│   ├── server.js                 # WebSocket server application
│   ├── statistics-data.json      # Persistent statistics storage
│   ├── package.json              # Backend dependencies
│   └── node_modules/             # Installed packages
├── frontend/
│   ├── src/
│   │   ├── App.js                # Router configuration
│   │   ├── App.css               # Global styles
│   │   ├── Chat.js               # Main chat component
│   │   ├── Settings.js           # Settings component
│   │   ├── Status.js             # Statistics component
│   │   └── Status.css            # Statistics styles
│   ├── public/
│   │   ├── index.html            # HTML template
│   │   ├── manifest.json         # PWA manifest
│   │   └── favicon.ico           # Application icon
│   ├── package.json              # Frontend dependencies
│   └── node_modules/             # Installed packages
└── AS-BUILT-DOCUMENTATION.md     # This document
```

---

## 11. Known Limitations

| Limitation | Impact | Potential Mitigation |
|------------|--------|----------------------|
| No authentication | Anyone can access and send messages | Implement user authentication |
| In-memory messages | Messages lost on restart | Add database persistence |
| Single server | No horizontal scaling | Implement clustering or message broker |
| No message history limit | Memory growth over time | Add message retention policy |
| No rate limiting | Potential abuse | Implement request throttling |

---

## 12. Future Considerations

### 12.1 Scalability Options
- Database integration (PostgreSQL, MongoDB) for message persistence
- Redis for session management and pub/sub
- Load balancer for horizontal scaling
- Message queue (RabbitMQ, Kafka) for decoupled processing

### 12.2 Feature Roadmap Candidates
- User authentication and authorization
- Private rooms/channels
- Message search and filtering
- File attachments
- Desktop/mobile notifications
- Message editing and deletion
- Export functionality
- Admin dashboard

---

## Appendix A: Service Configuration

### Backend Service (`/etc/systemd/system/basicchat-backend.service`)
```ini
[Unit]
Description=BasicChat WebSocket Backend
After=network.target

[Service]
Type=simple
User=anthony
WorkingDirectory=/home/anthony/basicchat/backend
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### Frontend Service (`/etc/systemd/system/basicchat-frontend.service`)
```ini
[Unit]
Description=BasicChat React Frontend
After=network.target

[Service]
Type=simple
User=anthony
WorkingDirectory=/home/anthony/basicchat/frontend
Environment="NODE_ENV=development"
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

---

## Appendix B: Status API Response

```json
{
  "status": "online",
  "uptime": 3600.5,
  "connectedClients": 5,
  "timestamp": "2025-11-29T00:00:00.000Z",
  "testMode": false,
  "roleColors": {
    "Speaker": "#000000",
    "Clerk": "#0000FF",
    "Deputy Clerk": "#008000",
    "Unknown": "#FF0000"
  }
}
```

---

**Document Control**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-11-28 | anthony | Initial documentation |
| 2.0 | 2025-11-29 | anthony | Enterprise architecture format, added diagrams, technology stack, security architecture |
