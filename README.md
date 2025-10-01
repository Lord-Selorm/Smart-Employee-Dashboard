# Smart Employee Dashboard

A modern, responsive employee dashboard application built with Node.js, Express, SQLite, and vanilla JavaScript.

## Features

- **User Authentication**: Secure login/logout functionality with JWT
- **Dashboard**: Overview of key metrics and recent activities
- **Attendance Tracking**: Record and view employee check-ins/check-outs
- **Employee Management**: Add, view, and manage employee records (admin only)
- **Reports**: Generate and view attendance reports
- **Responsive Design**: Works on desktop and mobile devices
- **Dark/Light Theme**: Toggle between light and dark themes

## Tech Stack

- **Backend**: Node.js, Express
- **Database**: SQLite with Sequelize ORM
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Authentication**: JWT (JSON Web Tokens)
- **Styling**: Custom CSS with Flexbox and Grid

## Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/smart-employee-dashboard.git
   cd smart-employee-dashboard
   ```

2. **Install dependencies**
   ```bash
   cd server
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the `server` directory with the following variables:
   ```
   PORT=5000
   NODE_ENV=development
   JWT_SECRET=your_jwt_secret_key_here
   ADMIN_EMAIL=admin@example.com
   ADMIN_PASSWORD=admin123
   ```

4. **Initialize the database**
   ```bash
   npm run db:reset
   ```
   This will create the SQLite database file and seed it with initial data.

## Running the Application

1. **Start the server**
   ```bash
   npm start
   ```
   The server will start on `http://localhost:5000` by default.

2. **Access the application**
   Open your browser and navigate to `http://localhost:5000`

## Default Admin Credentials

- **Email**: admin@example.com
- **Password**: admin123

## Available Scripts

- `npm start`: Start the server in production mode
- `npm run dev`: Start the server in development mode with nodemon
- `npm run db:reset`: Reset and reseed the database
- `npm test`: Run tests

## Project Structure

```
smart-employee-dashboard/
├── server/                  # Backend server
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Custom middleware
│   │   ├── models/         # Database models
│   │   ├── routes/         # API routes
│   │   ├── utils/          # Utility functions
│   │   └── index.js        # Main server file
│   ├── .env               # Environment variables
│   └── package.json
├── public/                 # Frontend static files
│   ├── css/               # Stylesheets
│   ├── js/                # JavaScript files
│   ├── images/            # Image assets
│   ├── index.html         # Main HTML file
│   └── login.html         # Login page
└── README.md
```

## API Documentation

### Authentication

- `POST /api/auth/login` - Authenticate user and get token
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```

- `GET /api/auth/user` - Get current user data
- `POST /api/auth/logout` - Logout user (invalidate token)

### Employees

- `GET /api/employees` - Get all employees
- `GET /api/employees/:id` - Get employee by ID
- `POST /api/employees` - Create new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee

### Attendance

- `GET /api/attendance` - Get attendance records
- `POST /api/attendance/check-in` - Record check-in
- `POST /api/attendance/check-out` - Record check-out
- `GET /api/attendance/reports` - Generate attendance reports

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Font Awesome](https://fontawesome.com/) for icons
- [Google Fonts](https://fonts.google.com/) for typography
- [UI Avatars](https://ui-avatars.com/) for user avatars Employee Dashboard

A comprehensive employee management system with attendance tracking, employee profiles, and reporting features.

## Features

- **User Authentication**
  - Login/Register with JWT authentication
  - Role-based access control (Admin/Employee)
  - Password reset functionality

- **Employee Management**
  - View and update employee profiles
  - Department management
  - Employee directory

- **Attendance Tracking**
  - Check-in/Check-out system
  - Attendance history
  - Late arrival tracking
  - Leave management

- **Reports & Analytics**
  - Attendance reports
  - Department-wise analytics
  - Employee performance metrics
  - Export to CSV/PDF

- **Responsive Design**
  - Mobile-friendly interface
  - Dashboard with key metrics
  - Interactive charts and graphs

## Tech Stack

### Frontend
- React.js
- Redux (for state management)
- React Router (for navigation)
- Tailwind CSS (for styling)
- Chart.js (for data visualization)
- Axios (for API calls)

### Backend
- Node.js with Express
- MongoDB (with Mongoose ODM)
- JWT (for authentication)
- Bcrypt (for password hashing)

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm (v6 or higher) or yarn
- MongoDB (local or Atlas)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/smart-employee-dashboard.git
   cd smart-employee-dashboard
   ```

2. **Install server dependencies**
   ```bash
   cd server
   npm install
   ```

3. **Install client dependencies**
   ```bash
   cd ../client
   npm install
   ```

4. **Environment Setup**
   - Create a `.env` file in the server directory:
     ```
     PORT=5000
     MONGODB_URI=your_mongodb_connection_string
     JWT_SECRET=your_jwt_secret
     NODE_ENV=development
     ```

### Running the Application

1. **Start the backend server**
   ```bash
   cd server
   npm run dev
   ```

2. **Start the frontend development server**
   ```bash
   cd client
   npm start
   ```

3. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## Project Structure

```
smart-employee-dashboard/
├── client/                 # Frontend React application
│   ├── public/             # Static files
│   └── src/                # React source files
│       ├── components/     # Reusable components
│       ├── pages/          # Page components
│       ├── services/       # API services
│       ├── store/          # Redux store
│       └── utils/          # Utility functions
└── server/                 # Backend Express server
    ├── config/            # Configuration files
    ├── controllers/       # Route controllers
    ├── middleware/        # Custom middleware
    ├── models/            # MongoDB models
    ├── routes/            # API routes
    └── utils/             # Utility functions
```

## Available Scripts

### Client
- `npm start` - Start the development server
- `npm test` - Run tests
- `npm run build` - Build for production

### Server
- `npm run dev` - Start the development server with nodemon
- `npm start` - Start the production server
- `npm test` - Run tests

## Environment Variables

### Server
- `PORT` - Server port (default: 5000)
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT
- `NODE_ENV` - Environment (development/production)

## API Documentation

API documentation is available at `/api-docs` when running the server in development mode.

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Create React App](https://create-react-app.dev/)
- [Express.js](https://expressjs.com/)
- [MongoDB](https://www.mongodb.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Chart.js](https://www.chartjs.org/)
