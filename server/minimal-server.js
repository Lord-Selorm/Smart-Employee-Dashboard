require('dotenv').config();
const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// Create Express app
const app = express();
// Set the port to 5000 to match the original server
const PORT = 5000;

// Import models
const User = require('./models/User.model');
const Attendance = require('./models/Attendance.model');

// Middleware
app.use(express.json());

// Ensure database directory exists
const dbPath = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

// Initialize Sequelize with SQLite
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(dbPath, 'employee-dashboard.sqlite'),
  logging: console.log,
  define: {
    timestamps: true,
    underscored: true,
  },
});

// Initialize models
const db = {
  User: User(sequelize, DataTypes),
  Attendance: Attendance(sequelize, DataTypes),
};

// Set up associations
Object.values(db).forEach(model => {
  if (model.associate) {
    model.associate(db);
  }
});

// Test routes
app.get('/', (req, res) => {
  res.send(`
    <h1>Employee Dashboard API</h1>
    <p>Available endpoints:</p>
    <ul>
      <li><a href="/health">/health</a> - Health check</li>
      <li><a href="/api/users">/api/users</a> - List all users</li>
      <li><a href="/api/seed">/api/seed</a> - Seed test data</li>
    </ul>
  `);
});

// API Routes
app.get('/api/users', async (req, res) => {
  try {
    const users = await db.User.findAll({
      attributes: { exclude: ['password'] },
      include: [{
        model: db.Attendance,
        as: 'attendance',
        limit: 5,
        order: [['date', 'DESC']],
      }]
    });
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Seed test data
app.get('/api/seed', async (req, res) => {
  try {
    // Create admin user
    const adminPassword = await bcrypt.hash('admin123', 10);
    const [admin] = await db.User.findOrCreate({
      where: { email: 'admin@example.com' },
      defaults: {
        name: 'Admin User',
        email: 'admin@example.com',
        password: adminPassword,
        role: 'admin',
        status: 'active',
        emailVerified: true,
      },
    });

    // Create test employee
    const employeePassword = await bcrypt.hash('password123', 10);
    const [employee] = await db.User.findOrCreate({
      where: { email: 'employee@example.com' },
      defaults: {
        name: 'Test Employee',
        email: 'employee@example.com',
        password: employeePassword,
        role: 'employee',
        status: 'active',
        emailVerified: true,
      },
    });

    // Create test attendance records
    const today = new Date();
    for (let i = 0; i < 5; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      
      await db.Attendance.findOrCreate({
        where: { 
          userId: employee.id,
          date: date.toISOString().split('T')[0],
        },
        defaults: {
          userId: employee.id,
          date: date.toISOString().split('T')[0],
          checkIn: '09:00:00',
          checkOut: '17:00:00',
          status: 'present',
          notes: `Worked on day ${i + 1}`,
        },
      });
    }

    res.json({
      message: 'Test data seeded successfully',
      admin: { id: admin.id, email: admin.email },
      employee: { id: employee.id, email: employee.email },
    });
  } catch (error) {
    console.error('Error seeding test data:', error);
    res.status(500).json({ error: 'Failed to seed test data' });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
      error: error.message,
    });
  }
});

// Start the server
async function startServer() {
  try {
    // Test the database connection
    await sequelize.authenticate();
    console.log('✅ Database connection has been established successfully.');
    
    // Sync all models
    await sequelize.sync({ alter: true });
    console.log('✅ Database synchronized');
    
    // Start listening
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n🚀 Server running on http://localhost:${PORT}`);
      console.log(`🔍 Health check: http://localhost:${PORT}/health`);
      console.log(`🌱 Seed test data: http://localhost:${PORT}/api/seed`);
      console.log('Press Ctrl+C to stop the server\n');
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down server...');
  await sequelize.close();
  console.log('✅ Database connection closed');
  process.exit(0);
});

// Start the application
startServer();

module.exports = { app, sequelize };
