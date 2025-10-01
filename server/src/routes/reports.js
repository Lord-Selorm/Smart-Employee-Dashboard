const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getAttendanceReport,
  getEmployeeReport,
  getDepartmentReport,
  exportAttendanceReport,
  exportEmployeeReport,
  exportDepartmentReport,
} = require('../controllers/reportController');

const router = express.Router();

// All routes are protected and only accessible by admin
router.use(protect);
router.use(authorize('admin'));

// Report endpoints
router.get('/attendance', getAttendanceReport);
router.get('/employee/:employeeId', getEmployeeReport);
router.get('/department/:department', getDepartmentReport);

// Export endpoints
router.get('/export/attendance', exportAttendanceReport);
router.get('/export/employee/:employeeId', exportEmployeeReport);
router.get('/export/department/:department', exportDepartmentReport);

module.exports = router;
