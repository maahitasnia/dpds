import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { getMetrics, getChartData } from '../services/insights.service';

const router = Router();

// GET /api/insights/metrics?period=7
router.get('/metrics', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const period = parseInt(req.query.period as string) || 7;
    
    // Validate period
    if (![7, 30, 90].includes(period)) {
      return res.status(400).json({
        success: false,
        error: 'Period must be 7, 30, or 90 days'
      });
    }
    
    const metrics = await getMetrics(userId, period);
    
    res.json({
      success: true,
      ...metrics
    });
  } catch (error: any) {
    console.error('Error fetching insights metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch insights metrics'
    });
  }
});

// GET /api/insights/charts?period=7
router.get('/charts', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.uid;
    const period = parseInt(req.query.period as string) || 7;
    
    // Validate period
    if (![7, 30, 90].includes(period)) {
      return res.status(400).json({
        success: false,
        error: 'Period must be 7, 30, or 90 days'
      });
    }
    
    const chartData = await getChartData(userId, period);
    
    res.json({
      success: true,
      ...chartData
    });
  } catch (error: any) {
    console.error('Error fetching chart data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch chart data'
    });
  }
});

export default router;
