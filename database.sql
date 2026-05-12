-- SmartBus Rwanda Database Schema
-- Create database if not exists
CREATE DATABASE IF NOT EXISTS smartbus_rwanda;
USE smartbus_rwanda;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(255) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role ENUM('passenger', 'manager', 'admin') DEFAULT 'passenger',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Buses table
CREATE TABLE IF NOT EXISTS buses (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    plate_number VARCHAR(20) UNIQUE NOT NULL,
    total_seats INT NOT NULL,
    bus_type VARCHAR(50),
    status ENUM('active', 'inactive', 'maintenance') DEFAULT 'active',
    driver_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Routes table
CREATE TABLE IF NOT EXISTS routes (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    origin VARCHAR(255) NOT NULL,
    destination VARCHAR(255) NOT NULL,
    distance_km DECIMAL(8,2),
    estimated_duration_minutes INT,
    base_price DECIMAL(10,2),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Schedules table
CREATE TABLE IF NOT EXISTS schedules (
    id VARCHAR(255) PRIMARY KEY,
    route_id VARCHAR(255) NOT NULL,
    bus_id VARCHAR(255) NOT NULL,
    driver_id VARCHAR(255) NOT NULL,
    departure_date DATE NOT NULL,
    departure_time TIME NOT NULL,
    arrival_time TIME NOT NULL,
    frequency ENUM('daily', 'weekly', 'custom') DEFAULT 'daily',
    days_of_week JSON,
    available_seats INT NOT NULL,
    total_seats INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    status ENUM('scheduled', 'active', 'completed', 'cancelled') DEFAULT 'scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
    FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE,
    FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Bookings table
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    schedule_id VARCHAR(255) NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    seat_type ENUM('regular', 'vip', 'premium') DEFAULT 'regular',
    passenger_name VARCHAR(255) NOT NULL,
    passenger_email VARCHAR(255) NOT NULL,
    passenger_phone VARCHAR(20),
    price DECIMAL(10,2) NOT NULL,
    payment_method ENUM('mtn_momo', 'airtel_money', 'card', 'cash') NOT NULL,
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    payment_transaction_id VARCHAR(255),
    booking_status ENUM('confirmed', 'cancelled', 'completed') DEFAULT 'confirmed',
    qr_code TEXT,
    ticket_number VARCHAR(255) UNIQUE,
    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE
);

-- Payment Methods table
CREATE TABLE IF NOT EXISTS payment_methods (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    type ENUM('mtn_momo', 'airtel_money', 'card') NOT NULL,
    provider_name VARCHAR(255),
    account_number VARCHAR(255) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    payment_method_id VARCHAR(255) NOT NULL,
    booking_id VARCHAR(255),
    amount DECIMAL(10,2) NOT NULL,
    transaction_type ENUM('payment', 'refund', 'transfer') DEFAULT 'payment',
    status ENUM('pending', 'processing', 'completed', 'failed', 'cancelled') DEFAULT 'pending',
    description TEXT,
    transaction_id VARCHAR(255) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
);

-- Drivers table (extended user info)
CREATE TABLE IF NOT EXISTS drivers (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    license_number VARCHAR(255) UNIQUE NOT NULL,
    license_expiry DATE,
    experience_years INT,
    monthly_salary DECIMAL(10,2),
    hire_date DATE,
    status ENUM('active', 'inactive', 'on_duty', 'on_leave', 'suspended') DEFAULT 'active',
    total_trips INT DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0.00,
    next_of_kin_name VARCHAR(255),
    next_of_kin_phone VARCHAR(20),
    next_of_kin_relationship VARCHAR(50),
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    background_check_status ENUM('completed', 'pending', 'expired') DEFAULT 'pending',
    insurance_expiry DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Driver Performance table
CREATE TABLE IF NOT EXISTS driver_performance (
    id VARCHAR(255) PRIMARY KEY,
    driver_id VARCHAR(255) NOT NULL,
    on_time_performance DECIMAL(5,2) DEFAULT 0.00,
    customer_rating DECIMAL(3,2) DEFAULT 0.00,
    incidents_count INT DEFAULT 0,
    fuel_efficiency DECIMAL(5,2) DEFAULT 0.00,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
);

-- Insert sample data for testing
INSERT IGNORE INTO users (id, email, password, full_name, phone, role) VALUES
('admin_1714387200000', 'admin@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'System Administrator', '+250788123456', 'admin'),
('manager_1714387200001', 'manager@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Operations Manager', '+250788987654', 'manager'),
('passenger_1714387200002', 'passenger@smartbus.rw', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'John Passenger', '+250787654321', 'passenger');

-- Sample routes
INSERT IGNORE INTO routes (id, name, origin, destination, distance_km, estimated_duration_minutes, base_price) VALUES
('route_001', 'Kigali - Musanze', 'Kigali', 'Musanze', 115.00, 150, 15000.00),
('route_002', 'Kigali - Butare', 'Kigali', 'Butare', 135.00, 165, 12000.00),
('route_003', 'Kigali - Gisenyi', 'Kigali', 'Gisenyi', 95.00, 120, 18000.00);

-- Sample buses
INSERT IGNORE INTO buses (id, name, plate_number, total_seats, bus_type, driver_id) VALUES
('bus_001', 'Express Bus 01', 'RAB 123A', 45, 'Express', 'driver_001'),
('bus_002', 'Comfort Bus 03', 'RAB 456B', 40, 'Comfort', 'driver_002'),
('bus_003', 'Express Bus 02', 'RAB 789C', 50, 'Express', 'driver_003');

-- Sample drivers
INSERT IGNORE INTO drivers (id, user_id, license_number, license_expiry, experience_years, monthly_salary, hire_date, status) VALUES
('driver_001', 'driver_001', 'DL-2023-001234', '2025-12-31', 5, 450000.00, '2022-01-15', 'active'),
('driver_002', 'driver_002', 'DL-2022-005678', '2024-09-15', 3, 380000.00, '2023-03-20', 'active'),
('driver_003', 'driver_003', 'DL-2021-009876', '2026-03-20', 8, 550000.00, '2020-05-10', 'active');

-- Sample schedules
INSERT IGNORE INTO schedules (id, route_id, bus_id, driver_id, departure_date, departure_time, arrival_time, frequency, available_seats, total_seats, price, status) VALUES
('sched_001', 'route_001', 'bus_001', 'driver_001', CURDATE(), '08:00:00', '10:30:00', 'daily', 35, 45, 15000.00, 'scheduled'),
('sched_002', 'route_002', 'bus_002', 'driver_002', CURDATE(), '09:30:00', '11:45:00', 'daily', 28, 40, 12000.00, 'scheduled'),
('sched_003', 'route_003', 'bus_003', 'driver_003', CURDATE(), '07:15:00', '10:15:00', 'weekly', 42, 50, 18000.00, 'scheduled');
