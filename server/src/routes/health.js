const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { ApiResponse } = require('../utils/apiResponse');

// Health check endpoint
router.get('/', async (req, res) => {
  try {
    // Check database connection
    const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    
    // Check memory usage
    const memoryUsage = process.memoryUsage();
    
    // Get uptime
    const uptime = process.uptime();
    
    // Get environment
    const env = process.env.NODE_ENV || 'development';
    
    // Prepare response
    const healthCheck = {
      status: 'UP',
      timestamp: new Date().toISOString(),
      uptime: `${Math.floor(uptime / 60)} minutes ${Math.floor(uptime % 60)} seconds`,
      database: {
        status: dbStatus,
        url: mongoose.connection.host,
        name: mongoose.connection.name
      },
      memory: {
        rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)} MB`,
        heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
        heapUsed: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`,
        external: memoryUsage.external ? `${(memoryUsage.external / 1024 / 1024).toFixed(2)} MB` : 'N/A'
      },
      environment: env,
      nodeVersion: process.version
    };
    
    return new ApiResponse(200, healthCheck).send(res);
  } catch (error) {
    console.error('Health check failed:', error);
    return new ApiResponse(500, { status: 'DOWN', error: error.message }).send(res);
  }
});

// Simple ping endpoint
router.get('/ping', (req, res) => {
  res.status(200).send('pong');
});

module.exports = router;
