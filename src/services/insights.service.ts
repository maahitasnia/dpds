import { prisma } from '../db/prisma';
import { clickupService } from './clickup.service';

interface DailyData {
  date: string;
  tasksCompleted: number;
  tasksAssigned: number;
  productivity: number;
  hoursWorked: string;
  teamAverage: number;
}

interface TaskTypes {
  high: number;
  medium: number;
  low: number;
}

interface Achievement {
  icon: string;
  title: string;
  desc: string;
  date: string;
}

interface PeriodData {
  tasks: number;
  completed: number;
  missed: number;
  hours: number;
  productivity: number;
  dailyData: DailyData[];
  taskTypes: TaskTypes;
  achievements: Achievement[];
  previousPeriod: {
    tasks: number;
    completed: number;
    hours: number;
    productivity: number;
  };
}

/**
 * Get date range for a period
 */
function getDateRange(days: number): { startDate: Date; endDate: Date } {
  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days + 1);
  startDate.setHours(0, 0, 0, 0);
  
  return { startDate, endDate };
}

/**
 * Calculate productivity score based on completion rate and timeliness
 * Formula: (completionRate * 70 + timelinessRate * 30) * 100
 */
function calculateProductivityScore(
  completedTasks: number,
  totalTasks: number,
  onTimeTasks: number
): number {
  if (totalTasks === 0) return 0;
  
  // Completion rate: percentage of tasks completed
  const completionRate = completedTasks / totalTasks;
  
  // Timeliness rate: percentage of completed tasks that were on time
  const timelinessRate = completedTasks > 0 ? onTimeTasks / completedTasks : 1;
  
  // Weighted formula: completion (70%) + timeliness (30%)
  const score = (completionRate * 70 + timelinessRate * 30);
  
  return Math.round(score);
}

/**
 * Get metrics for a specific period - CONSISTENT DATE LOGIC
 * Uses due_date for assigned tasks and submittedAt for completed tasks
 */
export async function getMetrics(userId: string, period: number): Promise<PeriodData> {
  console.time(`getMetrics-${period}days`);
  const { startDate, endDate } = getDateRange(period);
  const { startDate: prevStartDate, endDate: prevEndDate } = getDateRange(period * 2);
  
  // Get user's employeeId
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { employeeId: true }
  });
  
  if (!user?.employeeId) {
    throw new Error('Employee ID not found');
  }
  
  // OPTIMIZATION: Fetch all data in parallel
  const [submissions, timeEntries, prevSubmissions, prevTimeEntries, assignedTasks] = await Promise.all([
    // Current period submissions
    prisma.taskSubmission.findMany({
      where: {
        userId,
        submittedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        taskId: true,
        pointsAwarded: true,
        isLate: true,
        submittedAt: true
      }
    }),
    
    // Current period time entries
    prisma.timeEntry.findMany({
      where: {
        userId,
        startedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        minutes: true
      }
    }),
    
    // Previous period submissions
    prisma.taskSubmission.findMany({
      where: {
        userId,
        submittedAt: {
          gte: prevStartDate,
          lt: startDate
        }
      },
      select: {
        taskId: true,
        submittedAt: true,
        isLate: true
      }
    }),
    
    // Previous period time entries
    prisma.timeEntry.findMany({
      where: {
        userId,
        startedAt: {
          gte: prevStartDate,
          lt: startDate
        }
      },
      select: {
        minutes: true
      }
    }),
    
    // Get ALL assigned tasks from ClickUp
    clickupService.getRegularTasks(user.employeeId)
  ]);
  
  // Filter tasks assigned in current period (by due_date)
  // A task is "assigned" if it has a due date within the period
  const currentPeriodTasks = assignedTasks.tasks?.filter((task: any) => {
    if (!task.due_date) return false; // Skip tasks without due dates
    const dueDate = new Date(parseInt(task.due_date));
    return dueDate >= startDate && dueDate <= endDate;
  }) || [];
  
  // Filter tasks assigned in previous period (by due_date)
  const prevPeriodTasks = assignedTasks.tasks?.filter((task: any) => {
    if (!task.due_date) return false; // Skip tasks without due dates
    const dueDate = new Date(parseInt(task.due_date));
    return dueDate >= prevStartDate && dueDate < startDate;
  }) || [];
  
  // Calculate current period metrics
  const totalMinutes = timeEntries.reduce((sum, entry) => sum + entry.minutes, 0);
  const totalHours = Math.round(totalMinutes / 60);
  
  // Count ALL assigned tasks (not just submissions)
  const totalTasks = currentPeriodTasks.length;
  const completedTasks = submissions.length;
  const onTimeTasks = submissions.filter(s => !s.isLate).length;
  
  // Calculate missed tasks (tasks past due date that weren't completed)
  const now = Date.now();
  const missedTasks = currentPeriodTasks.filter((task: any) => {
    const dueDate = task.due_date ? parseInt(task.due_date) : null;
    const isCompleted = submissions.some(s => s.taskId === task.id);
    return dueDate && dueDate < now && !isCompleted;
  }).length;
  
  // Calculate productivity score with new formula
  const productivityScore = calculateProductivityScore(completedTasks, totalTasks, onTimeTasks);
  
  // Calculate previous period metrics
  const prevTotalMinutes = prevTimeEntries.reduce((sum, entry) => sum + entry.minutes, 0);
  const prevTotalHours = Math.round(prevTotalMinutes / 60);
  const prevTotalTasks = prevPeriodTasks.length;
  const prevCompletedTasks = prevSubmissions.length;
  const prevOnTimeTasks = prevSubmissions.filter(s => !s.isLate).length;
  const prevProductivityScore = calculateProductivityScore(prevCompletedTasks, prevTotalTasks, prevOnTimeTasks);
  
  // Get task types distribution
  const taskTypes = categorizeTasksByPriority(submissions);
  
  // Generate daily data (this is now optimized)
  const dailyData = await generateDailyData(userId, startDate, endDate, user.employeeId);
  
  console.log(`📊 Insights for ${user.employeeId}:`);
  console.log(`   Total assigned (by due date): ${totalTasks}`);
  console.log(`   Completed (by submission): ${completedTasks}`);
  console.log(`   Missed: ${missedTasks}`);
  console.log(`   On-time: ${onTimeTasks}`);
  console.log(`   Productivity: ${productivityScore}%`);
  
  console.timeEnd(`getMetrics-${period}days`);
  
  return {
    tasks: totalTasks,
    completed: completedTasks,
    missed: missedTasks,
    hours: totalHours,
    productivity: productivityScore,
    dailyData,
    taskTypes,
    achievements: [],
    previousPeriod: {
      tasks: prevTotalTasks,
      completed: prevCompletedTasks,
      hours: prevTotalHours,
      productivity: prevProductivityScore
    }
  };
}

/**
 * Generate daily data for charts - CONSISTENT DATE LOGIC
 * Uses due_date for assigned tasks and submittedAt for completed tasks
 */
async function generateDailyData(userId: string, startDate: Date, endDate: Date, employeeId: string): Promise<DailyData[]> {
  console.time('generateDailyData');
  
  // OPTIMIZATION: Fetch ALL data for the period in parallel
  const [userSubmissions, userTimeEntries, teamSubmissions, teamTimeEntries, assignedTasks] = await Promise.all([
    // User submissions for entire period
    prisma.taskSubmission.findMany({
      where: {
        userId,
        submittedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        submittedAt: true
      }
    }),
    
    // User time entries for entire period
    prisma.timeEntry.findMany({
      where: {
        userId,
        startedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        startedAt: true,
        minutes: true
      }
    }),
    
    // Team submissions for entire period
    prisma.taskSubmission.findMany({
      where: {
        submittedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        submittedAt: true
      }
    }),
    
    // Team time entries for entire period
    prisma.timeEntry.findMany({
      where: {
        startedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        startedAt: true,
        minutes: true
      }
    }),
    
    // Get assigned tasks from ClickUp
    clickupService.getRegularTasks(employeeId)
  ]);
  
  // Group data by date for fast lookup
  const userSubmissionsByDate = new Map<string, number>();
  const userMinutesByDate = new Map<string, number>();
  const teamSubmissionsByDate = new Map<string, number>();
  const teamMinutesByDate = new Map<string, number>();
  const assignedTasksByDate = new Map<string, number>();
  
  // Process user submissions
  userSubmissions.forEach(sub => {
    const dateKey = new Date(sub.submittedAt).toDateString();
    userSubmissionsByDate.set(dateKey, (userSubmissionsByDate.get(dateKey) || 0) + 1);
  });
  
  // Process user time entries
  userTimeEntries.forEach(entry => {
    const dateKey = new Date(entry.startedAt).toDateString();
    userMinutesByDate.set(dateKey, (userMinutesByDate.get(dateKey) || 0) + entry.minutes);
  });
  
  // Process team submissions
  teamSubmissions.forEach(sub => {
    const dateKey = new Date(sub.submittedAt).toDateString();
    teamSubmissionsByDate.set(dateKey, (teamSubmissionsByDate.get(dateKey) || 0) + 1);
  });
  
  // Process team time entries
  teamTimeEntries.forEach(entry => {
    const dateKey = new Date(entry.startedAt).toDateString();
    teamMinutesByDate.set(dateKey, (teamMinutesByDate.get(dateKey) || 0) + entry.minutes);
  });
  
  // Process assigned tasks (by due_date)
  // A task is "assigned" on the day it's due
  assignedTasks.tasks?.forEach((task: any) => {
    if (!task.due_date) return; // Skip tasks without due dates
    const dueDate = new Date(parseInt(task.due_date));
    if (dueDate >= startDate && dueDate <= endDate) {
      const dateKey = dueDate.toDateString();
      assignedTasksByDate.set(dateKey, (assignedTasksByDate.get(dateKey) || 0) + 1);
    }
  });
  
  // Generate daily data array
  const dailyData: DailyData[] = [];
  const currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    const dateKey = currentDate.toDateString();
    
    // Get user data for this day
    const tasksCompleted = userSubmissionsByDate.get(dateKey) || 0;
    const tasksAssignedToday = assignedTasksByDate.get(dateKey) || 0;
    
    const dayMinutes = userMinutesByDate.get(dateKey) || 0;
    const dayHours = dayMinutes / 60;
    
    // Calculate productivity using new formula
    // Only calculate if there are tasks assigned on this day
    const productivity = tasksAssignedToday > 0 
      ? calculateProductivityScore(tasksCompleted, tasksAssignedToday, tasksCompleted)
      : 0;
    
    // Get team data for this day (simplified for now)
    const teamTasks = teamSubmissionsByDate.get(dateKey) || 0;
    const teamMinutes = teamMinutesByDate.get(dateKey) || 0;
    const teamHours = teamMinutes / 60;
    const teamAverage = teamTasks > 0 && teamHours > 0 
      ? Math.min(100, Math.round((teamTasks / teamHours) * 10))
      : 75;
    
    dailyData.push({
      date: currentDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      tasksCompleted,
      tasksAssigned: tasksAssignedToday,
      productivity,
      hoursWorked: dayHours.toFixed(1),
      teamAverage
    });
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  console.timeEnd('generateDailyData');
  return dailyData;
}

/**
 * Categorize tasks by priority based on points
 */
function categorizeTasksByPriority(submissions: any[]): TaskTypes {
  const high = submissions.filter(s => s.pointsAwarded >= 15).length;
  const medium = submissions.filter(s => s.pointsAwarded >= 5 && s.pointsAwarded < 15).length;
  const low = submissions.filter(s => s.pointsAwarded < 5).length;
  
  return { high, medium, low };
}

/**
 * Get achievements for the period
/**
 * Get chart data for a specific period
 */
export async function getChartData(userId: string, period: number) {
  const { startDate, endDate } = getDateRange(period);
  
  // Get user's employeeId
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { employeeId: true }
  });
  
  if (!user?.employeeId) {
    throw new Error('Employee ID not found');
  }
  
  const dailyData = await generateDailyData(userId, startDate, endDate, user.employeeId);
  
  return {
    dailyData
  };
}
