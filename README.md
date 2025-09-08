# Human Resources Management System (HRMS)

A comprehensive, enterprise-grade HR Management System built with React and Node.js, using JSON files for data storage.

## Features

### Core Modules
- **Employee Management**: Add, edit, view, and manage employee records
- **Attendance Tracking**: Clock in/out, daily attendance marking, and reports
- **Leave Management**: Apply, approve/reject leave requests with balance tracking
- **Payroll Processing**: Generate monthly payroll, calculate salaries, deductions, and allowances
- **Performance Reviews**: Create and manage performance evaluations
- **Department Management**: Organize employees by departments
- **Dashboard**: Real-time statistics and visual analytics

### Key Features
- 🔐 **Secure Authentication**: JWT-based authentication with role-based access
- 📊 **Visual Analytics**: Interactive charts and graphs for data visualization
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile devices
- 🎨 **Modern UI**: Clean, intuitive interface with Tailwind CSS
- 💾 **JSON Database**: Simple file-based storage (easily upgradeable to SQL/MongoDB)
- 🚀 **Fast Performance**: Optimized React components and efficient data handling

## Technology Stack

### Frontend
- React 18
- Tailwind CSS
- Recharts (for data visualization)
- Lucide React (icons)
- React Hook Form
- Axios

### Backend
- Node.js
- Express.js
- JWT Authentication
- Bcrypt (password hashing)
- JSON file storage

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd hrms-system/backend
```

2. Install dependencies:
```bash
npm install
```

3. Start the backend server:
```bash
npm start
```

The backend will run on http://localhost:5000

### Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
```bash
cd hrms-system/frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the React development server:
```bash
npm start
```

The frontend will run on http://localhost:3000

## Default Credentials

When you first run the application, you'll need to create an admin account:

1. Click on "Create Admin Account" on the login page
2. Fill in your details
3. The first user registered becomes the admin

For employees added through the system:
- Default password: `Welcome123!`
- Users will be prompted to change password on first login

## Usage Guide

### Getting Started

1. **Create Admin Account**: Register the first admin account
2. **Add Departments**: Set up your organizational departments
3. **Add Employees**: Create employee records with all necessary details
4. **Configure Leave Policies**: Set up leave balances and policies
5. **Start Using**: Begin tracking attendance, processing leave requests, and generating payroll

### Module Overview

#### Dashboard
- View real-time statistics
- Monitor attendance trends
- Track department distribution
- See upcoming birthdays and events

#### Employee Management
- Add new employees with complete profiles
- Search and filter employees
- Update employee information
- Manage employee status (active/inactive)

#### Attendance
- Mark daily attendance
- Clock in/out functionality
- View attendance reports
- Track overtime hours

#### Leave Management
- Apply for leave
- Approve/reject requests (HR/Admin)
- Track leave balances
- View leave history

#### Payroll
- Generate monthly payroll
- Calculate salaries with allowances and deductions
- Process payments
- Download payslips

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - Register admin (first user only)
- `POST /api/auth/change-password` - Change password

### Employees
- `GET /api/employees` - Get all employees
- `GET /api/employees/:id` - Get employee by ID
- `POST /api/employees` - Create new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Soft delete employee

### Attendance
- `GET /api/attendance` - Get attendance records
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `POST /api/attendance/mark` - Mark attendance
- `GET /api/attendance/summary/:employeeId` - Get attendance summary

### Leave
- `GET /api/leave` - Get leave requests
- `POST /api/leave` - Apply for leave
- `PUT /api/leave/:id/status` - Approve/reject leave
- `GET /api/leave/balance/:employeeId` - Get leave balance

### Payroll
- `GET /api/payroll` - Get payroll records
- `POST /api/payroll/generate` - Generate monthly payroll
- `PUT /api/payroll/:id/status` - Update payroll status
- `GET /api/payroll/payslip/:id` - Get payslip

## Data Structure

The system uses JSON files stored in `/backend/data/`:
- `users.json` - User authentication data
- `employees.json` - Employee records
- `attendance.json` - Attendance records
- `leave.json` - Leave requests
- `payroll.json` - Payroll records
- `performance.json` - Performance reviews
- `departments.json` - Department data

## Security Features

- Password hashing with bcrypt
- JWT token authentication
- Role-based access control (Admin, HR, Employee)
- Secure API endpoints
- Input validation

## Customization

### Adding New Features
1. Create new route in `/backend/routes/`
2. Add corresponding React component in `/frontend/src/`
3. Update navigation menu
4. Create JSON data file if needed

### Changing Styling
- Modify Tailwind classes in components
- Update `tailwind.config.js` for theme customization
- Edit `index.css` for global styles

## Deployment

### Backend Deployment
1. Set environment variables in production
2. Use PM2 or similar process manager
3. Configure CORS for production domain
4. Set up SSL certificate

### Frontend Deployment
1. Build production version: `npm run build`
2. Deploy to static hosting (Netlify, Vercel, etc.)
3. Update API_BASE_URL for production

## Troubleshooting

### Common Issues

1. **Port already in use**: Change port in `.env` file
2. **CORS errors**: Check CORS configuration in backend
3. **Authentication issues**: Clear localStorage and re-login
4. **Data not loading**: Check if JSON files exist in `/backend/data/`

## Future Enhancements

- [ ] Database integration (PostgreSQL/MongoDB)
- [ ] Email notifications
- [ ] Document management
- [ ] Training module
- [ ] Recruitment system
- [ ] Mobile app
- [ ] Advanced reporting
- [ ] Multi-language support
- [ ] Backup and restore functionality
- [ ] Audit logs

## Support

For issues, questions, or contributions, please create an issue in the repository.

## License

MIT License - feel free to use this project for personal or commercial purposes.

---

Built with ❤️ for modern HR management