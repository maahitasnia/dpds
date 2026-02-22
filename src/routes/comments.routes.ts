import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { clickupService } from '../services/clickup.service';

const router = Router();

// Get comments for a task
router.get('/:taskId', requireAuth, async (req, res) => {
  try {
    const comments = await clickupService.getTaskComments(req.params.taskId);
    res.json(comments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// Add comment to a task
router.post('/:taskId', requireAuth, async (req, res) => {
  try {
    const { text } = req.body;
    const comment = await clickupService.addTaskComment(req.params.taskId, text);
    res.json(comment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

export default router;