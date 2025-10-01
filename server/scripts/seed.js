require('dotenv').config({ path: './.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Attendance = require('../src/models/Attendance');
const logger = require('../src/utils/logger');

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.DB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    logger.info('MongoDB connected successfully');
  } catch (error) {
    logger.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

// Hash password
const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
};

// Seed admin user
const seedAdmin = async () => {
  try {
    // Check if admin already exists
    const adminExists = await User.findOne({ email: process.env.ADMIN_EMAIL });
    
    if (adminExists) {
      logger.info('Admin user already exists');
      return adminExists;
    }
    
    // Create admin user
    const admin = new User({
      name: process.env.ADMIN_NAME || 'Admin User',
      email: process.env.ADMIN_EMAIL,
      password: await hashPassword(process.env.ADMIN_PASSWORD),
      role: 'admin',
      employeeId: 'ADMIN001',
      department: 'Administration',
      position: 'System Administrator',
      phone: '1234567890',
      address: '123 Admin St, Admin City',
      dateOfBirth: new Date('1990-01-01'),
      dateOfJoining: new Date(),
      isActive: true,
      isEmailVerified: true
    });
    
    await admin.save();
    logger.info('Admin user created successfully');
    return admin;
  } catch (error) {
    logger.error(`Error seeding admin user: ${error.message}`);
    throw error;
  }
};

// Seed test users
const seedTestUsers = async () => {
  if (process.env.NODE_ENV !== 'development') {
    logger.info('Skipping test users in non-development environment');
    return [];
  }
  
  try {
    // Check if test users already exist
    const testUser = await User.findOne({ email: 'test@example.com' });
    
    if (testUser) {
      logger.info('Test users already exist');
      return [];
    }
    
    // Create test users
    const testUsers = [
      {
        name: 'John Doe',
        email: 'john@example.com',
        password: await hashPassword('password123'),
        role: 'employee',
        employeeId: 'EMP001',
        department: 'Engineering',
        position: 'Senior Developer',
        phone: '1234567890',
        address: '123 Main St, City',
        dateOfBirth: new Date('1990-05-15'),
        dateOfJoining: new Date('2020-01-15'),
        isActive: true,
        isEmailVerified: true
      },
      {
        name: 'Jane Smith',
        email: 'jane@example.com',
        password: await hashPassword('password123'),
        role: 'employee',
        employeeId: 'EMP002',
        department: 'HR',
        position: 'HR Manager',
        phone: '0987654321',
        address: '456 Oak St, Town',
        dateOfBirth: new Date('1985-08-20'),
        dateOfJoining: new Date('2019-06-10'),
        isActive: true,
        isEmailVerified: true
      },
      {
        name: 'Mike Johnson',
        email: 'mike@example.com',
        password: await hashPassword('password123'),
        role: 'manager',
        employeeId: 'EMP003',
        department: 'Engineering',
        position: 'Engineering Manager',
        phone: '5551234567',
        address: '789 Pine St, Village',
        dateOfBirth: new Date('1982-03-25'),
        dateOfJoining: new Date('2018-02-20'),
        isActive: true,
        isEmailVerified: true
      }
    ];
    
    const createdUsers = await User.insertMany(testUsers);
    logger.info(`Created ${createdUsers.length} test users`);
    return createdUsers;
  } catch (error) {
    logger.error(`Error seeding test users: ${error.message}`);
    throw error;
  }
};

// Seed test attendance records
const seedTestAttendance = async (users) => {
  if (process.env.NODE_ENV !== 'development') {
    logger.info('Skipping test attendance in non-development environment');
    return [];
  }
  
  try {
    // Check if test attendance already exists
    const testAttendance = await Attendance.findOne();
    
    if (testAttendance) {
      logger.info('Test attendance already exists');
      return [];
    }
    
    if (!users || users.length === 0) {
      logger.info('No users found to create attendance records');
      return [];
    }
    
    const attendanceRecords = [];
    const today = new Date();
    
    // Create attendance records for the last 30 days
    for (let i = 0; i < 30; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() - (29 - i));
      
      for (const user of users) {
        // Skip weekends (0 = Sunday, 6 = Saturday)
        if (date.getDay() === 0 || date.getDay() === 6) continue;
        
        const checkIn = new Date(date);
        checkIn.setHours(9, Math.floor(Math.random() * 30), 0); // Between 9:00 and 9:30 AM
        
        const checkOut = new Date(checkIn);
        checkOut.setHours(checkIn.getHours() + 8 + Math.floor(Math.random() * 2)); // 8-9 hours later
        
        const hoursWorked = (checkOut - checkIn) / (1000 * 60 * 60); // in hours
        
        // Determine status (90% present, 5% late, 5% half-day)
        let status = 'present';
        const rand = Math.random();
        
        if (rand > 0.95) {
          status = 'half-day';
          checkOut.setHours(checkIn.getHours() + 4); // Half day
        } else if (rand > 0.9) {
          status = 'late';
          checkIn.setHours(10, Math.floor(Math.random() * 60), 0); // After 10 AM
        }
        
        attendanceRecords.push({
          employee: user._id,
          date: date,
          checkIn: checkIn,
          checkOut: checkOut,
          status: status,
          hoursWorked: hoursWorked * 60, // in minutes
          isApproved: true,
          notes: status === 'late' ? 'Traffic jam' : status === 'half-day' ? 'Doctor appointment' : ''
        });
      }
    }
    
    const createdAttendance = await Attendance.insertMany(attendanceRecords);
    logger.info(`Created ${createdAttendance.length} test attendance records`);
    return createdAttendance;
  } catch (error) {
    logger.error(`Error seeding test attendance: ${error.message}`);
    throw error;
  }
};

// Main function
const seedDatabase = async () => {
  try {
    await connectDB();
    
    logger.info('Starting database seeding...');
    
    // Seed admin user
    await seedAdmin();
    
    // Seed test users
    const testUsers = await seedTestUsers();
    
    // Seed test attendance
    if (testUsers.length > 0) {
      await seedTestAttendance(testUsers);
    }
    
    logger.info('Database seeding completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error(`Database seeding failed: ${error.message}`);
    process.exit(1);
  }
};

// Run the seed script
seedDatabase();
