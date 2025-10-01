const express = require('express');
const router = express.Router();
const { Attendance, User } = require('../models');
const { protect } = require('../middleware/authMiddleware');

// @desc    Get all attendance records
// @route   GET /api/attendance
// @access  Private/Admin
router.get('/', protect, async (req, res) => {
  try {
    const { startDate, endDate, userId } = req.query;
    const whereClause = {};

    // Add date range filter if provided
    if (startDate && endDate) {
      whereClause.date = {
        [Op.between]: [new Date(startDate), new Date(endDate)],
      };
    }

    // Add user filter if provided (for admins) or restrict to current user
    if (req.user.role === 'admin' && userId) {
      whereClause.userId = userId;
    } else {
      whereClause.userId = req.user.id;
    }

    const attendance = await Attendance.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          attributes: ['id', 'name', 'email'],
        },
      ],
      order: [['date', 'DESC']],
    });

    res.json(attendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Check in/out
// @route   POST /api/attendance/check
// @access  Private
router.post('/check', protect, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find today's attendance record
    let attendance = await Attendance.findOne({
      where: {
        userId: req.user.id,
        date: today,
      },
    });

    if (!attendance) {
      // No record for today, create a new one with check-in
      attendance = await Attendance.create({
        userId: req.user.id,
        date: today,
        checkIn: new Date(),
        status: 'present',
      });
      return res.json({ ...attendance.toJSON(), action: 'checked-in' });
    } else if (!attendance.checkOut) {
      // Check out
      attendance.checkOut = new Date();
      
      // Calculate if late
      const checkInTime = new Date(attendance.checkIn);
      const expectedCheckIn = new Date(attendance.checkIn);
      expectedCheckIn.setHours(9, 0, 0, 0); // Expected check-in at 9 AM
      
      if (checkInTime > expectedCheckIn) {
        attendance.status = 'late';
      }
      
      await attendance.save();
      return res.json({ ...attendance.toJSON(), action: 'checked-out' });
    } else {
      return res.status(400).json({ message: 'Already checked in and out for today' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Update attendance record
// @route   PUT /api/attendance/:id
// @access  Private/Admin
router.put('/:id', protect, async (req, res) => {
  try {
    const { checkIn, checkOut, status, notes } = req.body;
    const attendance = await Attendance.findByPk(req.params.id);

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    // Only admins can update attendance records
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update attendance' });
    }

    attendance.checkIn = checkIn || attendance.checkIn;
    attendance.checkOut = checkOut || attendance.checkOut;
    attendance.status = status || attendance.status;
    attendance.notes = notes !== undefined ? notes : attendance.notes;

    const updatedAttendance = await attendance.save();
    res.json(updatedAttendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get attendance statistics
// @route   GET /api/attendance/stats
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const { userId, startDate, endDate } = req.query;
    const targetUserId = req.user.role === 'admin' && userId ? userId : req.user.id;
    
    const whereClause = {
      userId: targetUserId,
    };

    // Add date range if provided
    if (startDate && endDate) {
      whereClause.date = {
        [Op.between]: [new Date(startDate), new Date(endDate)],
      };
    } else {
      // Default to current month if no date range provided
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      
      whereClause.date = {
        [Op.between]: [firstDay, lastDay],
      };
    }

    const attendance = await Attendance.findAll({
      where: whereClause,
      attributes: ['status', [sequelize.fn('COUNT', sequelize.col('status')), 'count']],
      group: ['status'],
    });

    // Calculate total working days and present days
    const totalDays = await Attendance.count({
      where: whereClause,
    });

    const presentDays = await Attendance.count({
      where: {
        ...whereClause,
        status: ['present', 'late'],
      },
    });

    // Calculate attendance percentage
    const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    res.json({
      stats: attendance,
      totalDays,
      presentDays,
      attendancePercentage,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
