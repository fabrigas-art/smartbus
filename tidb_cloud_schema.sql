-- SmartBus Database Schema for TiDB Cloud
-- Database: smartbus_rwanda

-- Create database (if not exists)
CREATE DATABASE IF NOT EXISTS smartbus_rwanda CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smartbus_rwanda;

-- Users table
CREATE TABLE users (
  id VARCHAR(255) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('passenger', 'admin', 'driver') DEFAULT 'passenger',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role (role),
  INDEX idx_created_at (created_at)
);

-- Buses table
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_plate_number (plate_number),
  INDEX idx_status (status),
  INDEX idx_driver_id (driver_id),
  FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Routes table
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_origin_destination (origin, destination),
  INDEX idx_status (status)
);

-- Schedules table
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_route_id (route_id),
  INDEX idx_bus_id (bus_id),
  INDEX idx_driver_id (driver_id),
  INDEX idx_departure_date (departure_date),
  INDEX idx_status (status),
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
  FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE,
  FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Bookings table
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_schedule_id (schedule_id),
  INDEX idx_user_id (user_id),
  INDEX idx_seat_number (seat_number),
  INDEX idx_booking_status (booking_status),
  INDEX idx_payment_status (payment_status),
  INDEX idx_ticket_number (ticket_number),
  FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Payment methods table
CREATE TABLE payment_methods (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  type ENUM('mtn_momo', 'airtel_money', 'card') NOT NULL,
  provider_name VARCHAR(50),
  account_number VARCHAR(100) NOT NULL,
  is_default BOOLEAN DEFAULT FALSE,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_status (status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Transactions table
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_booking_id (booking_id),
  INDEX idx_user_id (user_id),
  INDEX idx_transaction_type (transaction_type),
  INDEX idx_status (status),
  INDEX idx_reference_number (reference_number),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Drivers table (extends users)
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_license_number (license_number),
  INDEX idx_status (status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Sample data insertion (optional - remove if you want empty tables)
-- Note: Passwords are hashed with bcrypt (admin123 = $2a$10$...)

-- Sample users
INSERT IGNORE INTO users (id, email, password, full_name, phone, role) VALUES
('admin_1714387200000', 'admin@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'System Administrator', '+250788123456', 'admin'),
('passenger_1714387200001', 'passenger@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'John Passenger', '+250787654321', 'passenger'),
('driver_1714387200002', 'driver@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Jean Pierre Driver', '+250788111222', 'driver');

-- Sample driver record
INSERT IGNORE INTO drivers (id, user_id, license_number, license_expiry, experience_years, monthly_salary, hire_date, status, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, total_trips, rating) VALUES
('driver_1714387200003', 'driver_1714387200002', 'RW-DL-123456', '2026-12-31', 5, 300000.00, '2020-01-15', 'active', 'Marie Driver', '+250788333444', 'Spouse', 1240, 4.8);

-- Sample buses
INSERT IGNORE INTO buses (id, name, plate_number, driver_name, driver_phone, total_seats, bus_type, amenities, status, driver_id) VALUES
('bus_1714387200001', 'Kigali Express', 'RAB 123A', 'Jean Pierre Driver', '+250788111222', 30, 'executive', '["AC","WiFi","Charging Ports"]', 'active', 'driver_1714387200002'),
('bus_1714387200002', 'Volcano Voyager', 'RAB 456B', 'Jean Pierre Driver', '+250788111222', 25, 'standard', '["AC"]', 'active', 'driver_1714387200002'),
('bus_1714387200003', 'Northern Star', 'RAB 789C', NULL, NULL, 35, 'executive', '["AC","WiFi","Charging Ports"]', 'active', NULL);

-- Sample routes
INSERT IGNORE INTO routes (id, name, origin, destination, distance_km, estimated_duration_minutes, base_price, status) VALUES
('route_1714387200001', 'Kigali-Musanze Express', 'Kigali', 'Musanze', 100, 150, 15000, 'active'),
('route_1714387200002', 'Kigali-Butare Route', 'Kigali', 'Butare', 90, 135, 12000, 'active'),
('route_1714387200003', 'Kigali-Gisenyi Coastal', 'Kigali', 'Gisenyi', 160, 180, 18000, 'active'),
('route_1714387200004', 'Musanze-Kigali Return', 'Musanze', 'Kigali', 100, 150, 15000, 'active');

-- Sample schedules (for today and tomorrow)
INSERT IGNORE INTO schedules (id, route_id, bus_id, driver_id, departure_date, departure_time, arrival_time, frequency, days_of_week, price, available_seats, total_seats, status) VALUES
('sched_1714387200001', 'route_1714387200001', 'bus_1714387200001', 'driver_1714387200002', CURDATE(), '08:00:00', '10:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 25, 30, 'scheduled'),
('sched_1714387200002', 'route_1714387200001', 'bus_1714387200001', 'driver_1714387200002', CURDATE(), '14:00:00', '16:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 28, 30, 'scheduled'),
('sched_1714387200003', 'route_1714387200002', 'bus_1714387200002', 'driver_1714387200002', CURDATE(), '09:00:00', '11:15:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 12000, 22, 25, 'scheduled'),
('sched_1714387200004', 'route_1714387200003', 'bus_1714387200003', 'driver_1714387200002', CURDATE(), '07:30:00', '10:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 18000, 32, 35, 'scheduled'),
('sched_1714387200005', 'route_1714387200001', 'bus_1714387200001', 'driver_1714387200002', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:00:00', '10:30:00', 'daily', '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]', 15000, 30, 30, 'scheduled');
