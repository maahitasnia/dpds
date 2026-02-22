import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { clickupService } from '../services/clickup.service';

const router = Router();

// Clear cache endpoint (for debugging)
router.post('/clear-cache', requireAuth, async (req, res) => {
  try {
    console.log('🗑️ Clearing announcements cache...');
    clickupService.clearCache();
    res.json({ message: 'Cache cleared successfully' });
  } catch (error) {
    console.error('❌ Error clearing cache:', error);
    res.status(500).json({ error: 'Failed to clear cache' });
  }
});

// Regular employees see announcements here
router.get('/regular', requireAuth, async (req, res) => {
  try {
    console.log('📢 Fetching regular announcements from ClickUp...');
    const announcements = await clickupService.getRegularAnnouncements();
    console.log(`✅ Got ${announcements.tasks?.length || 0} announcements from ClickUp`);
    res.json(announcements);
  } catch (error) {
    console.error('❌ ClickUp error:', error);
    res.status(500).json({ error: 'Failed to fetch announcements from ClickUp' });
  }
});

// Project employees see notices here  
router.get('/project', requireAuth, async (req, res) => {
  try {
    console.time('⏱️ Project notices fetch');
    console.log('📢 Fetching project notices from ClickUp...');
    const notices = await clickupService.getProjectNotices();
    console.log(`✅ Got ${notices.tasks?.length || 0} notices from ClickUp`);
    console.timeEnd('⏱️ Project notices fetch');
    res.json(notices);
  } catch (error) {
    console.error('❌ ClickUp error:', error);
    console.timeEnd('⏱️ Project notices fetch');
    res.status(500).json({ error: 'Failed to fetch notices from ClickUp' });
  }
});

export default router;