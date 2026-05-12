-- Create admin user in the database
-- Run this SQL in your phpMyAdmin to create an admin account

-- First, let's add a role column to the users table if it doesn't exist
ALTER TABLE users ADD COLUMN role ENUM('admin', 'passenger') DEFAULT 'passenger';

-- Insert admin user (change password as needed)
INSERT INTO users (id, email, password, role) VALUES (
  'admin_' + UNIX_TIMESTAMP(),
  'admin@smartbus.rw',
  '$2a$10$YourHashedPasswordHere', -- This will be replaced with actual hash
  'admin'
);

-- Or create a simple admin with password 'admin123'
-- You can also manually insert this in phpMyAdmin:
-- id: admin_001
-- email: admin@smartbus.rw  
-- password: $2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi
-- role: admin
-- created_at: current timestamp
