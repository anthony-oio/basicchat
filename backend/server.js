const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();

// Comprehensive CORS and Security Headers
app.use((req, res, next) => {
  // CORS Headers
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');

  // Security Headers
  res.header('Content-Security-Policy', 
    "default-src 'self' https://basicchat.cc https://ws.basicchat.cc; " +
    "connect-src 'self' https://basicchat.cc https://ws.basicchat.cc ws://ws.basicchat.cc wss://ws.basicchat.cc;"
  );

  next();
});

app.use(cors({
  origin: [
    'https://basicchat.cc',
    'https://ws.basicchat.cc',
    'http://localhost:3000',
    'http://192.168.1.35:3000'
  ]
}));

// Status API endpoint
app.get('/status', (_req, res) => {
  const uptime = (Date.now() - serverStartTime) / 1000; // in seconds
  res.json({
    status: 'online',
    uptime: uptime,
    connectedClients: clients.size,
    testMode: testMode,
    roleColors: roleColors,
    timestamp: new Date().toISOString()
  });
});

// Statistics API endpoint
app.get('/statistics', (_req, res) => {
  const now = Date.now();
  const oneHourAgo = now - (60 * 60 * 1000);
  const oneDayAgo = now - (24 * 60 * 60 * 1000);
  const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000);

  // Helper function to filter by time range
  const filterByTime = (items, cutoffTime) => {
    return items.filter(item => new Date(item.timestamp).getTime() > cutoffTime);
  };

  // Get messages by time range
  const messagesLastHour = filterByTime(messageMetadata, oneHourAgo);
  const messagesLastDay = filterByTime(messageMetadata, oneDayAgo);
  const messagesLastWeek = filterByTime(messageMetadata, oneWeekAgo);

  // Count messages by role
  const countByRole = (messages) => {
    const counts = { Speaker: 0, Clerk: 0, 'Deputy Clerk': 0, Unknown: 0 };
    messages.forEach(msg => {
      counts[msg.role] = (counts[msg.role] || 0) + 1;
    });
    return counts;
  };

  // Get connection stats
  const connectionsLastHour = filterByTime(connectionMetadata, oneHourAgo);
  const connectionsLastDay = filterByTime(connectionMetadata, oneDayAgo);
  const connectionsLastWeek = filterByTime(connectionMetadata, oneWeekAgo);

  // Calculate average message length
  const avgMessageLength = (messages) => {
    if (messages.length === 0) return 0;
    const total = messages.reduce((sum, msg) => sum + msg.characterCount, 0);
    return Math.round(total / messages.length);
  };

  res.json({
    serverStartTime: new Date(serverStartTime).toISOString(),
    currentlyConnected: clients.size,
    totalMessages: messageMetadata.length,
    totalConnections: connectionMetadata.filter(c => c.type === 'connect').length,

    // Message counts by time period
    lastHour: {
      messageCount: messagesLastHour.length,
      messagesByRole: countByRole(messagesLastHour),
      avgMessageLength: avgMessageLength(messagesLastHour),
      connections: connectionsLastHour.filter(c => c.type === 'connect').length,
      disconnections: connectionsLastHour.filter(c => c.type === 'disconnect').length
    },

    lastDay: {
      messageCount: messagesLastDay.length,
      messagesByRole: countByRole(messagesLastDay),
      avgMessageLength: avgMessageLength(messagesLastDay),
      connections: connectionsLastDay.filter(c => c.type === 'connect').length,
      disconnections: connectionsLastDay.filter(c => c.type === 'disconnect').length
    },

    lastWeek: {
      messageCount: messagesLastWeek.length,
      messagesByRole: countByRole(messagesLastWeek),
      avgMessageLength: avgMessageLength(messagesLastWeek),
      connections: connectionsLastWeek.filter(c => c.type === 'connect').length,
      disconnections: connectionsLastWeek.filter(c => c.type === 'disconnect').length
    },

    // All-time stats
    allTime: {
      messageCount: messageMetadata.length,
      messagesByRole: countByRole(messageMetadata),
      avgMessageLength: avgMessageLength(messageMetadata)
    },

    // Timeline data for charting
    timeline: {
      messages: messageMetadata,
      connections: connectionMetadata
    }
  });
});

// Health check endpoint
app.get('/', (_req, res) => {
  res.send('Secure Messenger Server is Running');
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Store connected clients, messages, and compose text
const clients = new Map(); // Map of ws -> { id, role, hostname }
const messages = []; // Array of { role, text, timestamp, clientId }
let composeTexts = new Map(); // Map of clientId -> compose text
let serverStartTime = Date.now();
let testMode = false; // Global test mode setting
let roleColors = { // Global role colors setting
  'Speaker': '#000000',
  'Clerk': '#0000FF',
  'Deputy Clerk': '#008000',
  'Unknown': '#7C3AED'
};

// Statistics tracking (metadata only, no message content)
const STATS_FILE = path.join(__dirname, 'statistics-data.json');

// Load statistics from disk if available
let messageMetadata = []; // Array of { role, timestamp, characterCount, clientId }
let connectionMetadata = []; // Array of { timestamp, type: 'connect'|'disconnect', role, clientId }

const loadStatistics = () => {
  try {
    if (fs.existsSync(STATS_FILE)) {
      const data = fs.readFileSync(STATS_FILE, 'utf8');
      const stats = JSON.parse(data);
      messageMetadata = stats.messageMetadata || [];
      connectionMetadata = stats.connectionMetadata || [];
      console.log(`Loaded ${messageMetadata.length} message records and ${connectionMetadata.length} connection records from disk`);
    }
  } catch (error) {
    console.error('Error loading statistics:', error.message);
  }
};

const saveStatistics = () => {
  try {
    const stats = {
      messageMetadata,
      connectionMetadata,
      lastSaved: new Date().toISOString()
    };
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2), 'utf8');
  } catch (error) {
    console.error('Error saving statistics:', error.message);
  }
};

// Load statistics on startup
loadStatistics();

// WebSocket Connection Handler
wss.on('connection', (ws, req) => {
  // Extract browser/client info from User-Agent
  const userAgent = req.headers['user-agent'] || 'unknown';
  const browser = userAgent.includes('Chrome') ? 'Chrome' :
                  userAgent.includes('Firefox') ? 'Firefox' :
                  userAgent.includes('Safari') ? 'Safari' :
                  userAgent.includes('Edge') ? 'Edge' : 'Unknown';

  // Get client IP (prefer X-Forwarded-For from Cloudflare for real client IP)
  let clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  // X-Forwarded-For can be a comma-separated list, take the first (original client IP)
  if (clientIp.includes(',')) {
    clientIp = clientIp.split(',')[0].trim();
  }
  const cleanIp = clientIp.replace('::ffff:', '');
  const shortIp = cleanIp.includes('.') ?
    cleanIp.split('.').slice(-2).join('.') :
    cleanIp.split(':').pop();

  // Create initial client ID
  const randomId = Math.random().toString(36).substring(2, 6);
  let clientId = `${browser}-${shortIp}-${randomId}`;
  let clientInfo = {
    id: clientId,
    role: 'Unknown',
    hostname: null,
    ip: cleanIp,  // Store full IP for test mode identification
    sessionId: null  // Will be set when client sends identification
  };

  console.log(`[${clientId}] New WebSocket connection`);

  clients.set(ws, clientInfo);

  // Keepalive ping every 30 seconds to prevent Cloudflare timeout
  const pingInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }, 30000);

  // Handle pong responses
  ws.on('pong', () => {
    // Connection is alive
  });

  ws.on('message', (message) => {
    const messageStr = message.toString();

    try {
      const parsed = JSON.parse(messageStr);

      // Handle client identification
      if (parsed.type === '__client_info__') {
        clientInfo.hostname = parsed.hostname;
        clientInfo.role = parsed.role || 'Unknown';
        clientInfo.sessionId = parsed.sessionId || null;
        clientId = `${clientInfo.hostname || browser}-${randomId}`;
        clientInfo.id = clientId;
        console.log(`[${clientId}] Client identified - Role: ${clientInfo.role}, SessionID: ${clientInfo.sessionId}`);

        // Track connection metadata
        connectionMetadata.push({
          timestamp: new Date().toISOString(),
          type: 'connect',
          role: clientInfo.role,
          clientId: clientId
        });

        // Save statistics to disk
        saveStatistics();

        // Send current state to newly connected client
        ws.send(JSON.stringify({
          type: 'initial_state',
          messages: messages,
          composeTexts: Array.from(composeTexts.entries()).map(([id, data]) => ({
            clientId: id,
            text: data.text,
            role: data.role,
            ip: data.ip,
            sessionId: data.sessionId
          })),
          testMode: testMode,
          roleColors: roleColors
        }));
        return;
      }

      // Handle compose text updates
      if (parsed.type === 'compose_update') {
        composeTexts.set(clientId, {
          text: parsed.text,
          role: clientInfo.role,
          ip: clientInfo.ip,
          sessionId: clientInfo.sessionId
        });

        // Broadcast compose update to all other clients
        const composeUpdate = JSON.stringify({
          type: 'compose_update',
          clientId: clientId,
          text: parsed.text,
          role: clientInfo.role,
          ip: clientInfo.ip,
          sessionId: clientInfo.sessionId
        });

        clients.forEach((info, client) => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(composeUpdate);
          }
        });
        return;
      }

      // Handle message submission (Enter key)
      if (parsed.type === 'submit_message') {
        const timestamp = new Date().toISOString();
        const newMessage = {
          role: clientInfo.role,
          text: parsed.text,
          timestamp: timestamp,
          clientId: clientId,
          ip: clientInfo.ip,
          sessionId: clientInfo.sessionId
        };

        messages.push(newMessage);

        // Track message metadata (no content, just stats)
        messageMetadata.push({
          role: clientInfo.role,
          timestamp: timestamp,
          characterCount: parsed.text.length,
          clientId: clientId
        });

        // Save statistics to disk
        saveStatistics();

        // Clear compose text for this client
        composeTexts.delete(clientId);

        // Broadcast new message to all clients
        const messageUpdate = JSON.stringify({
          type: 'new_message',
          message: newMessage
        });

        clients.forEach((info, client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(messageUpdate);
          }
        });

        // Broadcast compose clear for this client
        const composeClear = JSON.stringify({
          type: 'compose_clear',
          clientId: clientId
        });

        clients.forEach((info, client) => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(composeClear);
          }
        });
        return;
      }

      // Handle clear compose (F9)
      if (parsed.type === 'clear_compose') {
        composeTexts.delete(clientId);

        // Broadcast to all clients to clear this user's compose
        const composeClear = JSON.stringify({
          type: 'compose_clear',
          clientId: clientId
        });

        clients.forEach((info, client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(composeClear);
          }
        });
        return;
      }

      // Handle clear all (F10)
      if (parsed.type === 'clear_all') {
        messages.length = 0; // Clear all messages
        composeTexts.clear(); // Clear all compose texts

        // Broadcast to all clients
        const clearAll = JSON.stringify({
          type: 'clear_all'
        });

        clients.forEach((info, client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(clearAll);
          }
        });
        return;
      }

      // Handle test mode toggle
      if (parsed.type === 'toggle_test_mode') {
        testMode = parsed.enabled;
        console.log(`Test mode ${testMode ? 'enabled' : 'disabled'}`);

        // Broadcast test mode change to all clients
        const testModeUpdate = JSON.stringify({
          type: 'test_mode_update',
          enabled: testMode
        });

        clients.forEach((info, client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(testModeUpdate);
          }
        });
        return;
      }

      // Handle role colors update
      if (parsed.type === 'update_role_colors') {
        roleColors = parsed.roleColors;
        console.log('Role colors updated:', roleColors);

        // Broadcast role colors change to all clients
        const roleColorsUpdate = JSON.stringify({
          type: 'role_colors_update',
          roleColors: roleColors
        });

        clients.forEach((info, client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(roleColorsUpdate);
          }
        });
        return;
      }

    } catch (e) {
      console.error(`[${clientId}] Error parsing message:`, e.message);
    }
  });

  ws.on('close', (code, reason) => {
    clearInterval(pingInterval);
    clients.delete(ws);
    composeTexts.delete(clientId);

    // Track disconnection metadata
    connectionMetadata.push({
      timestamp: new Date().toISOString(),
      type: 'disconnect',
      role: clientInfo.role,
      clientId: clientId,
      code: code
    });

    // Save statistics to disk
    saveStatistics();

    // Notify other clients that this user's compose is cleared
    const composeClear = JSON.stringify({
      type: 'compose_clear',
      clientId: clientId
    });

    clients.forEach((info, client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(composeClear);
      }
    });

    console.log(`[${clientId}] Client disconnected - Code: ${code}, Reason: ${reason || 'none'}`);
  });

  ws.on('error', (error) => {
    console.error(`[${clientId}] WebSocket error:`, error.message);
    clearInterval(pingInterval);
    clients.delete(ws);
    composeTexts.delete(clientId);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Basic Chat Server running on port ${PORT}`);
});