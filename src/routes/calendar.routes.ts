import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { clickupService } from '../services/clickup.service';
import { prisma } from '../db/prisma';

const router = Router();

// ========== CALENDAR ENDPOINT ==========
router.get('/', requireAuth, async (req, res) => {
  console.log('\n📅 ========== CALENDAR ENDPOINT CALLED ==========');
  console.log('Request received at:', new Date().toISOString());
  console.log('Query params:', req.query);
  console.log('User from auth:', (req as any).user);
  
  try {
    const userId = (req as any).user.uid;
    const { month, year } = req.query;
    
    console.log(`\n📅 [CALENDAR] User ${userId} fetching calendar data`);
    console.log(`Month: ${month}, Year: ${year}`);
    
    // Get user info
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true, name: true }
    });
    
    if (!user?.employeeId) {
      console.error('❌ No employeeId found for user');
      return res.status(404).json({ error: 'Employee ID not found' });
    }
    
    console.log(`🔍 Fetching tasks for employee: "${user.employeeId}"`);
    
    // Fetch tasks from ClickUp
    const clickUpTasks = await clickupService.getRegularTasks(user.employeeId);
    const tasks = clickUpTasks.tasks || [];
    
    console.log(`📊 Got ${tasks.length} tasks from ClickUp`);
    
    // DEBUG: Log sample tasks to investigate date parsing
    console.log('\n🔍 Sample tasks with due dates:');
    tasks.slice(0, 5).forEach((task: any, i: number) => {
      if (task.due_date) {
        const timestamp = parseInt(task.due_date);
        const parsedDate = new Date(timestamp);
        const dateOnly = parsedDate.toISOString().split('T')[0];
        
        console.log(`Task ${i + 1}: "${task.name}"`);
        console.log(`  Raw due_date: ${task.due_date}`);
        console.log(`  Parsed timestamp: ${timestamp}`);
        console.log(`  Full ISO: ${parsedDate.toISOString()}`);
        console.log(`  Date only: ${dateOnly}`);
        console.log(`  UTC Date: ${parsedDate.toUTCString()}`);
        console.log('');
      }
    });
    
    // Get all submissions for this employee
    const submissions = await prisma.taskSubmission.findMany({
      where: {
        employeeId: user.employeeId
      },
      select: {
        taskId: true,
        submittedAt: true,
        pointsAwarded: true,
        isLate: true
      }
    });
    
    console.log(`💾 Got ${submissions.length} submissions from database`);
    
    // Create submission map for quick lookup
    const submissionMap = new Map(
      submissions.map(sub => [sub.taskId, sub])
    );
    
    // Transform tasks with correct status logic
    const calendarTasks = tasks.map((task: any) => {
      const submission = submissionMap.get(task.id);
      
      // Use same date extraction logic as Task Window (tasks.js)
      // Extract local date components to match Task Window behavior
      let dueDate = null;
      if (task.due_date) {
        const timestamp = parseInt(task.due_date);
        const date = new Date(timestamp);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        dueDate = `${year}-${month}-${day}`;
      }
      
      // Get ClickUp status - only use ClickUp as source of truth
      const clickUpStatus = task.status?.status?.toLowerCase();
      const isCompletedInClickUp = clickUpStatus === 'complete' || clickUpStatus === 'closed';
      
      // Task status reflects only ClickUp completion status
      const isTaskCompleted = isCompletedInClickUp;
      
      return {
        id: task.id,
        title: task.name,
        dueDate: dueDate,
        priority: getPriorityFromClickUp(task.priority?.id),
        status: isTaskCompleted ? 'completed' : 'pending',
        submittedAt: submission?.submittedAt || null,
        pointsAwarded: submission?.pointsAwarded || 0,
        isLate: submission?.isLate || false
      };
    }).filter((task: any) => task.dueDate); // Only include tasks with due dates
    
    // Calculate stats
    const currentMonth = month ? parseInt(month as string) : new Date().getMonth() + 1;
    const currentYear = year ? parseInt(year as string) : new Date().getFullYear();
    
    const monthTasks = calendarTasks.filter((task: any) => {
      const taskDate = new Date(task.dueDate);
      return taskDate.getMonth() + 1 === currentMonth && 
             taskDate.getFullYear() === currentYear;
    });
    
    const dueSoonTasks = monthTasks.filter((task: any) => {
      const taskDate = new Date(task.dueDate);
      const today = new Date();
      const diffTime = taskDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 7 && diffDays >= 0 && task.status !== 'completed';
    });
    
    const completedTasks = monthTasks.filter((task: any) => task.status === 'completed');
    
    const response = {
      month: `${currentYear}-${currentMonth.toString().padStart(2, '0')}`,
      tasks: calendarTasks,
      stats: {
        totalTasks: monthTasks.length,
        dueSoon: dueSoonTasks.length,
        completed: completedTasks.length
      }
    };
    
    console.log(`✅ Sending ${calendarTasks.length} tasks with stats:`, response.stats);
    res.json(response);
    
  } catch (error: any) {
    console.error('❌ Error in /calendar:', error.message);
    console.error('Stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to fetch calendar data',
      details: error.message 
    });
  }
});

// Helper function
function getPriorityFromClickUp(priorityId: string | undefined): string {
  const priorityMap: Record<string, string> = {
    '1': 'urgent',
    '2': 'high',
    '3': 'normal',
    '4': 'low'
  };
  return priorityMap[priorityId || '3'] || 'normal';
}

export default router;
