const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getAttendances,
  getAttendance,
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getMyAttendance,
  checkIn,
  checkOut,
  getMonthlyAttendance,
} = require('../controllers/attendanceController');

const router = express.Router();

// All routes are protected
router.use(protect);

// Employee routes
router.get('/my-attendance', getMyAttendance);
router.post('/checkin', checkIn);
router.put('/checkout/:id', checkOut);
router.get('/monthly/:year/:month', getMonthlyAttendance);

// Admin routes
router.use(authorize('admin'));

router
  .route('/')
  .get(getAttendances)
  .post(createAttendance);

router
  .route('/:id')
  .get(getAttendance)
  .put(updateAttendance)
  .delete(deleteAttendance);

module.exports = router;
