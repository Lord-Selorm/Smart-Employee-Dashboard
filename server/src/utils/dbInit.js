const { sequelize } = require('../config/database');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const bcrypt = require('bcryptjs');

const seedDatabase = async () => {
  try {
    // Sync all models
    await sequelize.sync({ force: true });
    console.log('✅ Database synced');

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: hashedPassword,
      role: 'admin',
      status: 'active',
      emailVerified: true
    });
    console.log('✅ Admin user created');

    // Create sample employees
    const employees = [
      {
        name: 'John Doe',
        email: 'john@example.com',
        password: await bcrypt.hash('password123', 10),
        role: 'employee',
        department: 'Engineering',
        position: 'Software Developer',
        status: 'active',
        emailVerified: true
      },
      {
        name: 'Jane Smith',
        email: 'jane@example.com',
        password: await bcrypt.hash('password123', 10),
        role: 'employee',
        department: 'HR',
        position: 'HR Manager',
        status: 'active',
        emailVerified: true
      },
      {
        name: 'Bob Johnson',
        email: 'bob@example.com',
        password: await bcrypt.hash('password123', 10),
        role: 'employee',
        department: 'Marketing',
        position: 'Marketing Specialist',
        status: 'active',
        emailVerified: true
      }
    ];

    const createdEmployees = await User.bulkCreate(employees);
    console.log(`✅ Created ${createdEmployees.length} sample employees`);

    // Create sample attendance records
    const attendanceRecords = [];
    const now = new Date();
    
    // Create attendance for the past 30 days
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(now.getDate() - i);
      
      // Skip weekends
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      
      // Create attendance for each employee
      for (const employee of createdEmployees) {
        const checkIn = new Date(date);
        checkIn.setHours(9, Math.floor(Math.random() * 30), 0); // Random check-in between 9:00-9:30
        
        const checkOut = new Date(checkIn);
        checkOut.setHours(17 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0); // Check-out between 17:00-19:00
        
        attendanceRecords.push({
          userId: employee.id,
          date: date.toISOString().split('T')[0],
          checkIn: checkIn,
          checkOut: checkOut,
          status: 'present',
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    }

    await Attendance.bulkCreate(attendanceRecords);
    console.log(`✅ Created ${attendanceRecords.length} attendance records`);

    console.log('\n🎉 Database seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

// Run the seeder
seedDatabase();
