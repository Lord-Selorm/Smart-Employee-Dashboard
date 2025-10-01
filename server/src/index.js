require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const http = require('http');
const fs = require('fs');

// Import database configuration and models
const { sequelize, testConnection, syncDatabase, closeConnection, db } = require('./config/database');
const createAdminUser = require('./utils/createAdminUser');

// Import routes
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const attendanceRoutes = require('./routes/attendance');

// Import middleware
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

// Initialize express app
const app = express();
const server = http.createServer(app);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(helmet());

// Logging middleware
// Serve static files from the public directory
app.use(express.static(path.join(__dirname, '../../public')));

// Serve login page for root path when not authenticated
app.get('/', (req, res, next) => {
  // In a real app, check authentication properly
  const isAuthenticated = true; // This would come from session/token
  
  if (isAuthenticated) {
    res.sendFile(path.join(__dirname, '../../public/index.html'));
  } else {
    res.redirect('/login.html');
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Initialize server
const PORT = process.env.PORT || 5000;
let isShuttingDown = false;

// Graceful shutdown handler
const gracefulShutdown = async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  
  console.log('\n🛑 Shutting down server...');
  
  try {
    // Close the HTTP server
    await new Promise((resolve) => server.close(resolve));
    console.log('✅ HTTP server closed');
    
    // Close database connection
    await closeConnection();
    
    console.log('👋 Server shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
};

// Handle process termination signals
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️  Unhandled Rejection at:', promise, 'reason:', reason);
  // Consider logging to an external service in production
});

// Handle uncaught exceptions

// Start the server
const startServer = async () => {
  try {
    console.log('🚀 Starting server...');
    
    // Test database connection
    console.log('🔌 Testing database connection...');
    const isConnected = await testConnection();
    if (!isConnected) {
      throw new Error('Failed to connect to the database');
    }
    console.log('✅ Database connection established');
    
    // Sync database models
    console.log('🔄 Syncing database models...');
    await syncDatabase(process.env.NODE_ENV === 'development');
    
    // Create admin user if it doesn't exist
    console.log('👨‍💼 Setting up admin user...');
    await createAdminUser();
    
    // Start listening
    await new Promise((resolve) => {
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        console.log(`📊 Database: ${process.env.DB_NAME || 'sqlite'} (${process.env.NODE_ENV || 'development'})`);
        console.log(`🔗 API URL: http://localhost:${PORT}/api`);
        console.log(`👤 Admin login: ${process.env.ADMIN_EMAIL || 'admin@example.com'}`);
        resolve();
      });
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    if (error.original) {
      console.error('Original error:', error.original);
    }
    await gracefulShutdown();
  }
};

// Start the application
startServer();

// Export for testing
module.exports = { app, server, db };
