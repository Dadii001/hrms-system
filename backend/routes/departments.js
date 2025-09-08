const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Database = require('../utils/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const departmentsDb = new Database('departments');
const employeesDb = new Database('employees');

// Get all departments
router.get('/', authMiddleware, async (req, res) => {
  try {
    const departments = await departmentsDb.findAll();
    
    // Add employee count to each department
    const employees = await employeesDb.findAll();
    
    const departmentsWithCount = departments.map(dept => {
      const employeeCount = employees.filter(
        emp => emp.department === dept.name && emp.status === 'active'
      ).length;
      
      return {
        ...dept,
        employeeCount
      };
    });

    res.json(departmentsWithCount);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get department by ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const department = await departmentsDb.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({ error: 'Department not found' });
    }

    // Get employees in this department
    const employees = await employeesDb.find(
      emp => emp.department === department.name && emp.status === 'active'
    );

    res.json({
      ...department,
      employees
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create department
router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, managerId, budget, location } = req.body;

    // Check if department already exists
    const existing = await departmentsDb.findOne(d => d.name === name);
    if (existing) {
      return res.status(400).json({ error: 'Department already exists' });
    }

    let managerName = null;
    if (managerId) {
      const manager = await employeesDb.findById(managerId);
      if (manager) {
        managerName = `${manager.firstName} ${manager.lastName}`;
      }
    }

    const department = {
      id: uuidv4(),
      name,
      description,
      managerId,
      managerName,
      budget: budget || 0,
      location,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    await departmentsDb.create(department);
    res.status(201).json(department);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update department
router.put('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const department = await departmentsDb.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({ error: 'Department not found' });
    }

    const updates = { ...req.body };
    
    // If manager changed, update manager name
    if (updates.managerId && updates.managerId !== department.managerId) {
      const manager = await employeesDb.findById(updates.managerId);
      if (manager) {
        updates.managerName = `${manager.firstName} ${manager.lastName}`;
      }
    }

    // If department name changed, update all employees
    if (updates.name && updates.name !== department.name) {
      const employees = await employeesDb.find(
        emp => emp.department === department.name
      );
      
      for (const employee of employees) {
        await employeesDb.update(employee.id, { department: updates.name });
      }
    }

    updates.updatedAt = new Date().toISOString();
    delete updates.id;

    const updatedDepartment = await departmentsDb.update(req.params.id, updates);
    res.json(updatedDepartment);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete department (soft delete)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const department = await departmentsDb.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({ error: 'Department not found' });
    }

    // Check if department has employees
    const employees = await employeesDb.find(
      emp => emp.department === department.name && emp.status === 'active'
    );

    if (employees.length > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete department with active employees' 
      });
    }

    await departmentsDb.update(req.params.id, {
      status: 'inactive',
      updatedAt: new Date().toISOString()
    });

    res.json({ message: 'Department deactivated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
