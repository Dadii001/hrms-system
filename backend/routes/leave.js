const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Database = require('../utils/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const leaveDb = new Database('leave');
const employeesDb = new Database('employees');

// Get leave requests
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { employeeId, status, type } = req.query;
    let requests = await leaveDb.findAll();

    if (employeeId) {
      requests = requests.filter(r => r.employeeId === employeeId);
    }

    if (status) {
      requests = requests.filter(r => r.status === status);
    }

    if (type) {
      requests = requests.filter(r => r.type === type);
    }

    // Sort by created date (newest first)
    requests.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get leave request by ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const request = await leaveDb.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Leave request not found' });
    }
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Apply for leave
router.post('/', authMiddleware, async (req, res) => {
  try {
    const {
      employeeId,
      type,
      startDate,
      endDate,
      reason,
      documents
    } = req.body;

    // Calculate number of days
    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    // Check employee's leave balance
    const employee = await employeesDb.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const leaveBalance = employee.leaveBalance || { annual: 21, sick: 10, personal: 5 };
    
    if (type === 'annual' && days > leaveBalance.annual) {
      return res.status(400).json({ error: 'Insufficient annual leave balance' });
    }
    if (type === 'sick' && days > leaveBalance.sick) {
      return res.status(400).json({ error: 'Insufficient sick leave balance' });
    }
    if (type === 'personal' && days > leaveBalance.personal) {
      return res.status(400).json({ error: 'Insufficient personal leave balance' });
    }

    const leaveRequest = {
      id: uuidv4(),
      employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      type,
      startDate,
      endDate,
      days,
      reason,
      documents: documents || [],
      status: 'pending',
      appliedOn: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };

    await leaveDb.create(leaveRequest);
    res.status(201).json(leaveRequest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update leave request status (approve/reject)
router.put('/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status, approverComments, approverId } = req.body;
    
    if (!['approved', 'rejected', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const request = await leaveDb.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Can only update pending requests' });
    }

    const updates = {
      status,
      approverComments,
      approverId,
      approvedOn: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Update leave balance if approved
    if (status === 'approved') {
      const employee = await employeesDb.findById(request.employeeId);
      if (employee) {
        const leaveBalance = { ...employee.leaveBalance };
        
        if (request.type === 'annual') {
          leaveBalance.annual = Math.max(0, leaveBalance.annual - request.days);
        } else if (request.type === 'sick') {
          leaveBalance.sick = Math.max(0, leaveBalance.sick - request.days);
        } else if (request.type === 'personal') {
          leaveBalance.personal = Math.max(0, leaveBalance.personal - request.days);
        }
        
        await employeesDb.update(employee.id, { leaveBalance });
      }
    }

    const updatedRequest = await leaveDb.update(req.params.id, updates);
    res.json(updatedRequest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Cancel leave request
router.put('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const request = await leaveDb.findById(req.params.id);
    
    if (!request) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Can only cancel pending requests' });
    }

    const updates = {
      status: 'cancelled',
      cancelledOn: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedRequest = await leaveDb.update(req.params.id, updates);
    res.json(updatedRequest);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get leave balance
router.get('/balance/:employeeId', authMiddleware, async (req, res) => {
  try {
    const employee = await employeesDb.findById(req.params.employeeId);
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const balance = employee.leaveBalance || {
      annual: 21,
      sick: 10,
      personal: 5
    };

    // Get used leave for current year
    const currentYear = new Date().getFullYear();
    const approvedLeaves = await leaveDb.find(r => 
      r.employeeId === req.params.employeeId &&
      r.status === 'approved' &&
      new Date(r.startDate).getFullYear() === currentYear
    );

    const used = {
      annual: 0,
      sick: 0,
      personal: 0
    };

    approvedLeaves.forEach(leave => {
      if (leave.type === 'annual') used.annual += leave.days;
      if (leave.type === 'sick') used.sick += leave.days;
      if (leave.type === 'personal') used.personal += leave.days;
    });

    res.json({
      balance,
      used,
      available: {
        annual: balance.annual,
        sick: balance.sick,
        personal: balance.personal
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
