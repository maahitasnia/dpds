import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../db/prisma';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        position: true,
        department: true,
        joinDate: true,
        avatar: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Fetch task submissions for statistics
    const submissions = await prisma.taskSubmission.findMany({
      where: { userId },
      select: {
        pointsAwarded: true,
        isLate: true,
        submittedAt: true
      }
    });

    // Calculate statistics
    const totalPoints = submissions.reduce((sum, sub) => sum + (sub.pointsAwarded || 0), 0);
    const totalTasks = submissions.length;
    const onTimeTasks = submissions.filter(s => !s.isLate).length;
    const lateTasks = submissions.filter(s => s.isLate).length;
    const onTimeRate = totalTasks > 0 ? Math.round((onTimeTasks / totalTasks) * 100) : 0;

    // Calculate time with company
    let timeWithCompany = 'Not set';
    if (user.joinDate) {
      const joinDate = new Date(user.joinDate);
      const now = new Date();
      const diffTime = Math.abs(now.getTime() - joinDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays < 30) {
        timeWithCompany = `${diffDays} days`;
      } else if (diffDays < 365) {
        const months = Math.floor(diffDays / 30);
        timeWithCompany = `${months} month${months > 1 ? 's' : ''}`;
      } else {
        const years = Math.floor(diffDays / 365);
        const remainingMonths = Math.floor((diffDays % 365) / 30);
        timeWithCompany = `${years} year${years > 1 ? 's' : ''}${remainingMonths > 0 ? ` ${remainingMonths} month${remainingMonths > 1 ? 's' : ''}` : ''}`;
      }
    }

    // Format joinDate for frontend
    const formattedUser = {
      ...user,
      position: user.position || 'Not set',
      department: user.department || 'Not set',
      joinDate: user.joinDate ? user.joinDate.toLocaleDateString() : 'Not set'
    };

    // Build stats object
    const stats = {
      totalPoints,
      pointsEarned: totalPoints,
      totalTasks,
      onTimeTasks,
      lateTasks,
      onTimeRate,
      currentRank: 'Not ranked yet',
      badgesEarned: 0,
      timeWithCompany
    };

    res.json({ success: true, user: formattedUser, stats });
  } catch (error) {
    console.error('❌ Profile fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get recent activities for dashboard
router.get('/recent-activities', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const limit = parseInt(req.query.limit as string) || 5;
    
    // Get recent task submissions (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const submissions = await prisma.taskSubmission.findMany({
      where: {
        userId,
        submittedAt: {
          gte: sevenDaysAgo
        }
      },
      orderBy: { submittedAt: 'desc' },
      take: limit * 2, // Get more to mix with time entries
      select: {
        taskId: true,
        fileName: true,
        pointsAwarded: true,
        isLate: true,
        submittedAt: true
      }
    });

    // Get recent time entries (last 7 days)
    const timeEntries = await prisma.timeEntry.findMany({
      where: {
        userId,
        startedAt: {
          gte: sevenDaysAgo
        }
      },
      orderBy: { startedAt: 'desc' },
      take: limit * 2, // Get more to mix with submissions
      select: {
        startedAt: true,
        endedAt: true,
        minutes: true
      }
    });

    // Combine and format activities
    const activities: any[] = [];

    // Add task submissions
    submissions.forEach(submission => {
      activities.push({
        type: 'task-submitted',
        title: 'Task Submitted',
        description: `Submitted "${submission.fileName}" (${submission.pointsAwarded} points)`,
        timestamp: submission.submittedAt,
        iconColor: submission.isLate ? 'var(--warning-orange)' : 'var(--success-green)'
      });
    });

    // Add time entries
    timeEntries.forEach(entry => {
      // Clock-in activity
      activities.push({
        type: 'clock-in',
        title: 'Clocked In',
        description: 'Started work session',
        timestamp: entry.startedAt,
        iconColor: 'var(--primary-blue)'
      });

      // Clock-out activity (if ended)
      if (entry.endedAt && entry.minutes > 0) {
        const hours = Math.floor(entry.minutes / 60);
        const mins = entry.minutes % 60;
        const duration = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
        
        activities.push({
          type: 'clock-out',
          title: 'Clocked Out',
          description: `Worked ${duration}`,
          timestamp: entry.endedAt,
          iconColor: 'var(--warning-orange)'
        });
      }
    });

    // Sort by timestamp (most recent first) and limit
    const sortedActivities = activities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);

    res.json({ 
      success: true, 
      activities: sortedActivities 
    });

  } catch (error) {
    console.error('❌ Recent activities fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get today's task submissions count
router.get('/submissions-today', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    
    // Get today's date range (00:00:00 to 23:59:59)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // Count submissions for today
    const submissionsCount = await prisma.taskSubmission.count({
      where: {
        userId,
        submittedAt: {
          gte: today,
          lt: tomorrow
        }
      }
    });

    res.json({ 
      success: true, 
      count: submissionsCount,
      date: today.toDateString()
    });

  } catch (error) {
    console.error('❌ Submissions today fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;