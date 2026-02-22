import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { getMonthlyLeaderboard, getAllTimeLeaderboard, getUserRankStats } from '../services/leaderboard.service';

const router = Router();

/**
 * GET /api/leaderboard?period=monthly&userId=xxx
 * Get leaderboard rankings for REGULAR employees only
 * 
 * Query params:
 * - period: 'monthly' | 'alltime' (default: 'monthly')
 * 
 * Returns:
 * - leaderboard: Array of ranked employees
 * - userStats: Current user's rank and points
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const period = (req.query.period as string) || 'monthly';
    
    // Validate period
    if (!['monthly', 'alltime'].includes(period)) {
      return res.status(400).json({
        success: false,
        error: 'Period must be "monthly" or "alltime"'
      });
    }
    
    // Get leaderboard based on period
    const leaderboard = period === 'monthly' 
      ? await getMonthlyLeaderboard(userId)
      : await getAllTimeLeaderboard(userId);
    
    // Get user's rank stats for header
    const userStats = await getUserRankStats(userId, period as 'monthly' | 'alltime');
    
    res.json({
      success: true,
      period,
      leaderboard,
      userStats
    });
  } catch (error: any) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch leaderboard'
    });
  }
});

/**
 * GET /api/leaderboard/stats?period=monthly
 * Get only the current user's rank stats (for header display)
 */
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const period = (req.query.period as string) || 'monthly';
    
    // Validate period
    if (!['monthly', 'alltime'].includes(period)) {
      return res.status(400).json({
        success: false,
        error: 'Period must be "monthly" or "alltime"'
      });
    }
    
    const userStats = await getUserRankStats(userId, period as 'monthly' | 'alltime');
    
    res.json({
      success: true,
      period,
      ...userStats
    });
  } catch (error: any) {
    console.error('Error fetching user rank stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user rank stats'
    });
  }
});

export default router;
