const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Path to the database file
const dbPath = path.join(__dirname, '../data/database.sqlite');
const dbDir = path.join(__dirname, '../data');

console.log('🚀 Starting database reset...');

// Create data directory if it doesn't exist
if (!fs.existsSync(dbDir)) {
  console.log('📁 Creating data directory...');
  fs.mkdirSync(dbDir, { recursive: true });
}

// Remove existing database file if it exists
if (fs.existsSync(dbPath)) {
  console.log('🗑️  Removing existing database file...');
  try {
    fs.unlinkSync(dbPath);
    console.log('✅ Database file removed');
  } catch (err) {
    console.error('❌ Error removing database file:', err);
    process.exit(1);
  }
}

// Run database initialization
console.log('🔄 Initializing database...');
const dbInit = exec('npm run db:init', { cwd: path.join(__dirname, '..') });

dbInit.stdout.on('data', (data) => {
  process.stdout.write(data);
});

dbInit.stderr.on('data', (data) => {
  console.error('❌ Error initializing database:', data);
  process.exit(1);
});

dbInit.on('close', (code) => {
  if (code === 0) {
    console.log('\n🎉 Database reset completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Start the server: npm start');
    console.log('2. Open your browser to: http://localhost:5000');
    console.log('\nAdmin credentials:');
    console.log('Email: admin@example.com');
    console.log('Password: admin123');
  } else {
    console.error(`❌ Database reset failed with code ${code}`);
    process.exit(code);
  }
});
