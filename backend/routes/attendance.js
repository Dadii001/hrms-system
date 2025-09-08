const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Database = require('../utils/database');
const { authMiddleware } = require('../middleware/auth');

const attendanceDb = new Database('attendance');

// Get attendance records
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { employeeId, date, month, year } = req.query;
    let records = await attendanceDb.findAll();

    if (employeeId) {
      records = records.filter(r => r.employeeId === employeeId);
    }

    if (date) {
      records = records.filter(r => r.date === date);
    }

    if (month && year) {
      records = records.filter(r => {
        const recordDate = new Date(r.date);
        return recordDate.getMonth() + 1 === parseInt(month) && 
               recordDate.getFullYear() === parseInt(year);
      });
    }

    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Clock in
router.post('/clock-in', authMiddleware, async (req, res) => {
  try {
    const { employeeId, location, notes } = req.body;
    const today = new Date().toISOString().split('T')[0];
    
    // Check if already clocked in today
    const existingRecord = await attendanceDb.findOne(
      r => r.employeeId === employeeId && r.date === today
    );

    if (existingRecord && existingRecord.clockIn) {
      return res.status(400).json({ error: 'Already clocked in today' });
    }

    const record = {
      id: uuidv4(),
      employeeId,
      date: today,
      clockIn: new Date().toISOString(),
      clockOut: null,
      location,
      notes,
      status: 'present',
      totalHours: 0,
      overtime: 0,
      createdAt: new Date().toISOString()
    };

    await attendanceDb.create(record);
    res.status(201).json(record);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Clock out
router.post('/clock-out', authMiddleware, async (req, res) => {
  try {
    const { employeeId, notes } = req.body;
    const today = new Date().toISOString().split('T')[0];
    
    const record = await attendanceDb.findOne(
      r => r.employeeId === employeeId && r.date === today && !r.clockOut
    );

    if (!record) {
      return res.status(400).json({ error: 'No clock-in record found for today' });
    }

    const clockOut = new Date().toISOString();
    const clockInTime = new Date(record.clockIn);
    const clockOutTime = new Date(clockOut);
    
    // Calculate total hours
    const totalMilliseconds = clockOutTime - clockInTime;
    const totalHours = totalMilliseconds / (1000 * 60 * 60);
    
    // Calculate overtime (assuming 8 hours is standard)
    const overtime = Math.max(0, totalHours - 8);

    const updates = {
      clockOut,
      totalHours: parseFloat(totalHours.toFixed(2)),
      overtime: parseFloat(overtime.toFixed(2)),
      notes: notes || record.notes,
      updatedAt: new Date().toISOString()
    };

    const updatedRecord = await attendanceDb.update(record.id, updates);
    res.json(updatedRecord);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark attendance (for admin/HR)
router.post('/mark', authMiddleware, async (req, res) => {
  try {
    const { employeeId, date, status, clockIn, clockOut, notes } = req.body;
    
    // Check if record exists
    let record = await attendanceDb.findOne(
      r => r.employeeId === employeeId && r.date === date
    );

    if (record) {
      // Update existing record
      const updates = { status, notes, updatedAt: new Date().toISOString() };
      
      if (clockIn) updates.clockIn = clockIn;
      if (clockOut) {
        updates.clockOut = clockOut;
        // Recalculate hours
        const clockInTime = new Date(clockIn || record.clockIn);
        const clockOutTime = new Date(clockOut);
        const totalHours = (clockOutTime - clockInTime) / (1000 * 60 * 60);
        updates.totalHours = parseFloat(totalHours.toFixed(2));
        updates.overtime = Math.max(0, parseFloat((totalHours - 8).toFixed(2)));
      }
      
      const updatedRecord = await attendanceDb.update(record.id, updates);
      res.json(updatedRecord);
    } else {
      // Create new record
      const newRecord = {
        id: uuidv4(),
        employeeId,
        date,
        status,
        clockIn: clockIn || null,
        clockOut: clockOut || null,
        notes,
        totalHours: 0,
        overtime: 0,
        createdAt: new Date().toISOString()
      };

      if (clockIn && clockOut) {
        const clockInTime = new Date(clockIn);
        const clockOutTime = new Date(clockOut);
        const totalHours = (clockOutTime - clockInTime) / (1000 * 60 * 60);
        newRecord.totalHours = parseFloat(totalHours.toFixed(2));
        newRecord.overtime = Math.max(0, parseFloat((totalHours - 8).toFixed(2)));
      }

      await attendanceDb.create(newRecord);
      res.status(201).json(newRecord);
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get attendance summary
router.get('/summary/:employeeId', authMiddleware, async (req, res) => {
  try {
    const { month, year } = req.query;
    const currentMonth = month || new Date().getMonth() + 1;
    const currentYear = year || new Date().getFullYear();
    
    const records = await attendanceDb.find(r => {
      if (r.employeeId !== req.params.employeeId) return false;
      const recordDate = new Date(r.date);
      return recordDate.getMonth() + 1 === parseInt(currentMonth) && 
             recordDate.getFullYear() === parseInt(currentYear);
    });

    const summary = {
      totalDays: records.length,
      present: records.filter(r => r.status === 'present').length,
      absent: records.filter(r => r.status === 'absent').length,
      late: records.filter(r => r.status === 'late').length,
      holiday: records.filter(r => r.status === 'holiday').length,
      leave: records.filter(r => r.status === 'leave').length,
      totalHours: records.reduce((sum, r) => sum + (r.totalHours || 0), 0),
      totalOvertime: records.reduce((sum, r) => sum + (r.overtime || 0), 0)
    };

    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
