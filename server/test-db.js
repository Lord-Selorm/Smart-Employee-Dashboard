const { Sequelize } = require('sequelize');
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbPath = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

// Database configuration
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(dbPath, 'test-db.sqlite'),
  logging: console.log,
});

// Test the connection
async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('✅ Connection has been established successfully.');
    
    // Create a simple table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS test (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        createdAt DATETIME NOT NULL,
        updatedAt DATETIME NOT NULL
      )
    `);
    
    console.log('✅ Test table created successfully');
    
    // Insert a test record
    await sequelize.query(
      'INSERT INTO test (name, createdAt, updatedAt) VALUES (?, datetime(), datetime())',
      { replacements: ['Test Record'] }
    );
    
    console.log('✅ Test record inserted successfully');
    
    // Query the test record
    const [results] = await sequelize.query('SELECT * FROM test');
    console.log('📋 Test records:', results);
    
  } catch (error) {
    console.error('❌ Unable to connect to the database:', error);
  } finally {
    await sequelize.close();
  }
}

testConnection();
