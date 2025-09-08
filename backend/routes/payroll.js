const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Database = require('../utils/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const payrollDb = new Database('payroll');
const employeesDb = new Database('employees');
const attendanceDb = new Database('attendance');

// Get payroll records
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { employeeId, month, year, status } = req.query;
    let records = await payrollDb.findAll();

    if (employeeId) {
      records = records.filter(r => r.employeeId === employeeId);
    }

    if (month) {
      records = records.filter(r => r.month === parseInt(month));
    }

    if (year) {
      records = records.filter(r => r.year === parseInt(year));
    }

    if (status) {
      records = records.filter(r => r.status === status);
    }

    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Generate payroll for a month
router.post('/generate', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { month, year } = req.body;
    
    // Get all active employees
    const employees = await employeesDb.find(e => e.status === 'active');
    const payrollRecords = [];

    for (const employee of employees) {
      // Check if payroll already exists
      const existing = await payrollDb.findOne(
        p => p.employeeId === employee.id && 
             p.month === month && 
             p.year === year
      );

      if (existing) {
        continue; // Skip if already generated
      }

      // Get attendance data for the month
      const attendanceRecords = await attendanceDb.find(r => {
        if (r.employeeId !== employee.id) return false;
        const recordDate = new Date(r.date);
        return recordDate.getMonth() + 1 === month && 
               recordDate.getFullYear() === year;
      });

      // Calculate working days and overtime
      const presentDays = attendanceRecords.filter(r => r.status === 'present').length;
      const totalOvertime = attendanceRecords.reduce((sum, r) => sum + (r.overtime || 0), 0);
      
      // Calculate salary components
      const basicSalary = employee.salary || 0;
      const dailyRate = basicSalary / 30; // Assuming 30 days month
      const overtimeRate = (basicSalary / 30 / 8) * 1.5; // 1.5x hourly rate
      
      const earnedBasic = dailyRate * presentDays;
      const overtimePay = overtimeRate * totalOvertime;
      
      // Calculate deductions (example rates)
      const tax = earnedBasic * 0.1; // 10% tax
      const insurance = 500; // Fixed insurance
      const providentFund = earnedBasic * 0.05; // 5% PF
      
      // Calculate allowances
      const houseAllowance = basicSalary * 0.2; // 20% HRA
      const transportAllowance = 2000; // Fixed transport
      const mealAllowance = 1500; // Fixed meal
      
      const totalEarnings = earnedBasic + overtimePay + houseAllowance + transportAllowance + mealAllowance;
      const totalDeductions = tax + insurance + providentFund;
      const netSalary = totalEarnings - totalDeductions;

      const payrollRecord = {
        id: uuidv4(),
        employeeId: employee.id,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        employeeCode: employee.employeeCode,
        month,
        year,
        basicSalary,
        earnings: {
          basic: parseFloat(earnedBasic.toFixed(2)),
          overtime: parseFloat(overtimePay.toFixed(2)),
          houseAllowance: parseFloat(houseAllowance.toFixed(2)),
          transportAllowance,
          mealAllowance
        },
        deductions: {
          tax: parseFloat(tax.toFixed(2)),
          insurance,
          providentFund: parseFloat(providentFund.toFixed(2))
        },
        workingDays: presentDays,
        totalOvertime: parseFloat(totalOvertime.toFixed(2)),
        totalEarnings: parseFloat(totalEarnings.toFixed(2)),
        totalDeductions: parseFloat(totalDeductions.toFixed(2)),
        netSalary: parseFloat(netSalary.toFixed(2)),
        status: 'draft',
        createdAt: new Date().toISOString()
      };

      await payrollDb.create(payrollRecord);
      payrollRecords.push(payrollRecord);
    }

    res.status(201).json({
      message: `Generated payroll for ${payrollRecords.length} employees`,
      records: payrollRecords
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update payroll status
router.put('/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['draft', 'approved', 'paid'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const payroll = await payrollDb.findById(req.params.id);
    if (!payroll) {
      return res.status(404).json({ error: 'Payroll record not found' });
    }

    const updates = {
      status,
      updatedAt: new Date().toISOString()
    };

    if (status === 'paid') {
      updates.paidOn = new Date().toISOString();
    }

    const updatedPayroll = await payrollDb.update(req.params.id, updates);
    res.json(updatedPayroll);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Process bulk payment
router.post('/process-payment', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { payrollIds, paymentMethod, paymentDate } = req.body;
    
    const updatedRecords = [];
    
    for (const id of payrollIds) {
      const payroll = await payrollDb.findById(id);
      
      if (payroll && payroll.status === 'approved') {
        const updated = await payrollDb.update(id, {
          status: 'paid',
          paymentMethod,
          paidOn: paymentDate || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        updatedRecords.push(updated);
      }
    }

    res.json({
      message: `Processed payment for ${updatedRecords.length} records`,
      records: updatedRecords
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get payslip
router.get('/payslip/:id', authMiddleware, async (req, res) => {
  try {
    const payroll = await payrollDb.findById(req.params.id);
    
    if (!payroll) {
      return res.status(404).json({ error: 'Payroll record not found' });
    }

    // Get employee details
    const employee = await employeesDb.findById(payroll.employeeId);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const payslip = {
      ...payroll,
      employee: {
        name: `${employee.firstName} ${employee.lastName}`,
        code: employee.employeeCode,
        department: employee.department,
        position: employee.position,
        email: employee.email
      },
      company: {
        name: 'Your Company Name',
        address: '123 Business Street, City, Country',
        phone: '+1234567890',
        email: 'hr@company.com'
      }
    };

    res.json(payslip);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
