require('dotenv').config({ path: '../.env' });
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const logger = require('../src/utils/logger');

const execAsync = promisify(exec);
const mkdirAsync = promisify(fs.mkdir);
const readdirAsync = promisify(fs.readdir);
const unlinkAsync = promisify(fs.unlink);

// Configuration
const BACKUP_DIR = path.join(__dirname, '../backups');
const MAX_BACKUPS = 30; // Maximum number of backups to keep

/**
 * Create a backup of the MongoDB database
 */
async function createBackup() {
  try {
    // Create backup directory if it doesn't exist
    if (!fs.existsSync(BACKUP_DIR)) {
      await mkdirAsync(BACKUP_DIR, { recursive: true });
      logger.info(`Created backup directory: ${BACKUP_DIR}`);
    }

    // Generate backup filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(BACKUP_DIR, `backup-${timestamp}.gz`);

    // Build mongodump command
    const { DB_URI } = process.env;
    const command = `mongodump --uri="${DB_URI}" --gzip --archive=${backupFile}`;

    logger.info(`Creating backup: ${backupFile}`);
    
    // Execute the backup command
    const { stdout, stderr } = await execAsync(command);
    
    if (stderr) {
      logger.warn(`mongodump stderr: ${stderr}`);
    }
    
    logger.info(`Backup created successfully: ${backupFile}`);
    
    // Clean up old backups
    await cleanupOldBackups();
    
    return backupFile;
  } catch (error) {
    logger.error(`Backup failed: ${error.message}`);
    throw error;
  }
}

/**
 * Clean up old backups, keeping only the most recent MAX_BACKUPS
 */
async function cleanupOldBackups() {
  try {
    // Read backup directory
    const files = await readdirAsync(BACKUP_DIR);
    
    // Filter for backup files and sort by creation time (newest first)
    const backupFiles = files
      .filter(file => file.startsWith('backup-') && file.endsWith('.gz'))
      .map(file => ({
        name: file,
        path: path.join(BACKUP_DIR, file),
        time: fs.statSync(path.join(BACKUP_DIR, file)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time);
    
    // Delete old backups if we have more than MAX_BACKUPS
    if (backupFiles.length > MAX_BACKUPS) {
      const oldBackups = backupFiles.slice(MAX_BACKUPS);
      
      for (const backup of oldBackups) {
        logger.info(`Deleting old backup: ${backup.name}`);
        await unlinkAsync(backup.path);
      }
      
      logger.info(`Deleted ${oldBackups.length} old backup(s)`);
    }
  } catch (error) {
    logger.error(`Error cleaning up old backups: ${error.message}`);
    throw error;
  }
}

/**
 * Restore database from a backup file
 * @param {string} backupFile - Path to the backup file
 */
async function restoreBackup(backupFile) {
  try {
    if (!fs.existsSync(backupFile)) {
      throw new Error(`Backup file not found: ${backupFile}`);
    }
    
    const { DB_URI } = process.env;
    const command = `mongorestore --uri="${DB_URI}" --drop --gzip --archive="${backupFile}"`;
    
    logger.warn(`WARNING: This will drop all collections in ${DB_URI} and restore from ${backupFile}`);
    logger.info('Starting restore process...');
    
    // Execute the restore command
    const { stdout, stderr } = await execAsync(command);
    
    if (stderr) {
      logger.warn(`mongorestore stderr: ${stderr}`);
    }
    
    logger.info(`Database restored successfully from: ${backupFile}`);
    return true;
  } catch (error) {
    logger.error(`Restore failed: ${error.message}`);
    throw error;
  }
}

// Handle command line arguments
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  
  try {
    switch (command) {
      case 'create':
        await createBackup();
        break;
        
      case 'restore':
        if (!args[1]) {
          throw new Error('Please provide a backup file to restore');
        }
        await restoreBackup(args[1]);
        break;
        
      case 'list':
        await listBackups();
        break;
        
      default:
        console.log('Usage:');
        console.log('  node backup.js create        - Create a new backup');
        console.log('  node backup.js restore <file> - Restore from a backup file');
        console.log('  node backup.js list          - List available backups');
        process.exit(1);
    }
    
    process.exit(0);
  } catch (error) {
    logger.error(error.message);
    process.exit(1);
  }
}

/**
 * List all available backups
 */
async function listBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      console.log('No backups found');
      return;
    }
    
    const files = await readdirAsync(BACKUP_DIR);
    const backupFiles = files
      .filter(file => file.startsWith('backup-') && file.endsWith('.gz'))
      .map(file => ({
        name: file,
        path: path.join(BACKUP_DIR, file),
        stats: fs.statSync(path.join(BACKUP_DIR, file))
      }))
      .sort((a, b) => b.stats.mtime - a.stats.mtime);
    
    if (backupFiles.length === 0) {
      console.log('No backup files found');
      return;
    }
    
    console.log('Available backups:');
    console.log('------------------');
    
    backupFiles.forEach((file, index) => {
      const sizeMB = (file.stats.size / (1024 * 1024)).toFixed(2);
      const modified = file.stats.mtime.toISOString();
      console.log(`${index + 1}. ${file.name} (${sizeMB} MB, ${modified})`);
    });
  } catch (error) {
    throw new Error(`Error listing backups: ${error.message}`);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  createBackup,
  restoreBackup,
  listBackups,
  cleanupOldBackups
};
