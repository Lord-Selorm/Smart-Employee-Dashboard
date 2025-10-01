require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, syncDatabase } = require('../src/config/database');
const { User } = require('../src/models');

const createDefaultAdmin = async () => {
  try {
    console.log('🔍 Checking for default admin user...');
    
    // Check if admin already exists
    const adminExists = await User.findOne({
      where: { email: process.env.ADMIN_EMAIL || 'admin@example.com' }
    });

    if (adminExists) {
      console.log('✅ Admin user already exists');
      return adminExists;
    }

    // Create default admin user
    const hashedPassword = await bcrypt.hash(
      process.env.ADMIN_PASSWORD || 'admin123', 
      10
    );

    const admin = await User.create({
      name: process.env.ADMIN_NAME || 'Admin User',
      email: process.env.ADMIN_EMAIL || 'admin@example.com',
      password: hashedPassword,
      role: 'admin',
      status: 'active',
      employeeId: 'ADMIN001'
    });

    console.log('✅ Default admin user created successfully');
    return admin;
  } catch (error) {
    console.error('❌ Error creating default admin:', error);
    throw error;
  }
};

const initDatabase = async () => {
  try {
    console.log('🔄 Initializing database...');
    
    // Sync all models
    await syncDatabase(true); // Force sync in development
    
    // Create default admin user
    await createDefaultAdmin();
    
    console.log('✅ Database initialization complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  }
};

// Run the initialization
initDatabase();
