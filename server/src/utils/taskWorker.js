const { parentPort, workerData, isMainThread } = require('worker_threads');
const path = require('path');
const { promisify } = require('util');
const logger = require('./logger');

// This file should only be run as a worker thread
if (isMainThread) {
  throw new Error('This script must be run as a worker thread');
}

// Helper function to send messages to the parent
const sendMessage = (type, data = {}) => {
  if (parentPort) {
    parentPort.postMessage({ type, ...data });
  }
};

// Helper function to log messages from the worker
const log = (level, message) => {
  sendMessage('log', { level, message });
};

// Helper function to update task progress
const updateProgress = (value) => {
  sendMessage('progress', { value });
};

// Main worker function
async function runTask() {
  const { taskType, handlerPath, data, timeout } = workerData;
  
  try {
    log('info', `Starting task: ${taskType}`);
    updateProgress(10);
    
    // Dynamic import of the task handler
    const taskHandler = require(handlerPath);
    
    if (typeof taskHandler !== 'function') {
      throw new Error(`Task handler for ${taskType} must export a function`);
    }
    
    // Set up timeout
    let timeoutId;
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error(`Task ${taskType} timed out after ${timeout}ms`));
      }, timeout);
    });
    
    // Execute the task with timeout
    const taskPromise = (async () => {
      try {
        const result = await taskHandler(data, { log, updateProgress });
        clearTimeout(timeoutId);
        return result;
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    })();
    
    // Race between task and timeout
    const result = await Promise.race([taskPromise, timeoutPromise]);
    
    updateProgress(100);
    log('info', `Task ${taskType} completed successfully`);
    return result;
    
  } catch (error) {
    log('error', `Task ${taskType} failed: ${error.message}`);
    throw error;
  }
}

// Handle messages from the parent
if (parentPort) {
  parentPort.on('message', async (message) => {
    if (message.type === 'start') {
      try {
        const result = await runTask();
        parentPort.postMessage({ type: 'complete', result });
        process.exit(0);
      } catch (error) {
        parentPort.postMessage({ 
          type: 'error', 
          error: {
            message: error.message,
            stack: error.stack,
            name: error.name,
          } 
        });
        process.exit(1);
      }
    }
  });
}

// Handle uncaught exceptions in the worker
process.on('uncaughtException', (error) => {
  log('error', `Uncaught exception in worker: ${error.message}`);
  process.exit(1);
});

// Handle unhandled rejections in the worker
process.on('unhandledRejection', (reason) => {
  log('error', `Unhandled rejection in worker: ${reason}`);
  process.exit(1);
});
