const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const logger = require('./logger');
const { ErrorResponse } = require('./errorResponse');

class NotificationService {
  constructor(server) {
    this.wss = new WebSocket.Server({ server, path: '/ws' });
    this.clients = new Map(); // userId -> Set of WebSocket connections
    this.setupWebSocket();
    logger.info('WebSocket server started');
  }

  setupWebSocket() {
    this.wss.on('connection', (ws, req) => {
      // Extract token from query parameters
      const token = req.url.split('token=')[1];
      
      try {
        if (!token) {
          throw new Error('No token provided');
        }

        // Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        // Add client to the map
        if (!this.clients.has(userId)) {
          this.clients.set(userId, new Set());
        }
        this.clients.get(userId).add(ws);

        logger.info(`Client connected: ${userId} (${this.clients.get(userId).size} connections)`);

        // Handle client disconnection
        ws.on('close', () => {
          if (this.clients.has(userId)) {
            this.clients.get(userId).delete(ws);
            
            // Remove user if no more connections
            if (this.clients.get(userId).size === 0) {
              this.clients.delete(userId);
            }
            
            logger.info(`Client disconnected: ${userId} (${this.clients.get(userId)?.size || 0} connections remaining)`);
          }
        });

        // Handle errors
        ws.on('error', (error) => {
          logger.error(`WebSocket error for user ${userId}:`, error);
        });

        // Send connection confirmation
        this.sendToUser(userId, {
          type: 'connection_established',
          message: 'WebSocket connection established',
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        logger.error('WebSocket connection error:', error);
        ws.close(1008, 'Authentication failed');
      }
    });
  }

  // Send notification to a specific user
  sendToUser(userId, data) {
    if (!this.clients.has(userId)) {
      return false;
    }

    const message = typeof data === 'string' ? data : JSON.stringify(data);
    let sent = false;

    this.clients.get(userId).forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        sent = true;
      }
    });

    return sent;
  }

  // Send notification to multiple users
  sendToUsers(userIds, data) {
    const results = [];
    const message = typeof data === 'string' ? data : JSON.stringify(data);

    userIds.forEach(userId => {
      if (this.clients.has(userId)) {
        let sent = false;
        
        this.clients.get(userId).forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(message);
            sent = true;
          }
        });
        
        results.push({ userId, sent });
      } else {
        results.push({ userId, sent: false });
      }
    });

    return results;
  }

  // Broadcast to all connected clients
  broadcast(data) {
    const message = typeof data === 'string' ? data : JSON.stringify(data);
    let count = 0;

    this.clients.forEach((connections, userId) => {
      connections.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
          count++;
        }
      });
    });

    return { sent: count > 0, count };
  }

  // Check if a user is online
  isUserOnline(userId) {
    return this.clients.has(userId) && this.clients.get(userId).size > 0;
  }

  // Get online users
  getOnlineUsers() {
    return Array.from(this.clients.keys());
  }

  // Get connection count for a user
  getUserConnectionCount(userId) {
    return this.clients.has(userId) ? this.clients.get(userId).size : 0;
  }

  // Close all connections for a user
  disconnectUser(userId) {
    if (this.clients.has(userId)) {
      this.clients.get(userId).forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.close(1000, 'User session ended');
        }
      });
      this.clients.delete(userId);
      return true;
    }
    return false;
  }

  // Close all connections
  close() {
    this.wss.close(() => {
      logger.info('WebSocket server closed');
    });
  }
}

// Singleton instance
let notificationService = null;

// Initialize the notification service
const initNotificationService = (server) => {
  if (!notificationService) {
    notificationService = new NotificationService(server);
  }
  return notificationService;
};

// Get the notification service instance
const getNotificationService = () => {
  if (!notificationService) {
    throw new Error('Notification service not initialized. Call initNotificationService first.');
  }
  return notificationService;
};

module.exports = {
  initNotificationService,
  getNotificationService,
  NotificationService,
};
