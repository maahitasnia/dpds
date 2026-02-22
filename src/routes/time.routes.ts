// @ts-nocheck
import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requireOfficeIP } from '../middleware/ipRestriction';
import { prisma } from '../db/prisma';
// ... rest of your existing code

const router = Router();

// Clock in - start working
router.post('/clock-in', requireAuth, requireOfficeIP, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    
    // Check if already clocked in - CORRECT SYNTAX
    const activeEntry = await prisma.timeEntry.findFirst({
      where: { 
        userId, 
        endedAt: null  // Simple null check works
      }
    });

    if (activeEntry) {
      return res.status(400).json({ error: 'Already clocked in' });
    }

    // Create new time entry
    const timeEntry = await prisma.timeEntry.create({
      data: {
        userId,
        startedAt: new Date(),
        endedAt: null, // Not clocked out yet
        minutes: 0,
        taskId: null,
        source: 'local'
      }
    });

    res.json({ 
      success: true, 
      message: 'Clocked in successfully',
      entry: timeEntry 
    });
  } catch (error) {
    console.error('Clock in error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Clock out - stop working
router.post('/clock-out', requireAuth, requireOfficeIP, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    
    // Find active time entry - CORRECT SYNTAX
    const activeEntry = await prisma.timeEntry.findFirst({
      where: { 
        userId, 
        endedAt: null  // Simple null check works
      }
    });

    if (!activeEntry) {
      return res.status(400).json({ error: 'Not clocked in' });
    }

    // Calculate minutes worked
    const endTime = new Date();
    const startTime = activeEntry.startedAt;
    const minutesWorked = Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60));

    // Update the time entry
    const updatedEntry = await prisma.timeEntry.update({
      where: { id: activeEntry.id },
      data: {
        endedAt: endTime,
        minutes: minutesWorked
      }
    });

    res.json({ 
      success: true, 
      message: 'Clocked out successfully',
      minutes: minutesWorked,
      entry: updatedEntry 
    });
  } catch (error) {
    console.error('Clock out error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get today's time entries
router.get('/today', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const entries = await prisma.timeEntry.findMany({
      where: {
        userId,
        startedAt: {
          gte: today,
          lt: tomorrow
        }
      },
      orderBy: { startedAt: 'desc' }
    });

    // Calculate total minutes for today
    const totalMinutes = entries.reduce((total, entry) => {
      return total + (entry.minutes || 0);
    }, 0);

    res.json({
      success: true,
      entries,
      totalMinutes,
      totalHours: (totalMinutes / 60).toFixed(2)
    });
  } catch (error) {
    console.error('Today entries error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all time entries (history)
router.get('/entries', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    
    const entries = await prisma.timeEntry.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 50
    });

    res.json({ success: true, entries });
  } catch (error) {
    console.error('Entries history error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;