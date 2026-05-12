// Script to create admin user
// Run this with: node setup_admin.js

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function createAdmin() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: '',
    database: 'smartbus_rwanda'
  });

  try {
    // Add role column if it doesn't exist
    await connection.execute(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS role ENUM('admin', 'passenger') DEFAULT 'passenger'
    `);

    // Check if admin exists
    const [existingAdmins] = await connection.execute(
      'SELECT id FROM users WHERE email = ?',
      ['admin@smartbus.rw']
    );

    if (existingAdmins.length > 0) {
      console.log('✅ Admin user already exists');
      return;
    }

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const adminId = 'admin_' + Date.now();

    await connection.execute(
      'INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)',
      [adminId, 'admin@smartbus.rw', hashedPassword, 'admin']
    );

    console.log('✅ Admin user created successfully!');
    console.log('📧 Email: admin@smartbus.rw');
    console.log('🔑 Password: admin123');
    console.log('🌐 Login at: http://localhost:5174/auth');

  } catch (error) {
    console.error('❌ Error creating admin:', error.message);
  } finally {
    await connection.end();
  }
}

createAdmin();
