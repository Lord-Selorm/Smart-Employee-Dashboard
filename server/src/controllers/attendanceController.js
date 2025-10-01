const { Op } = require('sequelize');
const db = require('../models');
const ErrorResponse = require('../utils/errorResponse');
const { 
  getPagination, 
  getPagingData, 
  getFilterConditions, 
  getSortOrder 
} = require('../utils/pagination');

// @desc    Get all attendance records
// @route   GET /api/attendance
// @access  Private/Admin
exports.getAttendances = async (req, res, next) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const order = getSortOrder(req.query.sort);
    
    // Define filterable fields
    const filterableFields = ['employeeId', 'status', 'date'];
    const where = getFilterConditions(req.query, filterableFields);
    
    // Get attendances with employee details
    const attendances = await db.Attendance.findAndCountAll({
      where,
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position'],
        required: true
      }],
      order,
      limit,
      offset,
      distinct: true
    });

    const response = getPagingData(attendances, page, limit);
    
    res.status(200).json({
      success: true,
      ...response
    });
  } catch (err) {
    console.error('Get attendances error:', err);
    next(new ErrorResponse('Failed to retrieve attendance records', 500));
  }
};

// @desc    Get single attendance record
// @route   GET /api/attendance/:id
// @access  Private/Admin
exports.getAttendance = async (req, res, next) => {
  try {
    const attendance = await db.Attendance.findByPk(req.params.id, {
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    if (!attendance) {
      return next(
        new ErrorResponse(`Attendance record not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is attendance owner or admin
    if (attendance.employeeId !== req.user.id && req.user.role !== 'admin') {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to access this attendance record`,
          401
        )
      );
    }

    res.status(200).json({
      success: true,
      data: attendance
    });
  } catch (err) {
    console.error('Get attendance error:', err);
    next(new ErrorResponse('Failed to retrieve attendance record', 500));
  }
};

// @route   POST /api/attendance
// @access  Private/Admin
exports.createAttendance = async (req, res, next) => {
  try {
    // Add employee to req.body
    const employeeId = req.body.employeeId || req.user.id;
    
    // Check if employee exists
    const employee = await db.User.findByPk(employeeId);
    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${employeeId}`, 404)
      );
    }

    // Check if attendance already exists for the employee on the same date
    const existingAttendance = await db.Attendance.findOne({
      where: {
        employeeId,
        date: req.body.date
      }
    });

    if (existingAttendance) {
      return next(
        new ErrorResponse(
          `Attendance already exists for employee ${employeeId} on ${req.body.date}`,
          400
        )
      );
    }

    // Create attendance record
    const attendance = await db.Attendance.create({
      ...req.body,
      employeeId
    }, {
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    res.status(201).json({
      success: true,
      data: attendance
    });
  } catch (err) {
    console.error('Create attendance error:', err);
    next(new ErrorResponse('Failed to create attendance record', 500));
  }
};

// @desc    Update attendance record
// @route   PUT /api/attendance/:id
// @access  Private/Admin
exports.updateAttendance = async (req, res, next) => {
  try {
    // Find the attendance record
    let attendance = await db.Attendance.findByPk(req.params.id);

    if (!attendance) {
      return next(
        new ErrorResponse(`Attendance record not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is attendance owner or admin
    if (attendance.employeeId !== req.user.id && req.user.role !== 'admin') {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to update this attendance record`,
          401
        )
      );
    }

    // Check if updating to a date that already has an attendance record
    if (req.body.date && req.body.date !== attendance.date) {
      const existingAttendance = await db.Attendance.findOne({
        where: {
          employeeId: attendance.employeeId,
          date: req.body.date,
          id: { [Op.ne]: req.params.id }
        }
      });

      if (existingAttendance) {
        return next(
          new ErrorResponse(
            `Attendance already exists for this employee on ${req.body.date}`,
            400
          )
        );
      }
    }

    // Update the attendance record
    attendance = await attendance.update(req.body);
    
    // Get the updated record with employee details
    const updatedAttendance = await db.Attendance.findByPk(attendance.id, {
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    res.status(200).json({
      success: true,
      data: updatedAttendance
    });
  } catch (err) {
    console.error('Update attendance error:', err);
    next(new ErrorResponse('Failed to update attendance record', 500));
  }
};

// @desc    Delete attendance record
// @route   DELETE /api/attendance/:id
// @access  Private/Admin
exports.deleteAttendance = async (req, res, next) => {
  try {
    const attendance = await db.Attendance.findByPk(req.params.id);

    if (!attendance) {
      return next(
        new ErrorResponse(`Attendance record not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is attendance owner or admin
    if (attendance.employeeId !== req.user.id && req.user.role !== 'admin') {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to delete this attendance record`,
          401
        )
      );
    }

    await attendance.destroy();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (err) {
    console.error('Delete attendance error:', err);
    next(new ErrorResponse('Failed to delete attendance record', 500));
  }
};

// @desc    Get logged in user's attendance
// @route   GET /api/attendance/my-attendance
// @access  Private
exports.getMyAttendance = async (req, res, next) => {
  try {
    const attendances = await db.Attendance.findAll({
      where: { employeeId: req.user.id },
      order: [['date', 'DESC'], ['checkIn', 'DESC']],
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    res.status(200).json({
      success: true,
      count: attendances.length,
      data: attendances.map(a => a.toJSON())
    });
  } catch (err) {
    console.error('Get my attendance error:', err);
    next(new ErrorResponse('Failed to retrieve your attendance records', 500));
  }
};

// @desc    Check in
// @route   POST /api/attendance/checkin
// @access  Private
exports.checkIn = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if already checked in today
    const existingAttendance = await db.Attendance.findOne({
      where: {
        employeeId: req.user.id,
        date: {
          [Op.gte]: today,
          [Op.lt]: new Date(today.getTime() + 24 * 60 * 60 * 1000)
        }
      }
    });

    if (existingAttendance && existingAttendance.checkIn) {
      return next(
        new ErrorResponse('You have already checked in today', 400)
      );
    }

    // Create or update attendance record
    let attendance;
    const now = new Date();
    const checkInTime = now.toISOString();

    if (existingAttendance) {
      // Update existing record if needed
      attendance = await existingAttendance.update({
        checkIn: checkInTime
      });
    } else {
      // Create new attendance record
      attendance = await db.Attendance.create({
        employeeId: req.user.id,
        date: today,
        checkIn: checkInTime,
        status: 'present'
      });
    }

    // Get the updated/created record with employee details
    const attendanceWithDetails = await db.Attendance.findByPk(attendance.id, {
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    res.status(200).json({
      success: true,
      data: attendanceWithDetails,
      message: 'Checked in successfully'
    });
  } catch (err) {
    console.error('Check in error:', err);
    next(new ErrorResponse('Failed to check in', 500));
  }
};

// @desc    Check out
// @route   PUT /api/attendance/checkout/:id
// @access  Private
exports.checkOut = async (req, res, next) => {
  try {
    const attendance = await db.Attendance.findByPk(req.params.id);

    if (!attendance) {
      return next(
        new ErrorResponse(`Attendance record not found with id of ${req.params.id}`, 404)
      );
    }

    // Make sure user is checking out their own attendance
    if (attendance.employeeId !== req.user.id) {
      return next(
        new ErrorResponse(
          `User ${req.user.id} is not authorized to check out this attendance record`,
          401
        )
      );
    }

    // Check if already checked out
    if (attendance.checkOut) {
      return next(
        new ErrorResponse('You have already checked out today', 400)
      );
    }

    const checkOutTime = new Date();
    
    // Calculate hours worked
    const checkInTime = attendance.checkIn;
    const diffMs = checkOutTime - checkInTime;
    const hoursWorked = Math.round(diffMs / (1000 * 60 * 60)); // in hours

    // Update check-out time and hours worked
    await attendance.update({ checkOut: checkOutTime, hoursWorked });

    // Get the updated record with employee details
    const attendanceWithDetails = await db.Attendance.findByPk(attendance.id, {
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    res.status(200).json({
      success: true,
      data: attendanceWithDetails,
      message: 'Checked out successfully'
    });
  } catch (err) {
    console.error('Check out error:', err);
    next(new ErrorResponse('Failed to check out', 500));
  }
};

// @desc    Get monthly attendance for logged in user
// @route   GET /api/attendance/monthly/:year/:month
// @access  Private
exports.getMonthlyAttendance = async (req, res, next) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month) - 1; // JavaScript months are 0-indexed

    // Create date range for the month
    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 0); // Last day of month

    const { count, rows: attendances } = await db.Attendance.findAndCountAll({
      where: {
        employeeId: req.user.id,
        date: {
          [Op.gte]: startDate,
          [Op.lte]: endDate
        }
      },
      order: [['date', 'ASC']],
      include: [{
        model: db.User,
        as: 'employee',
        attributes: ['id', 'name', 'email', 'employeeId', 'department', 'position']
      }]
    });

    // Calculate summary statistics
    const totalDays = endDate.getDate();
    const presentDays = attendances.filter(a => a.status === 'present').length;
    const absentDays = totalDays - presentDays;
    const leaveDays = attendances.filter(a => a.status === 'leave').length;
    
    res.status(200).json({
      success: true,
      data: {
        attendances,
        summary: {
          totalDays,
          presentDays,
          absentDays,
          leaveDays,
          attendancePercentage: Math.round((presentDays / totalDays) * 100) || 0
        },
        year,
        month: month + 1 // Convert back to 1-indexed
      }
    });
  } catch (err) {
    console.error('Get monthly attendance error:', err);
    next(new ErrorResponse('Failed to retrieve monthly attendance', 500));
  }
};
