import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { startBreak, endBreak, getBreakSummary, validateBreakType } from '../services/break.service';

const router = Router();

// POST /api/time/break/start - Start a new break
router.post('/break/start', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const { type } = req.body;

    // Validate request body
    if (!type) {
      return res.status(400).json({ 
        success: false,
        error: 'Break type is required' 
      });
    }

    if (!validateBreakType(type)) {
      return res.status(400).json({ 
        success: false,
        error: 'Break type must be "lunch" or "short"' 
      });
    }

    // Call break service to start break
    const breakEntry = await startBreak(userId, type);

    res.json({ 
      success: true, 
      breakEntry 
    });
  } catch (error: any) {
    console.error('Break start error:', error);
    
    // Handle timeclock validation error with 400 Bad Request
    if (error.message === 'You must be clocked in to start a break') {
      return res.status(400).json({ 
        success: false,
        error: error.message 
      });
    }
    
    // Handle validation errors with 409 Conflict
    if (error.message === 'Another break is active' ||
        error.message === 'Lunch break already taken today') {
      return res.status(409).json({ 
        success: false,
        error: error.message 
      });
    }
    
    // Handle invalid break type with 400 Bad Request
    if (error.message === 'Break type must be "lunch" or "short"') {
      return res.status(400).json({ 
        success: false,
        error: error.message 
      });
    }
    
    // Database or other errors
    res.status(500).json({ 
      success: false,
      error: 'Server error' 
    });
  }
});

// POST /api/time/break/end - End the active break
router.post('/break/end', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;

    // Call break service to end active break
    const breakEntry = await endBreak(userId);

    res.json({ 
      success: true, 
      breakEntry 
    });
  } catch (error: any) {
    console.error('Break end error:', error);
    
    // Handle timeclock validation error with 400 Bad Request
    if (error.message === 'You must be clocked in to end a break') {
      return res.status(400).json({ 
        success: false,
        error: error.message 
      });
    }
    
    // Handle no active break with 400 Bad Request
    if (error.message === 'No active break to end') {
      return res.status(400).json({ 
        success: false,
        error: error.message 
      });
    }
    
    // Database or other errors
    res.status(500).json({ 
      success: false,
      error: 'Server error' 
    });
  }
});

// GET /api/time/breaks/today - Get today's break summary
router.get('/breaks/today', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;

    // Call break service to get daily summary
    const summary = await getBreakSummary(userId);

    res.json({ 
      success: true,
      ...summary
    });
  } catch (error: any) {
    console.error('Break summary error:', error);
    
    // Database or other errors
    res.status(500).json({ 
      success: false,
      error: 'Server error' 
    });
  }
});

export default router;
