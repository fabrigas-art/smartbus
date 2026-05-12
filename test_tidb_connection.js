const mysql = require('mysql2/promise');
require('dotenv').config();

async function testTiDBConnection() {
  try {
    console.log('🔍 Testing TiDB Cloud connection...');
    console.log('Host:', process.env.DB_HOST);
    console.log('Port:', process.env.DB_PORT);
    console.log('Database:', process.env.DB_NAME);
    console.log('User:', process.env.DB_USER);
    
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: {
        rejectUnauthorized: true
      }
    });

    console.log('✅ Successfully connected to TiDB Cloud!');
    
    // Test query
    const [rows] = await connection.execute('SELECT VERSION() as version');
    console.log('📊 Database version:', rows[0].version);
    
    // Test table existence
    const [tables] = await connection.execute('SHOW TABLES');
    console.log('📋 Tables in database:', tables.length);
    tables.forEach(table => console.log('  -', Object.values(table)[0]));
    
    await connection.end();
    console.log('✅ Connection test completed successfully!');
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    console.error('Full error:', error);
  }
}

testTiDBConnection();
