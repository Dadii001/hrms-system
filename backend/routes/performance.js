const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Database = require('../utils/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const performanceDb = new Database('performance');
const employeesDb = new Database('employees');

// Get performance reviews
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { employeeId, reviewerId, status, year } = req.query;
    let reviews = await performanceDb.findAll();

    if (employeeId) {
      reviews = reviews.filter(r => r.employeeId === employeeId);
    }

    if (reviewerId) {
      reviews = reviews.filter(r => r.reviewerId === reviewerId);
    }

    if (status) {
      reviews = reviews.filter(r => r.status === status);
    }

    if (year) {
      reviews = reviews.filter(r => r.year === parseInt(year));
    }

    res.json(reviews);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create performance review
router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const {
      employeeId,
      reviewerId,
      reviewPeriod,
      year,
      ratings,
      goals,
      achievements,
      areasOfImprovement,
      overallComments,
      overallRating
    } = req.body;

    const employee = await employeesDb.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const reviewer = await employeesDb.findById(reviewerId);
    if (!reviewer) {
      return res.status(404).json({ error: 'Reviewer not found' });
    }

    const review = {
      id: uuidv4(),
      employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      reviewerId,
      reviewerName: `${reviewer.firstName} ${reviewer.lastName}`,
      reviewPeriod,
      year,
      ratings: ratings || {
        quality: 0,
        productivity: 0,
        knowledge: 0,
        communication: 0,
        teamwork: 0,
        initiative: 0,
        punctuality: 0,
        leadership: 0
      },
      goals: goals || [],
      achievements: achievements || [],
      areasOfImprovement: areasOfImprovement || [],
      overallComments,
      overallRating,
      status: 'draft',
      createdAt: new Date().toISOString()
    };

    await performanceDb.create(review);
    res.status(201).json(review);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update performance review
router.put('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const review = await performanceDb.findById(req.params.id);
    
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const updates = {
      ...req.body,
      updatedAt: new Date().toISOString()
    };

    delete updates.id; // Prevent ID update

    const updatedReview = await performanceDb.update(req.params.id, updates);
    res.json(updatedReview);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Submit review for approval
router.put('/:id/submit', authMiddleware, async (req, res) => {
  try {
    const review = await performanceDb.findById(req.params.id);
    
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (review.status !== 'draft') {
      return res.status(400).json({ error: 'Can only submit draft reviews' });
    }

    const updates = {
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedReview = await performanceDb.update(req.params.id, updates);
    res.json(updatedReview);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Approve/reject review
router.put('/:id/approve', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { approved, comments } = req.body;
    
    const review = await performanceDb.findById(req.params.id);
    
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (review.status !== 'submitted') {
      return res.status(400).json({ error: 'Can only approve submitted reviews' });
    }

    const updates = {
      status: approved ? 'approved' : 'rejected',
      approvalComments: comments,
      approvedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedReview = await performanceDb.update(req.params.id, updates);
    res.json(updatedReview);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get performance summary for an employee
router.get('/summary/:employeeId', authMiddleware, async (req, res) => {
  try {
    const reviews = await performanceDb.find(
      r => r.employeeId === req.params.employeeId && r.status === 'approved'
    );

    if (reviews.length === 0) {
      return res.json({
        averageRating: 0,
        totalReviews: 0,
        latestReview: null,
        ratingTrend: []
      });
    }

    // Calculate average ratings
    const averageRating = reviews.reduce((sum, r) => sum + (r.overallRating || 0), 0) / reviews.length;
    
    // Get rating trend
    const ratingTrend = reviews
      .sort((a, b) => a.year - b.year)
      .map(r => ({
        year: r.year,
        period: r.reviewPeriod,
        rating: r.overallRating
      }));

    const latestReview = reviews.sort((a, b) => 
      new Date(b.createdAt) - new Date(a.createdAt)
    )[0];

    res.json({
      averageRating: parseFloat(averageRating.toFixed(2)),
      totalReviews: reviews.length,
      latestReview,
      ratingTrend
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
