const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbPath = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

// Open a database connection
const db = new sqlite3.Database(path.join(dbPath, 'simple-test.db'), (err) => {
  if (err) {
    return console.error('❌ Error opening database:', err.message);
  }
  console.log('✅ Connected to the SQLite database.');
});

// Create a table
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS test (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      return console.error('❌ Error creating table:', err.message);
    }
    console.log('✅ Test table created or already exists');
    
    // Insert a test record
    db.run('INSERT INTO test (name) VALUES (?)', ['Test Record'], function(err) {
      if (err) {
        return console.error('❌ Error inserting record:', err.message);
      }
      console.log(`✅ Inserted record with id ${this.lastID}`);
      
      // Query the test records
      db.all('SELECT * FROM test', [], (err, rows) => {
        if (err) {
          return console.error('❌ Error querying records:', err.message);
        }
        console.log('📋 Test records:', rows);
        
        // Close the database connection
        db.close((err) => {
          if (err) {
            return console.error('❌ Error closing database:', err.message);
          }
          console.log('✅ Database connection closed');
        });
      });
    });
  });
});
