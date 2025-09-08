const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const Database = require('../utils/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const employeesDb = new Database('employees');
const usersDb = new Database('users');

// Get all employees
router.get('/', authMiddleware, async (req, res) => {
  try {
    const employees = await employeesDb.findAll();
    res.json(employees);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get employee by ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const employee = await employeesDb.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    res.json(employee);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new employee
router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      department,
      position,
      salary,
      joinDate,
      dateOfBirth,
      address,
      emergencyContact,
      role = 'employee'
    } = req.body;

    // Check if email already exists
    const existingEmployee = await employeesDb.findOne(e => e.email === email);
    if (existingEmployee) {
      return res.status(400).json({ error: 'Employee with this email already exists' });
    }

    const employeeId = uuidv4();
    
    // Create employee record
    const newEmployee = {
      id: employeeId,
      employeeCode: `EMP${Date.now().toString().slice(-6)}`,
      firstName,
      lastName,
      email,
      phone,
      department,
      position,
      salary,
      joinDate,
      dateOfBirth,
      address,
      emergencyContact,
      status: 'active',
      leaveBalance: {
        annual: 21,
        sick: 10,
        personal: 5
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await employeesDb.create(newEmployee);

    // Create user account for the employee
    const defaultPassword = 'Welcome123!';
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);
    
    const newUser = {
      id: uuidv4(),
      employeeId: employeeId,
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role,
      mustChangePassword: true,
      createdAt: new Date().toISOString()
    };

    await usersDb.create(newUser);

    res.status(201).json({ 
      employee: newEmployee,
      message: `Employee created successfully. Default password is: ${defaultPassword}`
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update employee
router.put('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const updates = { ...req.body, updatedAt: new Date().toISOString() };
    delete updates.id; // Prevent ID update
    
    const updatedEmployee = await employeesDb.update(req.params.id, updates);
    
    if (!updatedEmployee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Update user record if email changed
    if (updates.email) {
      const user = await usersDb.findOne(u => u.employeeId === req.params.id);
      if (user) {
        await usersDb.update(user.id, { email: updates.email });
      }
    }

    res.json(updatedEmployee);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete employee (soft delete - change status)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const employee = await employeesDb.findById(req.params.id);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    await employeesDb.update(req.params.id, { 
      status: 'inactive',
      updatedAt: new Date().toISOString()
    });

    // Deactivate user account
    const user = await usersDb.findOne(u => u.employeeId === req.params.id);
    if (user) {
      await usersDb.update(user.id, { status: 'inactive' });
    }

    res.json({ message: 'Employee deactivated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
