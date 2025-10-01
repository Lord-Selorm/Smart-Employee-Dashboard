const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getEmployeeAttendance,
  getEmployeeLeaves,
  uploadEmployeePhoto,
} = require('../controllers/employeeController');

const router = express.Router();

// All routes are protected and only accessible by admin
router.use(protect);
router.use(authorize('admin'));

router
  .route('/')
  .get(getEmployees)
  .post(createEmployee);

router
  .route('/:id')
  .get(getEmployee)
  .put(updateEmployee)
  .delete(deleteEmployee);

router
  .route('/:id/attendance')
  .get(getEmployeeAttendance);

router
  .route('/:id/leaves')
  .get(getEmployeeLeaves);

router
  .route('/:id/photo')
  .put(uploadEmployeePhoto);

module.exports = router;
