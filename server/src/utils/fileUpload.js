const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const ErrorResponse = require('./errorResponse');

// Ensure upload directory exists
const ensureUploadsDir = () => {
  const uploadDir = path.join(process.cwd(), process.env.FILE_UPLOAD_PATH);
  
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  
  return uploadDir;
};

// Upload file
const uploadFile = async (file, subfolder = '') => {
  try {
    if (!file) {
      throw new Error('No file uploaded');
    }

    // Check file size
    if (file.size > parseInt(process.env.MAX_FILE_UPLOAD)) {
      throw new Error(`File size (${file.size / 1000000}MB) exceeds the maximum limit of ${process.env.MAX_FILE_UPLOAD / 1000000}MB`);
    }

    // Create custom filename
    const fileExt = path.extname(file.name);
    const fileName = `${file.md5}${fileExt}`;
    const uploadDir = path.join(ensureUploadsDir(), subfolder);
    
    // Ensure subdirectory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    const filePath = path.join(uploadDir, fileName);
    
    // Move file to uploads directory
    await file.mv(filePath);
    
    // Return relative path
    return path.join(subfolder, fileName).replace(/\\/g, '/');
  } catch (err) {
    throw new ErrorResponse(`File upload error: ${err.message}`, 500);
  }
};

// Delete file
const deleteFile = async (filePath) => {
  try {
    const fullPath = path.join(process.cwd(), process.env.FILE_UPLOAD_PATH, filePath);
    
    if (fs.existsSync(fullPath)) {
      await promisify(fs.unlink)(fullPath);
      return true;
    }
    
    return false;
  } catch (err) {
    throw new ErrorResponse(`Error deleting file: ${err.message}`, 500);
  }
};

// Get file URL
const getFileUrl = (filePath) => {
  if (!filePath) return null;
  
  // If it's already a URL, return as is
  if (filePath.startsWith('http')) {
    return filePath;
  }
  
  // Otherwise, construct the URL
  const baseUrl = process.env.NODE_ENV === 'production'
    ? process.env.API_URL || 'https://your-api-url.com'
    : `http://localhost:${process.env.PORT || 5000}`;
  
  return `${baseUrl}/uploads/${filePath}`;
};

module.exports = {
  uploadFile,
  deleteFile,
  getFileUrl,
  ensureUploadsDir
};
