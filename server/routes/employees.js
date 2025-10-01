const express = require('express');
const router = express.Router();
const { User } = require('../models');
const { protect, admin } = require('../middleware/authMiddleware');

// @desc    Get all employees
// @route   GET /api/employees
// @access  Private/Admin
router.get('/', protect, admin, async (req, res) => {
  try {
    const employees = await User.findAll({
      where: { role: 'employee' },
      attributes: { exclude: ['password'] },
    });
    res.json(employees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get employee by ID
// @route   GET /api/employees/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const employee = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password'] },
    });

    if (employee) {
      // Only allow admins to view other employees' profiles
      if (req.user.role === 'admin' || employee.id === req.user.id) {
        res.json(employee);
      } else {
        res.status(403).json({ message: 'Not authorized to view this profile' });
      }
    } else {
      res.status(404).json({ message: 'Employee not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create an employee
// @route   POST /api/employees
// @access  Private/Admin
router.post('/', protect, admin, async (req, res) => {
  try {
    const { name, email, password, position, department, phone, address, hireDate } = req.body;

    const employeeExists = await User.findOne({ where: { email } });
    if (employeeExists) {
      return res.status(400).json({ message: 'Employee already exists' });
    }

    const employee = await User.create({
      name,
      email,
      password,
      role: 'employee',
      position,
      department,
      phone,
      address,
      hireDate,
    });

    if (employee) {
      const { password, ...employeeData } = employee.toJSON();
      res.status(201).json(employeeData);
    } else {
      res.status(400).json({ message: 'Invalid employee data' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Update an employee
// @route   PUT /api/employees/:id
// @access  Private
router.put('/:id', protect, async (req, res) => {
  try {
    const { name, email, position, department, phone, address } = req.body;
    const employee = await User.findByPk(req.params.id);

    if (employee) {
      // Only allow admins to update other employees' profiles
      if (req.user.role !== 'admin' && employee.id !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to update this profile' });
      }

      employee.name = name || employee.name;
      employee.email = email || employee.email;
      employee.position = position || employee.position;
      employee.department = department || employee.department;
      employee.phone = phone || employee.phone;
      employee.address = address || employee.address;

      const updatedEmployee = await employee.save();
      const { password, ...employeeData } = updatedEmployee.toJSON();
      
      res.json(employeeData);
    } else {
      res.status(404).json({ message: 'Employee not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Delete an employee
// @route   DELETE /api/employees/:id
// @access  Private/Admin
router.delete('/:id', protect, admin, async (req, res) => {
  try {
    const employee = await User.findByPk(req.params.id);

    if (employee) {
      await employee.destroy();
      res.json({ message: 'Employee removed' });
    } else {
      res.status(404).json({ message: 'Employee not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
