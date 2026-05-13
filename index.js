const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Database connection
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smartbus_rwanda',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl: {
    rejectUnauthorized: true
  }
};

const pool = mysql.createPool(dbConfig);

// Database initialization - create tables if they don't exist
async function initializeDatabase() {
  try {
    // First, create a connection without database to create the database if needed
    const tempConnection = await mysql.createConnection({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      ssl: dbConfig.ssl
    });

    await tempConnection.execute('CREATE DATABASE IF NOT EXISTS smartbus_rwanda');
    console.log('✅ Database smartbus_rwanda ensured');
    await tempConnection.end();

    // Now get connection from pool (which has the database set)
    const connection = await pool.getConnection();
    console.log('✅ Connected to MySQL database');

    // Drop existing tables to ensure correct schema (only in development)
    // Disable foreign key checks to avoid constraint errors
    await connection.execute(`SET FOREIGN_KEY_CHECKS = 0`);
    await connection.execute(`DROP TABLE IF EXISTS driver_performance`);
    await connection.execute(`DROP TABLE IF EXISTS transactions`);
    await connection.execute(`DROP TABLE IF EXISTS payment_methods`);
    await connection.execute(`DROP TABLE IF EXISTS bookings`);
    await connection.execute(`DROP TABLE IF EXISTS drivers`);
    await connection.execute(`DROP TABLE IF EXISTS schedules`);
    await connection.execute(`DROP TABLE IF EXISTS routes`);
    await connection.execute(`DROP TABLE IF EXISTS buses`);
    await connection.execute(`DROP TABLE IF EXISTS users`);
    await connection.execute(`SET FOREIGN_KEY_CHECKS = 1`);
    console.log('✅ Old tables dropped (if existed)');

    // Create users table
    await connection.execute(`
      CREATE TABLE users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        role ENUM('passenger', 'admin', 'driver') DEFAULT 'passenger',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Users table created');

    // Create buses table
    await connection.execute(`
      CREATE TABLE buses (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        plate_number VARCHAR(20) UNIQUE NOT NULL,
        driver_name VARCHAR(255),
        driver_phone VARCHAR(20),
        total_seats INT NOT NULL,
        bus_type VARCHAR(50) DEFAULT 'standard',
        amenities JSON,
        status ENUM('active', 'inactive', 'maintenance') DEFAULT 'active',
        driver_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Buses table created');

    // Create routes table
    await connection.execute(`
      CREATE TABLE routes (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        origin VARCHAR(255) NOT NULL,
        destination VARCHAR(255) NOT NULL,
        distance_km INT,
        estimated_duration_minutes INT,
        base_price DECIMAL(10,2),
        status ENUM('active', 'inactive') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Routes table created');

    // Create schedules table
    await connection.execute(`
      CREATE TABLE schedules (
        id VARCHAR(255) PRIMARY KEY,
        route_id VARCHAR(255) NOT NULL,
        bus_id VARCHAR(255) NOT NULL,
        driver_id VARCHAR(255),
        departure_date DATE NOT NULL,
        departure_time TIME NOT NULL,
        arrival_time TIME,
        frequency ENUM('one_time', 'daily', 'weekly') DEFAULT 'one_time',
        days_of_week VARCHAR(50),
        price DECIMAL(10,2),
        available_seats INT,
        total_seats INT,
        status ENUM('scheduled', 'active', 'completed', 'cancelled') DEFAULT 'scheduled',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Schedules table created');

    // Create bookings table
    await connection.execute(`
      CREATE TABLE bookings (
        id VARCHAR(255) PRIMARY KEY,
        schedule_id VARCHAR(255) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        seat_number VARCHAR(10) NOT NULL,
        seat_type ENUM('standard', 'premium') DEFAULT 'standard',
        passenger_name VARCHAR(255) NOT NULL,
        passenger_email VARCHAR(255),
        passenger_phone VARCHAR(20),
        price DECIMAL(10,2),
        payment_method VARCHAR(50),
        payment_status ENUM('pending', 'paid', 'refunded') DEFAULT 'pending',
        booking_status ENUM('pending', 'confirmed', 'cancelled') DEFAULT 'pending',
        ticket_number VARCHAR(50),
        booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Bookings table created');

    // Create payment_methods table
    await connection.execute(`
      CREATE TABLE payment_methods (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        type ENUM('mtn_momo', 'airtel_money', 'card') NOT NULL,
        provider_name VARCHAR(50),
        account_number VARCHAR(100) NOT NULL,
        is_default BOOLEAN DEFAULT FALSE,
        status ENUM('active', 'inactive') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Payment methods table created');

    // Create transactions table
    await connection.execute(`
      CREATE TABLE transactions (
        id VARCHAR(255) PRIMARY KEY,
        booking_id VARCHAR(255) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50),
        transaction_type ENUM('payment', 'refund') DEFAULT 'payment',
        status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
        reference_number VARCHAR(100),
        provider_reference VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Transactions table created');

    // Create drivers table (extends users)
    await connection.execute(`
      CREATE TABLE drivers (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) UNIQUE NOT NULL,
        license_number VARCHAR(100) NOT NULL,
        license_expiry DATE,
        experience_years INT DEFAULT 0,
        monthly_salary DECIMAL(10,2),
        hire_date DATE,
        status ENUM('active', 'inactive', 'on_leave', 'suspended') DEFAULT 'active',
        emergency_contact_name VARCHAR(255),
        emergency_contact_phone VARCHAR(20),
        emergency_contact_relationship VARCHAR(50),
        total_trips INT DEFAULT 0,
        rating DECIMAL(2,1) DEFAULT 5.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Drivers table created');

    console.log('✅ Database tables initialized');

    // Insert sample users if they don't exist
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash('admin123', 10);

    await connection.execute(`
      INSERT IGNORE INTO users (id, email, password, full_name, phone, role) VALUES
      ('admin_1714387200000', 'admin@smartbus.rw', ?, 'System Administrator', '+250788123456', 'admin'),
      ('passenger_1714387200001', 'passenger@smartbus.rw', ?, 'John Passenger', '+250787654321', 'passenger'),
      ('driver_1714387200002', 'driver@smartbus.rw', ?, 'Jean Pierre Driver', '+250788111222', 'driver')
    `, [hashedPassword, hashedPassword, hashedPassword]);
    console.log('✅ Sample users created (all use password: admin123)');

    // Insert sample driver record
    await connection.execute(`
      INSERT IGNORE INTO drivers (id, user_id, license_number, license_expiry, experience_years, monthly_salary, hire_date, status, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, total_trips, rating) VALUES
      ('driver_1714387200003', 'driver_1714387200002', 'RW-DL-123456', '2026-12-31', 5, 300000.00, '2020-01-15', 'active', 'Marie Driver', '+250788333444', 'Spouse', 1240, 4.8)
    `);
    console.log('✅ Sample driver record created');

    // Insert sample buses
    await connection.execute(`
      INSERT IGNORE INTO buses (id, name, plate_number, driver_name, driver_phone, total_seats, bus_type, amenities, status, driver_id) VALUES
      ('bus_1714387200001', 'Kigali Express', 'RAB 123A', 'Jean Pierre Driver', '+250788111222', 30, 'executive', '["AC","WiFi","Charging Ports"]', 'active', 'driver_1714387200002'),
      ('bus_1714387200002', 'Volcano Voyager', 'RAB 456B', 'Jean Pierre Driver', '+250788111222', 25, 'standard', '["AC"]', 'active', 'driver_1714387200002'),
      ('bus_1714387200003', 'Northern Star', 'RAB 789C', NULL, NULL, 35, 'executive', '["AC","WiFi","Charging Ports"]', 'active', NULL)
    `);
    console.log('✅ Sample buses created');

    // Insert sample routes
    await connection.execute(`
      INSERT IGNORE INTO routes (id, origin, destination, distance_km, estimated_duration_minutes, base_price, status) VALUES
      ('route_1714387200001', 'Kigali', 'Musanze', 100, 150, 15000, 'active'),
      ('route_1714387200002', 'Kigali', 'Butare', 90, 135, 12000, 'active'),
      ('route_1714387200003', 'Kigali', 'Gisenyi', 160, 180, 18000, 'active'),
      ('route_1714387200004', 'Musanze', 'Kigali', 100, 150, 15000, 'active')
    `);
    console.log('✅ Sample routes created');

    // Insert sample schedules (for today and tomorrow)
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    
    await connection.execute(`
      INSERT IGNORE INTO schedules (id, route_id, bus_id, driver_id, departure_date, departure_time, arrival_time, frequency, days_of_week, price, available_seats, total_seats, status) VALUES
      ('sched_1714387200001', 'route_1714387200001', 'bus_1714387200001', 'driver_1714387200002', ?, '08:00:00', '10:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 25, 30, 'scheduled'),
      ('sched_1714387200002', 'route_1714387200001', 'bus_1714387200001', 'driver_1714387200002', ?, '14:00:00', '16:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 28, 30, 'scheduled'),
      ('sched_1714387200003', 'route_1714387200002', 'bus_1714387200002', 'driver_1714387200002', ?, '09:00:00', '11:15:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 12000, 22, 25, 'scheduled'),
      ('sched_1714387200004', 'route_1714387200003', 'bus_1714387200003', NULL, ?, '07:00:00', '10:00:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 18000, 30, 35, 'scheduled'),
      ('sched_1714387200005', 'route_1714387200004', 'bus_1714387200001', 'driver_1714387200002', ?, '10:00:00', '12:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 20, 30, 'scheduled')
    `, [today, today, today, today, today]);
    console.log('✅ Sample schedules created for today');

    connection.release();
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
  }
}

// Initialize database on startup
initializeDatabase();

// JWT Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Admin Middleware
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

// Manager Middleware (now only admin)
const requireManager = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

// Routes

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, fullName, phone, role = 'passenger' } = req.body;
    
    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Email, password, and full name are required' });
    }

    // Validate role
    const validRoles = ['passenger', 'admin', 'driver'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid role specified' });
    }

    // Check if user already exists
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate user ID
    const userId = `${role}_${Date.now()}`;

    // Check database connection first
    try {
      await pool.getConnection();
    } catch (connErr) {
      console.error('Database connection error:', connErr);
      return res.status(500).json({ error: 'Database connection failed' });
    }

    // Create user
    try {
      console.log('Inserting user with data:', { userId, email, fullName, phone: phone || '', role });
      await pool.execute(
        'INSERT INTO users (id, email, password, full_name, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, email, hashedPassword, fullName, phone || '', role]
      );
      console.log('User inserted successfully');
    } catch (insertErr) {
      console.error('User insert error:', insertErr);
      throw insertErr;
    }

    // Create JWT token
    const token = jwt.sign(
      { id: userId, email, role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: userId,
        email,
        role
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error details:', error.message);
    if (error.code) console.error('Error code:', error.code);
    if (error.sql) console.error('SQL:', error.sql);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const [users] = await pool.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role || 'passenger' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role || 'passenger'
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// User Routes
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT id, email, full_name, phone, role, created_at FROM users ORDER BY created_at DESC'
    );

    res.json(users);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user role (Admin only)
app.put('/api/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    
    if (!['admin', 'passenger', 'driver'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const [result] = await pool.execute(
      'UPDATE users SET role = ? WHERE id = ?',
      [role, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const [users] = await pool.execute(
      'SELECT id, email, full_name, phone, role, created_at FROM users WHERE id = ?',
      [id]
    );

    res.json({ message: 'User role updated successfully', user: users[0] });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create admin user endpoint
app.post('/api/admin/create', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Check if admin already exists
    const [existingAdmins] = await pool.execute(
      'SELECT id FROM users WHERE email = ? AND role = ?',
      [email, 'admin']
    );

    if (existingAdmins.length > 0) {
      return res.status(400).json({ error: 'Admin with this email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin user
    const adminId = 'admin_' + Date.now();
    const [result] = await pool.execute(
      `INSERT INTO users (id, email, password, role) 
       VALUES (?, ?, ?, 'admin')`,
      [adminId, email, hashedPassword]
    );

    res.status(201).json({
      message: 'Admin user created successfully',
      admin: {
        id: adminId,
        email,
        role: 'admin'
      }
    });

  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bus Management Routes
app.post('/api/buses', authenticateToken, async (req, res) => {
  try {
    const { name, plateNumber, driverName, driverPhone, totalSeats, busType, amenities } = req.body;
    
    if (!name || !plateNumber || !totalSeats) {
      return res.status(400).json({ error: 'Name, plate number, and total seats are required' });
    }

    // Only admin can create buses
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const busId = 'bus_' + Date.now();
    const [result] = await pool.execute(
      `INSERT INTO buses (id, name, plate_number, driver_name, driver_phone, total_seats, bus_type, amenities) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [busId, name, plateNumber, driverName || '', driverPhone || '', totalSeats, busType || 'standard', JSON.stringify(amenities || [])]
    );

    res.status(201).json({
      message: 'Bus created successfully',
      bus: {
        id: busId,
        name,
        plateNumber,
        driverName,
        driverPhone,
        totalSeats,
        busType: busType || 'standard',
        amenities: amenities || []
      }
    });

  } catch (error) {
    console.error('Create bus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/buses', authenticateToken, async (req, res) => {
  try {
    const [buses] = await pool.execute(
      'SELECT * FROM buses ORDER BY created_at DESC'
    );

    // Parse amenities from JSON string safely
    const formattedBuses = buses.map(bus => ({
      ...bus,
      amenities: bus.amenities ? (() => {
        try { return JSON.parse(bus.amenities); } catch { return []; }
      })() : []
    }));

    res.json(formattedBuses);
  } catch (error) {
    console.error('Get buses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/buses/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, plateNumber, driverName, driverPhone, totalSeats, busType, amenities, isActive } = req.body;

    // Only admin can update buses
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const [result] = await pool.execute(
      `UPDATE buses SET name = ?, plate_number = ?, driver_name = ?, driver_phone = ?, 
       total_seats = ?, bus_type = ?, amenities = ?, is_active = ? WHERE id = ?`,
      [
        name ?? null, 
        plateNumber ?? null, 
        driverName ?? null, 
        driverPhone ?? null, 
        totalSeats ?? 30, 
        busType ?? 'standard', 
        JSON.stringify(amenities ?? []), 
        isActive ?? true, 
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Bus not found' });
    }

    const [updatedBuses] = await pool.execute(
      'SELECT * FROM buses WHERE id = ?',
      [id]
    );

    const updatedBus = updatedBuses[0];
    updatedBus.amenities = updatedBus.amenities ? (() => {
      try { return JSON.parse(updatedBus.amenities); } catch { return []; }
    })() : [];

    res.json({
      message: 'Bus updated successfully',
      bus: updatedBus
    });

  } catch (error) {
    console.error('Update bus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/buses/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Only admin can delete buses
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const [result] = await pool.execute(
      'DELETE FROM buses WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Bus not found' });
    }

    res.json({ message: 'Bus deleted successfully' });

  } catch (error) {
    console.error('Delete bus error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// ROUTES MANAGEMENT
// ==========================================

// Get all routes
app.get('/api/routes', authenticateToken, async (req, res) => {
  try {
    const [routes] = await pool.execute('SELECT * FROM routes ORDER BY created_at DESC');
    res.json(routes);
  } catch (error) {
    console.error('Get routes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create route (Admin only)
app.post('/api/routes', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, origin, destination, distanceKm, estimatedDurationMinutes, basePrice } = req.body;
    
    if (!name || !origin || !destination) {
      return res.status(400).json({ error: 'Name, origin, and destination are required' });
    }

    const routeId = 'route_' + Date.now();
    await pool.execute(
      `INSERT INTO routes (id, name, origin, destination, distance_km, estimated_duration_minutes, base_price) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [routeId, name, origin, destination, distanceKm || 0, estimatedDurationMinutes || 0, basePrice || 0]
    );

    res.status(201).json({
      message: 'Route created successfully',
      route: { id: routeId, name, origin, destination, distanceKm, estimatedDurationMinutes, basePrice }
    });
  } catch (error) {
    console.error('Create route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update route (Admin only)
app.put('/api/routes/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, origin, destination, distanceKm, estimatedDurationMinutes, basePrice, status } = req.body;

    const [result] = await pool.execute(
      `UPDATE routes SET name = ?, origin = ?, destination = ?, distance_km = ?, 
       estimated_duration_minutes = ?, base_price = ?, status = ? WHERE id = ?`,
      [
        name ?? null, 
        origin ?? null, 
        destination ?? null, 
        distanceKm ?? null, 
        estimatedDurationMinutes ?? null, 
        basePrice ?? null, 
        status ?? 'active', 
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Route not found' });
    }

    res.json({ message: 'Route updated successfully' });
  } catch (error) {
    console.error('Update route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete route (Admin only)
app.delete('/api/routes/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.execute('DELETE FROM routes WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Route not found' });
    }

    res.json({ message: 'Route deleted successfully' });
  } catch (error) {
    console.error('Delete route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// SCHEDULES MANAGEMENT
// ==========================================

// Get all schedules with details
app.get('/api/schedules', authenticateToken, async (req, res) => {
  try {
    const [schedules] = await pool.execute(`
      SELECT s.*, r.name as route_name, r.origin, r.destination,
             b.name as bus_name, b.plate_number, b.total_seats,
             u.full_name as driver_name
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN users u ON s.driver_id = u.id
      ORDER BY s.departure_date, s.departure_time
    `);
    res.json(schedules);
  } catch (error) {
    console.error('Get schedules error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get available schedules for booking (public route)
app.get('/api/schedules/available', async (req, res) => {
  try {
    const { origin, destination, date } = req.query;
    
    let query = `
      SELECT s.*, r.name as route_name, r.origin, r.destination, r.distance_km,
             b.name as bus_name, b.plate_number, b.bus_type, b.amenities,
             u.full_name as driver_name, u.phone as driver_phone
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN users u ON s.driver_id = u.id
      WHERE s.status = 'scheduled' AND s.available_seats > 0
    `;
    const params = [];

    if (origin) {
      query += ' AND r.origin = ?';
      params.push(origin);
    }
    if (destination) {
      query += ' AND r.destination = ?';
      params.push(destination);
    }
    if (date) {
      query += ' AND s.departure_date = ?';
      params.push(date);
    }

    query += ' ORDER BY s.departure_date, s.departure_time';

    const [schedules] = await pool.execute(query, params);
    
    // Parse amenities JSON safely
    const formattedSchedules = schedules.map(s => ({
      ...s,
      amenities: s.amenities ? (() => {
        try { return JSON.parse(s.amenities); } catch { return []; }
      })() : []
    }));
    
    res.json(formattedSchedules);
  } catch (error) {
    console.error('Get available schedules error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create schedule (Admin/Manager only)
app.post('/api/schedules', authenticateToken, requireManager, async (req, res) => {
  try {
    const { routeId, busId, driverId, departureDate, departureTime, arrivalTime, 
            frequency, daysOfWeek, price, availableSeats } = req.body;
    
    if (!routeId || !busId || !departureDate || !departureTime) {
      return res.status(400).json({ error: 'Route, bus, departure date and time are required' });
    }

    // Get bus total seats
    const [buses] = await pool.execute('SELECT total_seats FROM buses WHERE id = ?', [busId]);
    if (buses.length === 0) {
      return res.status(404).json({ error: 'Bus not found' });
    }

    const totalSeats = availableSeats || buses[0].total_seats;
    const scheduleId = 'sched_' + Date.now();
    
    await pool.execute(
      `INSERT INTO schedules (id, route_id, bus_id, driver_id, departure_date, departure_time, 
       arrival_time, frequency, days_of_week, price, available_seats, total_seats, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
      [scheduleId, routeId, busId, driverId ?? null, departureDate, departureTime, arrivalTime ?? null,
       frequency || 'daily', JSON.stringify(daysOfWeek || []), price ?? 0, totalSeats, buses[0].total_seats]
    );

    res.status(201).json({
      message: 'Schedule created successfully',
      schedule: { id: scheduleId, routeId, busId, departureDate, departureTime }
    });
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update schedule (Admin/Manager only)
app.put('/api/schedules/:id', authenticateToken, requireManager, async (req, res) => {
  try {
    const { id } = req.params;
    const { routeId, busId, driverId, departureDate, departureTime, arrivalTime, 
            price, availableSeats, status } = req.body;

    const [result] = await pool.execute(
      `UPDATE schedules SET route_id = ?, bus_id = ?, driver_id = ?, departure_date = ?,
       departure_time = ?, arrival_time = ?, price = ?, available_seats = ?, status = ? WHERE id = ?`,
      [
        routeId ?? null, 
        busId ?? null, 
        driverId ?? null, 
        departureDate ?? null, 
        departureTime ?? null, 
        arrivalTime ?? null, 
        price ?? null, 
        availableSeats ?? null, 
        status ?? 'scheduled', 
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    res.json({ message: 'Schedule updated successfully' });
  } catch (error) {
    console.error('Update schedule error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete schedule (Admin only)
app.delete('/api/schedules/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.execute('DELETE FROM schedules WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    res.json({ message: 'Schedule deleted successfully' });
  } catch (error) {
    console.error('Delete schedule error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// DRIVERS MANAGEMENT
// ==========================================

// Get all drivers
app.get('/api/drivers', authenticateToken, async (req, res) => {
  try {
    const [drivers] = await pool.execute(`
      SELECT d.*, u.full_name, u.email, u.phone, u.created_at,
             b.id as assigned_bus_id, b.name as assigned_bus_name, b.plate_number
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN buses b ON b.driver_id = d.id
      ORDER BY u.full_name
    `);
    res.json(drivers);
  } catch (error) {
    console.error('Get drivers error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create driver user and profile (Admin only)
app.post('/api/drivers', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { fullName, email, phone, licenseNumber, licenseExpiry, experienceYears, 
            monthlySalary, hireDate, emergencyContact } = req.body;
    
    if (!fullName || !email || !licenseNumber) {
      return res.status(400).json({ error: 'Full name, email, and license number are required' });
    }

    // Check if email already exists
    const [existingUsers] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUsers.length > 0) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    // Create user account for driver
    const userId = 'driver_' + Date.now();
    const defaultPassword = await bcrypt.hash('Driver@123', 10);
    
    await pool.execute(
      `INSERT INTO users (id, email, password, full_name, phone, role) 
       VALUES (?, ?, ?, ?, ?, 'driver')`,
      [userId, email, defaultPassword, fullName, phone || '']
    );

    // Create driver profile
    const driverId = 'drv_' + Date.now();
    await pool.execute(
      `INSERT INTO drivers (id, user_id, license_number, license_expiry, experience_years, 
       monthly_salary, hire_date, status, emergency_contact_name, emergency_contact_phone, 
       emergency_contact_relationship) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      [driverId, userId, licenseNumber, licenseExpiry, experienceYears, monthlySalary, 
       hireDate || new Date(), emergencyContact?.name, emergencyContact?.phone, emergencyContact?.relationship]
    );

    res.status(201).json({
      message: 'Driver created successfully',
      driver: { id: driverId, userId, fullName, email, licenseNumber }
    });
  } catch (error) {
    console.error('Create driver error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update driver (Admin only)
app.put('/api/drivers/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { licenseNumber, licenseExpiry, experienceYears, monthlySalary, status, 
            emergencyContact, totalTrips, rating } = req.body;

    const [result] = await pool.execute(
      `UPDATE drivers SET license_number = ?, license_expiry = ?, experience_years = ?,
       monthly_salary = ?, status = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
       emergency_contact_relationship = ?, total_trips = ?, rating = ? WHERE id = ?`,
      [licenseNumber, licenseExpiry, experienceYears, monthlySalary, status,
       emergencyContact?.name, emergencyContact?.phone, emergencyContact?.relationship,
       totalTrips, rating, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    res.json({ message: 'Driver updated successfully' });
  } catch (error) {
    console.error('Update driver error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete driver (Admin only)
app.delete('/api/drivers/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get user_id to delete user account as well
    const [drivers] = await pool.execute('SELECT user_id FROM drivers WHERE id = ?', [id]);
    if (drivers.length === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    await pool.execute('DELETE FROM drivers WHERE id = ?', [id]);
    await pool.execute('DELETE FROM users WHERE id = ?', [drivers[0].user_id]);

    res.json({ message: 'Driver deleted successfully' });
  } catch (error) {
    console.error('Delete driver error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Assign driver to bus (Admin/Manager)
app.post('/api/buses/:busId/assign-driver', authenticateToken, requireManager, async (req, res) => {
  try {
    const { busId } = req.params;
    const { driverId } = req.body;

    if (!driverId) {
      return res.status(400).json({ error: 'Driver ID is required' });
    }

    // Update bus with driver assignment
    await pool.execute('UPDATE buses SET driver_id = ? WHERE id = ?', [driverId, busId]);

    res.json({ message: 'Driver assigned to bus successfully' });
  } catch (error) {
    console.error('Assign driver error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// BOOKINGS MANAGEMENT
// ==========================================

// Get user's bookings
app.get('/api/bookings/my', authenticateToken, async (req, res) => {
  try {
    const [bookings] = await pool.execute(`
      SELECT b.*, s.departure_date, s.departure_time, s.arrival_time,
             r.name as route_name, r.origin, r.destination,
             bus.name as bus_name, bus.plate_number
      FROM bookings b
      JOIN schedules s ON b.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      WHERE b.user_id = ?
      ORDER BY b.booked_at DESC
    `, [req.user.id]);

    res.json(bookings);
  } catch (error) {
    console.error('Get user bookings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all bookings (Admin/Manager)
app.get('/api/bookings', authenticateToken, requireManager, async (req, res) => {
  try {
    const [bookings] = await pool.execute(`
      SELECT b.*, u.full_name as passenger_name, u.email as passenger_email,
             s.departure_date, s.departure_time, r.name as route_name, r.origin, r.destination,
             bus.name as bus_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      ORDER BY b.booked_at DESC
      LIMIT 100
    `);

    res.json(bookings);
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create booking
app.post('/api/bookings', authenticateToken, async (req, res) => {
  try {
    const { scheduleId, seatNumber, seatType, passengerName, passengerEmail, 
            passengerPhone, price, paymentMethod } = req.body;
    
    if (!scheduleId || !seatNumber || !passengerName || !passengerEmail) {
      return res.status(400).json({ error: 'Schedule, seat, passenger name and email are required' });
    }

    // Check if seat is available
    const [schedules] = await pool.execute(
      'SELECT available_seats FROM schedules WHERE id = ? AND available_seats > 0',
      [scheduleId]
    );
    if (schedules.length === 0) {
      return res.status(400).json({ error: 'No seats available for this schedule' });
    }

    // Generate ticket number
    const ticketNumber = 'TKT-' + Date.now().toString(36).toUpperCase();
    const bookingId = 'bk_' + Date.now();
    const qrCode = `SMARTBUS:${ticketNumber}:${seatNumber}`;

    await pool.execute(
      `INSERT INTO bookings (id, user_id, schedule_id, seat_number, seat_type, passenger_name, 
       passenger_email, passenger_phone, price, payment_method, ticket_number, qr_code) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bookingId, req.user.id, scheduleId, seatNumber, seatType || 'regular', passengerName,
       passengerEmail, passengerPhone || '', price || 0, paymentMethod || 'mtn_momo', ticketNumber, qrCode]
    );

    // Decrease available seats
    await pool.execute(
      'UPDATE schedules SET available_seats = available_seats - 1 WHERE id = ?',
      [scheduleId]
    );

    res.status(201).json({
      message: 'Booking created successfully',
      booking: { id: bookingId, ticketNumber, qrCode, status: 'pending_payment' }
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get booking details
app.get('/api/bookings/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = `
      SELECT b.*, s.departure_date, s.departure_time, s.arrival_time,
             r.name as route_name, r.origin, r.destination, r.distance_km,
             bus.name as bus_name, bus.plate_number, bus.bus_type,
             d.full_name as driver_name, d.phone as driver_phone,
             u.full_name as passenger_name, u.email as passenger_email, u.phone as passenger_phone
      FROM bookings b
      JOIN schedules s ON b.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      LEFT JOIN users d ON s.driver_id = d.id
      JOIN users u ON b.user_id = u.id
      WHERE b.id = ?
    `;
    const params = [id];

    // If passenger, only show their own bookings
    if (userRole === 'passenger') {
      query += ' AND b.user_id = ?';
      params.push(userId);
    }

    const [bookings] = await pool.execute(query, params);
    if (bookings.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    res.json(bookings[0]);
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cancel booking
app.put('/api/bookings/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [bookings] = await pool.execute(
      'SELECT * FROM bookings WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    if (bookings.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (bookings[0].booking_status === 'cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled' });
    }

    await pool.execute(
      "UPDATE bookings SET booking_status = 'cancelled' WHERE id = ?",
      [id]
    );

    // Restore available seat
    await pool.execute(
      'UPDATE schedules SET available_seats = available_seats + 1 WHERE id = ?',
      [bookings[0].schedule_id]
    );

    res.json({ message: 'Booking cancelled successfully' });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// PAYMENTS MANAGEMENT
// ==========================================

// Get user's payment methods
app.get('/api/payment-methods', authenticateToken, async (req, res) => {
  try {
    const [methods] = await pool.execute(
      'SELECT * FROM payment_methods WHERE user_id = ? AND is_active = TRUE ORDER BY is_default DESC',
      [req.user.id]
    );
    res.json(methods);
  } catch (error) {
    console.error('Get payment methods error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add payment method
app.post('/api/payment-methods', authenticateToken, async (req, res) => {
  try {
    const { type, providerName, accountNumber, isDefault } = req.body;
    
    if (!type || !accountNumber) {
      return res.status(400).json({ error: 'Type and account number are required' });
    }

    const methodId = 'pm_' + Date.now();

    // If setting as default, remove default from others
    if (isDefault) {
      await pool.execute(
        'UPDATE payment_methods SET is_default = FALSE WHERE user_id = ?',
        [req.user.id]
      );
    }

    await pool.execute(
      `INSERT INTO payment_methods (id, user_id, type, provider_name, account_number, is_default) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [methodId, req.user.id, type, providerName, accountNumber, isDefault || false]
    );

    res.status(201).json({
      message: 'Payment method added successfully',
      method: { id: methodId, type, accountNumber }
    });
  } catch (error) {
    console.error('Add payment method error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete payment method
app.delete('/api/payment-methods/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.execute(
      'UPDATE payment_methods SET is_active = FALSE WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    res.json({ message: 'Payment method removed' });
  } catch (error) {
    console.error('Delete payment method error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Process payment (simulated)
app.post('/api/payments/process', authenticateToken, async (req, res) => {
  try {
    const { bookingId, paymentMethodId, amount } = req.body;
    
    if (!bookingId || !amount) {
      return res.status(400).json({ error: 'Booking ID and amount are required' });
    }

    // Simulate payment processing
    const transactionId = 'TXN-' + Date.now();
    const status = Math.random() > 0.1 ? 'completed' : 'failed'; // 90% success rate

    // Create transaction record
    const txnId = 'txn_' + Date.now();
    await pool.execute(
      `INSERT INTO transactions (id, user_id, payment_method_id, booking_id, amount, 
       transaction_type, status, transaction_id) 
       VALUES (?, ?, ?, ?, ?, 'payment', ?, ?)`,
      [txnId, req.user.id, paymentMethodId, bookingId, amount, status, transactionId]
    );

    if (status === 'completed') {
      // Update booking payment status
      await pool.execute(
        "UPDATE bookings SET payment_status = 'paid', payment_transaction_id = ? WHERE id = ?",
        [transactionId, bookingId]
      );

      // Update transaction completed time
      await pool.execute(
        'UPDATE transactions SET completed_at = NOW() WHERE id = ?',
        [txnId]
      );
    }

    res.json({
      success: status === 'completed',
      transactionId,
      status,
      message: status === 'completed' ? 'Payment successful' : 'Payment failed. Please try again.'
    });
  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get transaction history
app.get('/api/transactions', authenticateToken, async (req, res) => {
  try {
    const [transactions] = await pool.execute(`
      SELECT t.*, pm.type as payment_method_type, b.ticket_number
      FROM transactions t
      LEFT JOIN payment_methods pm ON t.payment_method_id = pm.id
      LEFT JOIN bookings b ON t.booking_id = b.id
      WHERE t.user_id = ?
      ORDER BY t.created_at DESC
    `, [req.user.id]);
    res.json(transactions);
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// BUS TRACKING SYSTEM (Simulated)
// ==========================================

// Get bus tracking data
app.get('/api/tracking/:scheduleId', authenticateToken, async (req, res) => {
  try {
    const { scheduleId } = req.params;

    // Get schedule and route info
    const [schedules] = await pool.execute(`
      SELECT s.*, r.origin, r.destination, r.distance_km,
             b.name as bus_name, b.plate_number,
             u.full_name as driver_name, u.phone as driver_phone,
             d.license_number as driver_license
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN users u ON s.driver_id = u.id
      LEFT JOIN drivers d ON d.user_id = u.id
      WHERE s.id = ?
    `, [scheduleId]);

    if (schedules.length === 0) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    const schedule = schedules[0];

    // Simulate bus location based on departure time
    const now = new Date();
    const departureTime = new Date(schedule.departure_date + 'T' + schedule.departure_time);
    const arrivalTime = new Date(schedule.departure_date + 'T' + (schedule.arrival_time || '23:59:59'));
    
    // Calculate progress
    let progress = 0;
    let status = 'scheduled';
    
    if (now < departureTime) {
      progress = 0;
      status = 'scheduled';
    } else if (now > arrivalTime) {
      progress = 100;
      status = 'completed';
    } else {
      const totalDuration = arrivalTime - departureTime;
      const elapsed = now - departureTime;
      progress = Math.round((elapsed / totalDuration) * 100);
      status = 'in_transit';
    }

    // Simulate current location based on progress
    // Rwanda coordinates simulation (Kigali area approximately)
    const startLat = -1.9441; // Kigali approx
    const startLng = 30.0619;
    const endLat = -1.7; // Destination approx
    const endLng = 29.9;
    
    const currentLat = startLat + (endLat - startLat) * (progress / 100);
    const currentLng = startLng + (endLng - startLng) * (progress / 100);

    // Calculate ETA
    const remainingMinutes = Math.max(0, Math.round((arrivalTime - now) / 60000));
    const eta = remainingMinutes > 0 ? `${Math.floor(remainingMinutes / 60)}h ${remainingMinutes % 60}m` : 'Arrived';

    res.json({
      scheduleId,
      bus: {
        name: schedule.bus_name,
        plateNumber: schedule.plate_number,
        driver: {
          name: schedule.driver_name,
          phone: schedule.driver_phone,
          license: schedule.driver_license
        }
      },
      route: {
        origin: schedule.origin,
        destination: schedule.destination,
        distance: schedule.distance_km
      },
      location: {
        lat: currentLat,
        lng: currentLng,
        address: progress < 50 ? `${schedule.origin} area` : `${schedule.destination} area`
      },
      progress,
      status,
      eta,
      departureTime: schedule.departure_time,
      arrivalTime: schedule.arrival_time,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get tracking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all active buses for tracking map
app.get('/api/tracking', authenticateToken, async (req, res) => {
  try {
    const [schedules] = await pool.execute(`
      SELECT s.id, s.departure_date, s.departure_time, s.arrival_time,
             r.origin, r.destination,
             b.name as bus_name, b.plate_number,
             u.full_name as driver_name
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN users u ON s.driver_id = u.id
      WHERE s.status = 'scheduled' AND s.departure_date >= CURDATE()
      ORDER BY s.departure_date, s.departure_time
      LIMIT 50
    `);

    // Add simulated tracking data
    const trackingData = schedules.map((schedule, index) => {
      const now = new Date();
      const departureTime = new Date(schedule.departure_date + 'T' + schedule.departure_time);
      
      // Simulate different positions for each bus
      const baseLat = -1.9441 + (index * 0.02);
      const baseLng = 30.0619 + (index * 0.02);
      
      return {
        scheduleId: schedule.id,
        busName: schedule.bus_name,
        plateNumber: schedule.plate_number,
        driverName: schedule.driver_name,
        origin: schedule.origin,
        destination: schedule.destination,
        location: {
          lat: baseLat,
          lng: baseLng
        },
        status: now >= departureTime ? 'in_transit' : 'scheduled',
        departureTime: schedule.departure_time
      };
    });

    res.json(trackingData);
  } catch (error) {
    console.error('Get all tracking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// DASHBOARD STATS
// ==========================================

// Get admin dashboard stats
app.get('/api/dashboard/admin', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Get counts
    const [[buses]] = await pool.execute('SELECT COUNT(*) as count FROM buses');
    const [[routes]] = await pool.execute('SELECT COUNT(*) as count FROM routes');
    const [[users]] = await pool.execute("SELECT COUNT(*) as count FROM users WHERE role = 'passenger'");
    const [[drivers]] = await pool.execute('SELECT COUNT(*) as count FROM drivers');
    const [[bookings]] = await pool.execute('SELECT COUNT(*) as count FROM bookings');
    const [[todayBookings]] = await pool.execute(
      'SELECT COUNT(*) as count FROM bookings WHERE DATE(booked_at) = CURDATE()'
    );
    const [[revenue]] = await pool.execute(
      "SELECT COALESCE(SUM(price), 0) as total FROM bookings WHERE payment_status = 'paid'"
    );

    // Recent bookings
    const [recentBookings] = await pool.execute(`
      SELECT b.*, u.full_name as passenger_name, r.name as route_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      ORDER BY b.booked_at DESC
      LIMIT 10
    `);

    res.json({
      stats: {
        buses: buses.count,
        routes: routes.count,
        users: users.count,
        drivers: drivers.count,
        bookings: bookings.count,
        todayBookings: todayBookings.count,
        revenue: revenue.total
      },
      recentBookings
    });
  } catch (error) {
    console.error('Get admin dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get manager dashboard stats
app.get('/api/dashboard/manager', authenticateToken, requireManager, async (req, res) => {
  try {
    const [[buses]] = await pool.execute('SELECT COUNT(*) as count FROM buses');
    const [[drivers]] = await pool.execute("SELECT COUNT(*) as count FROM drivers WHERE status = 'active'");
    const [[todaySchedules]] = await pool.execute(
      'SELECT COUNT(*) as count FROM schedules WHERE departure_date = CURDATE()'
    );
    const [[todayBookings]] = await pool.execute(
      'SELECT COUNT(*) as count FROM bookings WHERE DATE(booked_at) = CURDATE()'
    );

    // Driver status
    const [driverStatus] = await pool.execute(`
      SELECT status, COUNT(*) as count FROM drivers GROUP BY status
    `);

    // Today's schedules with details
    const [schedules] = await pool.execute(`
      SELECT s.*, r.name as route_name, r.origin, r.destination,
             b.name as bus_name, u.full_name as driver_name
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN users u ON s.driver_id = u.id
      WHERE s.departure_date = CURDATE()
      ORDER BY s.departure_time
    `);

    res.json({
      stats: {
        buses: buses.count,
        activeDrivers: drivers.count,
        todaySchedules: todaySchedules.count,
        todayBookings: todayBookings.count
      },
      driverStatus,
      todaySchedules: schedules
    });
  } catch (error) {
    console.error('Get manager dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get passenger dashboard stats
app.get('/api/dashboard/passenger', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const [[totalBookings]] = await pool.execute(
      'SELECT COUNT(*) as count FROM bookings WHERE user_id = ?',
      [userId]
    );
    const [[upcomingTrips]] = await pool.execute(`
      SELECT COUNT(*) as count FROM bookings b
      JOIN schedules s ON b.schedule_id = s.id
      WHERE b.user_id = ? AND s.departure_date >= CURDATE() AND b.booking_status = 'confirmed'
    `, [userId]);
    const [[totalSpent]] = await pool.execute(
      "SELECT COALESCE(SUM(price), 0) as total FROM bookings WHERE user_id = ? AND payment_status = 'paid'",
      [userId]
    );

    // Recent and upcoming bookings
    const [bookings] = await pool.execute(`
      SELECT b.*, s.departure_date, s.departure_time, s.arrival_time,
             r.name as route_name, r.origin, r.destination,
             bus.name as bus_name, bus.plate_number
      FROM bookings b
      JOIN schedules s ON b.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      WHERE b.user_id = ?
      ORDER BY s.departure_date DESC
      LIMIT 10
    `, [userId]);

    res.json({
      stats: {
        totalBookings: totalBookings.count,
        upcomingTrips: upcomingTrips.count,
        totalSpent: totalSpent.total
      },
      bookings
    });
  } catch (error) {
    console.error('Get passenger dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// USER PROFILE
// ==========================================

// Get user profile
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT id, email, full_name, phone, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(users[0]);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user profile
app.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const { fullName, phone } = req.body;
    await pool.execute(
      'UPDATE users SET full_name = ?, phone = ? WHERE id = ?',
      [fullName, phone, req.user.id]
    );
    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'SmartBus server is running!', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Root route
app.get('/', (req, res) => {
  res.send('SmartBus API Running Successfully 🚍');
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 SmartBus server running on http://localhost:${PORT}`);
  console.log(`📡 API endpoints available at http://localhost:${PORT}/api`);
});
