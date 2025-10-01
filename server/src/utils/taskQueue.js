const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const path = require('path');
const cron = require('node-cron');
const logger = require('./logger');
const { ErrorResponse } = require('./errorResponse');

class TaskQueue {
  constructor() {
    this.tasks = new Map();
    this.scheduledJobs = new Map();
    this.workerPool = [];
    this.maxWorkers = process.env.MAX_WORKER_THREADS || 4;
    this.activeWorkers = 0;
    this.pendingTasks = [];
    this.isShuttingDown = false;
  }

  // Initialize the task queue
  initialize() {
    logger.info('Initializing task queue...');
    
    // Clean up on process exit
    this.setupProcessHandlers();
    
    logger.info(`Task queue initialized with max ${this.maxWorkers} workers`);
  }

  // Register a task type with its handler
  registerTaskType(taskType, handlerPath) {
    if (this.tasks.has(taskType)) {
      throw new Error(`Task type '${taskType}' is already registered`);
    }
    
    this.tasks.set(taskType, {
      handlerPath: path.resolve(handlerPath),
      concurrency: 1,
      timeout: 30000, // 30 seconds default timeout
    });
    
    logger.info(`Registered task type: ${taskType}`);
    return this;
  }

  // Set concurrency for a task type
  setConcurrency(taskType, concurrency) {
    if (!this.tasks.has(taskType)) {
      throw new Error(`Task type '${taskType}' is not registered`);
    }
    
    this.tasks.get(taskType).concurrency = concurrency;
    return this;
  }

  // Set timeout for a task type
  setTimeout(taskType, timeout) {
    if (!this.tasks.has(taskType)) {
      throw new Error(`Task type '${taskType}' is not registered`);
    }
    
    this.tasks.get(taskType).timeout = timeout;
    return this;
  }

  // Schedule a recurring task using cron syntax
  scheduleTask(cronExpression, taskType, data = {}, options = {}) {
    if (!cron.validate(cronExpression)) {
      throw new Error('Invalid cron expression');
    }
    
    const jobId = `scheduled_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const job = cron.schedule(cronExpression, async () => {
      try {
        logger.info(`Executing scheduled task: ${taskType} (${jobId})`);
        await this.addTask(taskType, data, options);
      } catch (error) {
        logger.error(`Error executing scheduled task ${taskType} (${jobId}):`, error);
      }
    }, {
      scheduled: true,
      timezone: options.timezone || 'UTC',
    });
    
    this.scheduledJobs.set(jobId, {
      taskType,
      cronExpression,
      job,
      lastRun: null,
      nextRun: job.nextDate().toDate(),
    });
    
    logger.info(`Scheduled task ${taskType} with ID ${jobId} (${cronExpression})`);
    return jobId;
  }

  // Cancel a scheduled task
  cancelScheduledTask(jobId) {
    if (!this.scheduledJobs.has(jobId)) {
      throw new Error(`Scheduled task with ID ${jobId} not found`);
    }
    
    const job = this.scheduledJobs.get(jobId);
    job.job.stop();
    this.scheduledJobs.delete(jobId);
    
    logger.info(`Cancelled scheduled task: ${jobId}`);
    return true;
  }

  // Add a task to the queue
  async addTask(taskType, data = {}, options = {}) {
    if (!this.tasks.has(taskType)) {
      throw new Error(`Task type '${taskType}' is not registered`);
    }
    
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const taskInfo = this.tasks.get(taskType);
    
    const task = {
      id: taskId,
      type: taskType,
      data,
      status: 'pending',
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
      error: null,
      priority: options.priority || 'normal',
      timeout: options.timeout || taskInfo.timeout,
      retry: options.retry || 0,
      retryCount: 0,
      maxRetries: options.maxRetries || 3,
      retryDelay: options.retryDelay || 5000, // 5 seconds
    };
    
    // Add to pending tasks
    this.pendingTasks.push(task);
    
    // Process the task if workers are available
    this.processNextTask();
    
    logger.debug(`Added task ${taskId} to queue (${this.pendingTasks.length} pending)`);
    return taskId;
  }

  // Process the next task in the queue
  async processNextTask() {
    if (this.isShuttingDown || this.activeWorkers >= this.maxWorkers || this.pendingTasks.length === 0) {
      return;
    }
    
    // Sort tasks by priority and creation time
    this.pendingTasks.sort((a, b) => {
      const priorityOrder = { high: 0, normal: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority] || 
             a.createdAt - b.createdAt;
    });
    
    const task = this.pendingTasks.shift();
    const taskInfo = this.tasks.get(task.type);
    
    // Check concurrency limits
    const activeTasksOfType = Array.from(this.workerPool).filter(
      worker => worker.task && worker.task.type === task.type
    ).length;
    
    if (activeTasksOfType >= taskInfo.concurrency) {
      // Put it back in the queue if concurrency limit reached
      this.pendingTasks.unshift(task);
      return;
    }
    
    this.activeWorkers++;
    task.status = 'processing';
    task.startedAt = new Date();
    
    logger.debug(`Processing task ${task.id} (${task.type})`);
    
    // Create a worker for this task
    const worker = new Worker(path.join(__dirname, 'taskWorker.js'), {
      workerData: {
        taskType: task.type,
        handlerPath: taskInfo.handlerPath,
        data: task.data,
        timeout: task.timeout,
      },
    });
    
    worker.task = task;
    this.workerPool.push(worker);
    
    // Handle worker messages
    worker.on('message', (message) => {
      if (message.type === 'log') {
        logger[message.level](`[Task ${task.id}] ${message.message}`);
      } else if (message.type === 'progress') {
        logger.debug(`[Task ${task.id}] Progress: ${message.value}%`);
      }
    });
    
    // Handle worker completion
    worker.on('exit', (code) => {
      this.activeWorkers--;
      this.workerPool = this.workerPool.filter(w => w !== worker);
      
      if (code === 0) {
        // Task completed successfully
        task.status = 'completed';
        task.completedAt = new Date();
        logger.info(`Task ${task.id} completed in ${task.completedAt - task.startedAt}ms`);
      } else {
        // Task failed
        task.status = 'failed';
        task.completedAt = new Date();
        task.error = task.error || { message: 'Worker exited with error code ' + code };
        logger.error(`Task ${task.id} failed:`, task.error);
        
        // Retry logic
        if (task.retryCount < task.maxRetries) {
          task.retryCount++;
          task.status = 'pending';
          task.error = null;
          task.startedAt = null;
          
          // Add back to the queue with delay
          setTimeout(() => {
            this.pendingTasks.push(task);
            this.processNextTask();
          }, task.retryDelay * task.retryCount); // Exponential backoff
          
          logger.info(`Scheduled retry ${task.retryCount}/${task.maxRetries} for task ${task.id}`);
          return;
        }
      }
      
      // Process next task
      this.processNextTask();
    });
    
    // Handle worker error
    worker.on('error', (error) => {
      task.error = error;
      logger.error(`Worker error in task ${task.id}:`, error);
    });
    
    // Start the worker
    worker.postMessage({ type: 'start' });
  }

  // Get task status
  getTaskStatus(taskId) {
    // Check active workers
    for (const worker of this.workerPool) {
      if (worker.task && worker.task.id === taskId) {
        return {
          ...worker.task,
          isActive: true,
          workerId: worker.threadId,
        };
      }
    }
    
    // Check pending tasks
    const pendingTask = this.pendingTasks.find(t => t.id === taskId);
    if (pendingTask) {
      return {
        ...pendingTask,
        isActive: false,
      };
    }
    
    return null;
  }

  // Get queue statistics
  getStats() {
    const stats = {
      activeWorkers: this.activeWorkers,
      maxWorkers: this.maxWorkers,
      pendingTasks: this.pendingTasks.length,
      activeTasks: this.workerPool.length,
      scheduledJobs: this.scheduledJobs.size,
      registeredTaskTypes: Array.from(this.tasks.keys()),
      memoryUsage: process.memoryUsage(),
      uptime: process.uptime(),
    };
    
    return stats;
  }

  // Gracefully shutdown the task queue
  async shutdown(timeout = 30000) {
    logger.info('Shutting down task queue...');
    this.isShuttingDown = true;
    
    // Stop all scheduled jobs
    for (const [jobId, job] of this.scheduledJobs.entries()) {
      job.job.stop();
      logger.info(`Stopped scheduled job: ${jobId}`);
    }
    
    // Wait for active tasks to complete or timeout
    if (this.activeWorkers > 0) {
      logger.info(`Waiting for ${this.activeWorkers} active tasks to complete...`);
      
      await Promise.race([
        new Promise(resolve => {
          const check = () => {
            if (this.activeWorkers === 0) {
              resolve();
            } else {
              setTimeout(check, 1000);
            }
          };
          check();
        }),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Shutdown timeout')), timeout);
        })
      ]).catch(error => {
        logger.warn('Forcing worker termination due to timeout');
        // Force terminate all workers
        this.workerPool.forEach(worker => {
          try {
            worker.terminate();
          } catch (e) {
            logger.error('Error terminating worker:', e);
          }
        });
      });
    }
    
    logger.info('Task queue shutdown complete');
  }

  // Setup process event handlers
  setupProcessHandlers() {
    // Handle graceful shutdown
    const shutdownHandler = async (signal) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      
      try {
        await this.shutdown(10000);
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
      }
    };
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception:', error);
      // Don't exit immediately, allow the process to continue
    });
    
    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled rejection at:', promise, 'reason:', reason);
    });
    
    // Handle process signals
    process.on('SIGTERM', () => shutdownHandler('SIGTERM'));
    process.on('SIGINT', () => shutdownHandler('SIGINT'));
  }
}

// Create a singleton instance
let taskQueue = null;

// Initialize the task queue
const initTaskQueue = () => {
  if (!taskQueue) {
    taskQueue = new TaskQueue();
    taskQueue.initialize();
  }
  return taskQueue;
};

// Get the task queue instance
const getTaskQueue = () => {
  if (!taskQueue) {
    throw new Error('Task queue not initialized. Call initTaskQueue first.');
  }
  return taskQueue;
};

module.exports = {
  TaskQueue,
  initTaskQueue,
  getTaskQueue,
};
