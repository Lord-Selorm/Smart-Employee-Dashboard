const User = require('../models/User');
const ErrorResponse = require('./errorResponse');
const logger = require('./logger');

// Seed database with admin user
const seedAdminUser = async () => {
  try {
    // Check if admin user already exists
    const adminExists = await User.findOne({ email: process.env.ADMIN_EMAIL });
    
    if (adminExists) {
      logger.info('Admin user already exists');
      return;
    }
    
    // Create admin user
    const admin = await User.create({
      name: process.env.ADMIN_NAME || 'Admin User',
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      role: 'admin',
      employeeId: 'ADMIN001',
      department: 'Administration',
      position: 'System Administrator',
      phone: '1234567890',
      address: '123 Admin St, Admin City',
      dateOfBirth: new Date('1990-01-01'),
      dateOfJoining: new Date(),
      isActive: true
    });
    
    logger.info(`Admin user created: ${admin.email}`);
  } catch (error) {
    logger.error(`Error seeding admin user: ${error.message}`);
    throw new ErrorResponse('Error seeding admin user', 500);
  }
};

// Seed database with test data (for development only)
const seedTestData = async () => {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }
  
  try {
    // Check if test data already exists
    const testUser = await User.findOne({ email: 'test@example.com' });
    
    if (testUser) {
      logger.info('Test data already exists');
      return;
    }
    
    // Create test users
    const testUsers = [
      {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'employee',
        employeeId: 'EMP001',
        department: 'Engineering',
        position: 'Senior Developer',
        phone: '1234567890',
        address: '123 Main St, City',
        dateOfBirth: new Date('1990-05-15'),
        dateOfJoining: new Date('2020-01-15'),
        isActive: true
      },
      {
        name: 'Jane Smith',
        email: 'jane@example.com',
        password: 'password123',
        role: 'employee',
        employeeId: 'EMP002',
        department: 'HR',
        position: 'HR Manager',
        phone: '0987654321',
        address: '456 Oak St, Town',
        dateOfBirth: new Date('1985-08-20'),
        dateOfJoining: new Date('2019-06-10'),
        isActive: true
      },
      {
        name: 'Mike Johnson',
        email: 'mike@example.com',
        password: 'password123',
        role: 'manager',
        employeeId: 'EMP003',
        department: 'Engineering',
        position: 'Engineering Manager',
        phone: '5551234567',
        address: '789 Pine St, Village',
        dateOfBirth: new Date('1982-03-25'),
        dateOfJoining: new Date('2018-02-20'),
        isActive: true
      }
    ];
    
    await User.insertMany(testUsers);
    logger.info('Test data created successfully');
  } catch (error) {
    logger.error(`Error seeding test data: ${error.message}`);
    throw new ErrorResponse('Error seeding test data', 500);
  }
};

module.exports = {
  seedAdminUser,
  seedTestData
};
