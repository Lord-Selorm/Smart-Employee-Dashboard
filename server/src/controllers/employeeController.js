const ErrorResponse = require('../utils/errorResponse');
const User = require('../models/User');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const unlinkAsync = promisify(fs.unlink);

// @desc    Get all employees
// @route   GET /api/employees
// @access  Private/Admin
exports.getEmployees = async (req, res, next) => {
  try {
    // Copy req.query
    const reqQuery = { ...req.query };

    // Fields to exclude
    const removeFields = ['select', 'sort', 'page', 'limit'];

    // Loop over removeFields and delete them from reqQuery
    removeFields.forEach(param => delete reqQuery[param]);

    // Create query string
    let queryStr = JSON.stringify(reqQuery);

    // Create operators ($gt, $gte, etc)
    queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, match => `$${match}`);

    // Finding resource
    let query = User.find(JSON.parse(queryStr));

    // Select Fields
    if (req.query.select) {
      const fields = req.query.select.split(',').join(' ');
      query = query.select(fields);
    }

    // Sort
    if (req.query.sort) {
      const sortBy = req.query.sort.split(',').join(' ');
      query = query.sort(sortBy);
    } else {
      query = query.sort('-createdAt');
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 25;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const total = await User.countDocuments(JSON.parse(queryStr));

    query = query.skip(startIndex).limit(limit);

    // Executing query
    const employees = await query;

    // Pagination result
    const pagination = {};

    if (endIndex < total) {
      pagination.next = {
        page: page + 1,
        limit
      };
    }

    if (startIndex > 0) {
      pagination.prev = {
        page: page - 1,
        limit
      };
    }

    res.status(200).json({
      success: true,
      count: employees.length,
      pagination,
      data: employees
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single employee
// @route   GET /api/employees/:id
// @access  Private/Admin
exports.getEmployee = async (req, res, next) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    res.status(200).json({
      success: true,
      data: employee
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create employee
// @route   POST /api/employees
// @access  Private/Admin
exports.createEmployee = async (req, res, next) => {
  try {
    // Add user to req.body
    req.body.role = 'employee';
    
    const employee = await User.create(req.body);

    res.status(201).json({
      success: true,
      data: employee
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
// @access  Private/Admin
exports.updateEmployee = async (req, res, next) => {
  try {
    let employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is employee owner or admin
    if (employee._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to update this employee`,
          401
        )
      );
    }

    // Prevent role escalation
    if (req.body.role && req.user.role !== 'admin') {
      delete req.body.role;
    }

    employee = await User.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      data: employee
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete employee
// @route   DELETE /api/employees/:id
// @access  Private/Admin
exports.deleteEmployee = async (req, res, next) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is employee owner or admin
    if (employee._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to delete this employee`,
          401
        )
      );
    }

    await employee.remove();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get employee attendance
// @route   GET /api/employees/:id/attendance
// @access  Private/Admin
exports.getEmployeeAttendance = async (req, res, next) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    // Populate attendance
    await employee.populate('attendance').execPopulate();

    res.status(200).json({
      success: true,
      count: employee.attendance.length,
      data: employee.attendance
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get employee leaves
// @route   GET /api/employees/:id/leaves
// @access  Private/Admin
exports.getEmployeeLeaves = async (req, res, next) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    // Populate leaves
    await employee.populate('leaves').execPopulate();

    res.status(200).json({
      success: true,
      count: employee.leaves.length,
      data: employee.leaves
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Upload photo for employee
// @route   PUT /api/employees/:id/photo
// @access  Private/Admin
exports.uploadEmployeePhoto = async (req, res, next) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${req.params.id}`, 404)
      );
    }

    if (!req.files) {
      return next(new ErrorResponse(`Please upload a file`, 400));
    }

    const file = req.files.file;

    // Make sure the image is a photo
    if (!file.mimetype.startsWith('image')) {
      return next(new ErrorResponse(`Please upload an image file`, 400));
    }

    // Check filesize
    if (file.size > process.env.MAX_FILE_UPLOAD) {
      return next(
        new ErrorResponse(
          `Please upload an image less than ${process.env.MAX_FILE_UPLOAD}`,
          400
        )
      );
    }

    // Create custom filename
    file.name = `photo_${employee._id}${path.parse(file.name).ext}`;

    // Remove old photo if exists
    if (employee.photo && employee.photo !== 'no-photo.jpg') {
      try {
        await unlinkAsync(path.join(process.env.FILE_UPLOAD_PATH, employee.photo));
      } catch (err) {
        console.error('Error removing old photo:', err);
      }
    }

    // Upload file
    file.mv(`${process.env.FILE_UPLOAD_PATH}/${file.name}`, async err => {
      if (err) {
        console.error(err);
        return next(new ErrorResponse(`Problem with file upload`, 500));
      }

      await User.findByIdAndUpdate(req.params.id, { photo: file.name });

      res.status(200).json({
        success: true,
        data: file.name
      });
    });
  } catch (err) {
    next(err);
  }
};
