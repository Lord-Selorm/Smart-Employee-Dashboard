const { Sequelize } = require('sequelize');
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbPath = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

// Get database configuration from environment variables
const dbConfig = {
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'employee_dashboard',
  host: process.env.DB_HOST || 'localhost',
  dialect: process.env.DB_DIALECT || 'sqlite',
  storage: process.env.DB_STORAGE || path.join(dbPath, 'database.sqlite'),
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  pool: {
    max: parseInt(process.env.DB_POOL_MAX) || 5,
    min: parseInt(process.env.DB_POOL_MIN) || 0,
    acquire: parseInt(process.env.DB_POOL_ACQUIRE) || 30000,
    idle: parseInt(process.env.DB_POOL_IDLE) || 10000,
  },
  retry: {
    max: 3,
    timeout: 30000, // 30 seconds
  },
};

// Initialize Sequelize
const sequelize = new Sequelize(dbConfig);

// Load models
const db = {
  sequelize,
  Sequelize,
  models: {},
};

// Import models
const User = require('../models/User');
const Attendance = require('../models/Attendance');

// Initialize models
db.models.User = User(sequelize, Sequelize.DataTypes);
db.models.Attendance = Attendance(sequelize, Sequelize.DataTypes);

// Set up associations
Object.keys(db.models).forEach(modelName => {
  if (db.models[modelName].associate) {
    db.models[modelName].associate(db.models);
  }
});

// Test the database connection
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection has been established successfully.');
    return true;
  } catch (error) {
    console.error('❌ Unable to connect to the database:', error.message);
    if (error.original) {
      console.error('Original error:', error.original);
    }
    return false;
  }
};

// Sync all models
const syncDatabase = async (force = false) => {
  try {
    await sequelize.sync({ force });
    console.log(`✅ Database synchronized${force ? ' (force: true)' : ''}`);
    return true;
  } catch (error) {
    console.error('❌ Error syncing database:', error.message);
    if (error.original) {
      console.error('Original error:', error.original);
    }
    return false;
  }
};

// Close the database connection
const closeConnection = async () => {
  try {
    await sequelize.close();
    console.log('✅ Database connection closed');
    return true;
  } catch (error) {
    console.error('❌ Error closing database connection:', error.message);
    return false;
  }
};

// Handle process termination
process.on('SIGINT', async () => {
  console.log('\n🔌 Closing database connection...');
  await closeConnection();
  process.exit(0);
});

module.exports = {
  sequelize,
  Sequelize,
  testConnection,
  syncDatabase,
  closeConnection,
  db,
  models: db.models
};
