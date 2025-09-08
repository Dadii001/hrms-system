const express = require('express');
const router = express.Router();
const Database = require('../utils/database');
const { authMiddleware } = require('../middleware/auth');

const employeesDb = new Database('employees');
const attendanceDb = new Database('attendance');
const leaveDb = new Database('leave');
const payrollDb = new Database('payroll');
const departmentsDb = new Database('departments');

// Get dashboard statistics
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    // Get all data
    const employees = await employeesDb.findAll();
    const attendance = await attendanceDb.findAll();
    const leaves = await leaveDb.findAll();
    const departments = await departmentsDb.findAll();
    
    // Calculate statistics
    const totalEmployees = employees.filter(e => e.status === 'active').length;
    const totalDepartments = departments.filter(d => d.status === 'active').length;
    
    // Today's attendance
    const today = new Date().toISOString().split('T')[0];
    const todayAttendance = attendance.filter(a => a.date === today);
    const presentToday = todayAttendance.filter(a => a.status === 'present').length;
    const absentToday = totalEmployees - presentToday;
    
    // Pending leave requests
    const pendingLeaves = leaves.filter(l => l.status === 'pending').length;
    
    // Current month payroll
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    const payrolls = await payrollDb.find(
      p => p.month === currentMonth && p.year === currentYear
    );
    const totalPayroll = payrolls.reduce((sum, p) => sum + p.netSalary, 0);

    res.json({
      totalEmployees,
      totalDepartments,
      presentToday,
      absentToday,
      pendingLeaves,
      totalPayroll: parseFloat(totalPayroll.toFixed(2)),
      attendanceRate: totalEmployees > 0 
        ? parseFloat(((presentToday / totalEmployees) * 100).toFixed(2))
        : 0
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get recent activities
router.get('/activities', authMiddleware, async (req, res) => {
  try {
    const activities = [];
    
    // Get recent employees
    const employees = await employeesDb.findAll();
    const recentEmployees = employees
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 3)
      .map(e => ({
        type: 'employee_added',
        message: `New employee added: ${e.firstName} ${e.lastName}`,
        timestamp: e.createdAt
      }));
    
    // Get recent leave requests
    const leaves = await leaveDb.findAll();
    const recentLeaves = leaves
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 3)
      .map(l => ({
        type: 'leave_request',
        message: `Leave request from ${l.employeeName}`,
        timestamp: l.createdAt,
        status: l.status
      }));
    
    // Combine and sort activities
    activities.push(...recentEmployees, ...recentLeaves);
    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    res.json(activities.slice(0, 10));
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get department distribution
router.get('/department-distribution', authMiddleware, async (req, res) => {
  try {
    const employees = await employeesDb.find(e => e.status === 'active');
    const departments = await departmentsDb.find(d => d.status === 'active');
    
    const distribution = departments.map(dept => ({
      name: dept.name,
      count: employees.filter(e => e.department === dept.name).length
    }));

    res.json(distribution);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get attendance trends (last 7 days)
router.get('/attendance-trends', authMiddleware, async (req, res) => {
  try {
    const trends = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const attendance = await attendanceDb.find(a => a.date === dateStr);
      const present = attendance.filter(a => a.status === 'present').length;
      const absent = attendance.filter(a => a.status === 'absent').length;
      
      trends.push({
        date: dateStr,
        present,
        absent,
        day: date.toLocaleDateString('en-US', { weekday: 'short' })
      });
    }

    res.json(trends);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get upcoming birthdays
router.get('/birthdays', authMiddleware, async (req, res) => {
  try {
    const employees = await employeesDb.find(e => e.status === 'active');
    const today = new Date();
    
    const upcomingBirthdays = employees
      .filter(e => e.dateOfBirth)
      .map(e => {
        const dob = new Date(e.dateOfBirth);
        const thisYearBirthday = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
        
        // If birthday already passed this year, consider next year
        if (thisYearBirthday < today) {
          thisYearBirthday.setFullYear(thisYearBirthday.getFullYear() + 1);
        }
        
        const daysUntil = Math.ceil((thisYearBirthday - today) / (1000 * 60 * 60 * 24));
        
        return {
          name: `${e.firstName} ${e.lastName}`,
          date: e.dateOfBirth,
          daysUntil,
          department: e.department
        };
      })
      .filter(b => b.daysUntil <= 30) // Next 30 days
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 5);

    res.json(upcomingBirthdays);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
