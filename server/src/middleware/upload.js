const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { ErrorResponse } = require('../utils/errorResponse');
const logger = require('../utils/logger');

// Ensure upload directory exists
const ensureUploadsDir = (subfolder = '') => {
  const uploadDir = path.join(process.cwd(), process.env.FILE_UPLOAD_PATH || 'public/uploads', subfolder);
  
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    logger.info(`Created upload directory: ${uploadDir}`);
  }
  
  return uploadDir;
};

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const subfolder = req.params.folder || '';
    const uploadDir = ensureUploadsDir(subfolder);
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

// File filter
const fileFilter = (req, file, cb) => {
  // Check file types
  const filetypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx|ppt|pptx|txt/;
  
  // Check extension
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  
  // Check mime type
  const mimetype = filetypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new ErrorResponse('Invalid file type. Only images and documents are allowed.', 400));
  }
};

// Initialize upload
const upload = multer({
  storage: storage,
  limits: { 
    fileSize: parseInt(process.env.MAX_FILE_UPLOAD) || 5 * 1024 * 1024, // 5MB default
  },
  fileFilter: fileFilter,
});

// Middleware for single file upload
const uploadFile = (fieldName, folder = '') => {
  return (req, res, next) => {
    const uploadHandler = upload.single(fieldName);
    
    // Add folder to request params
    if (folder) {
      req.params.folder = folder;
    }
    
    uploadHandler(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        // A Multer error occurred when uploading
        return next(new ErrorResponse(`File upload error: ${err.message}`, 400));
      } else if (err) {
        // An unknown error occurred
        return next(err);
      }
      
      // File uploaded successfully
      if (req.file) {
        // Add file info to request object
        req.file.path = req.file.path.replace(/\\/g, '/'); // Convert Windows paths to forward slashes
        req.file.url = `/uploads/${req.params.folder ? `${req.params.folder}/` : ''}${req.file.filename}`;
        
        // Log the upload
        logger.info(`File uploaded: ${req.file.originalname} -> ${req.file.path}`);
      }
      
      next();
    });
  };
};

// Middleware for multiple file uploads
const uploadFiles = (fieldName, maxCount = 5, folder = '') => {
  return (req, res, next) => {
    const uploadHandler = upload.array(fieldName, maxCount);
    
    // Add folder to request params
    if (folder) {
      req.params.folder = folder;
    }
    
    uploadHandler(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        // A Multer error occurred when uploading
        return next(new ErrorResponse(`File upload error: ${err.message}`, 400));
      } else if (err) {
        // An unknown error occurred
        return next(err);
      }
      
      // Files uploaded successfully
      if (req.files && req.files.length > 0) {
        // Add file info to request object
        req.files = req.files.map(file => {
          file.path = file.path.replace(/\\/g, '/'); // Convert Windows paths to forward slashes
          file.url = `/uploads/${req.params.folder ? `${req.params.folder}/` : ''}${file.filename}`;
          
          // Log the upload
          logger.info(`File uploaded: ${file.originalname} -> ${file.path}`);
          
          return file;
        });
      }
      
      next();
    });
  };
};

// Middleware for handling file deletion
const deleteFile = (filePath) => {
  return (req, res, next) => {
    if (!filePath) {
      return next(new ErrorResponse('No file path provided for deletion', 400));
    }
    
    // Construct full path
    const fullPath = path.join(process.cwd(), 'public', filePath);
    
    // Check if file exists
    if (fs.existsSync(fullPath)) {
      // Delete file
      fs.unlink(fullPath, (err) => {
        if (err) {
          logger.error(`Error deleting file: ${fullPath}`, err);
          return next(new ErrorResponse('Error deleting file', 500));
        }
        
        logger.info(`File deleted: ${fullPath}`);
        next();
      });
    } else {
      // File doesn't exist
      logger.warn(`File not found for deletion: ${fullPath}`);
      next();
    }
  };
};

module.exports = {
  uploadFile,
  uploadFiles,
  deleteFile,
  ensureUploadsDir,
};
