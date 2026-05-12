# SmartBus Rwanda Backend Server

This is the Node.js/Express backend server for the SmartBus Rwanda booking system.

## Setup Instructions

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Configure Environment
Copy `.env` file and update your MySQL credentials:
```bash
DB_HOST=localhost
DB_PORT=3306
DB_NAME=smartbus_rwanda
DB_USER=root
DB_PASSWORD=your_mysql_password
```

### 3. Setup MySQL Database
Run the SQL commands from `../mysql_schema.sql` in your phpMyAdmin to create the database tables.

### 4. Start the Server
```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3001`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login

### Users (Admin only)
- `GET /api/users` - Get all users
- `PUT /api/users/:id/role` - Update user role

### Test
- `GET /api/test` - Test server connection

## Database Schema

The server connects to a MySQL database with the following tables:
- `users` - User accounts and authentication
- `routes` - Bus routes
- `buses` - Bus information
- `schedules` - Bus schedules
- `seats` - Seat configurations
- `bookings` - Booking records
- `payments` - Payment records

## Security Features

- JWT token authentication
- Password hashing with bcrypt
- Role-based access control
- CORS protection
- Input validation

## Development

The server uses nodemon for development with auto-restart on file changes.

## Frontend Integration

The frontend (React app) should connect to this server at:
- Development: `http://localhost:3001`
- Production: Your deployed server URL
