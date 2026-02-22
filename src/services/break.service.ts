import { prisma } from '../db/prisma';

export type BreakType = 'lunch' | 'short';

// Type assertion for Prisma client with breakEntry
const db = prisma as typeof prisma & {
  breakEntry: {
    findFirst: (args: any) => Promise<any>;
    findMany: (args: any) => Promise<any[]>;
    create: (args: any) => Promise<any>;
    update: (args: any) => Promise<any>;
  };
};

// Type definition matching Prisma schema
export interface BreakEntry {
  id: string;
  userId: string;
  date: Date;
  type: string;
  startedAt: Date;
  endedAt: Date | null;
  duration: number | null;
}

export interface BreakSummary {
  lunchTaken: boolean;
  shortBreakCount: number;
  activeBreak: BreakEntry | null;
  breaks: BreakEntry[];
}

/**
 * Validates that the break type is either 'lunch' or 'short'
 */
export function validateBreakType(type: string): type is BreakType {
  return type === 'lunch' || type === 'short';
}

/**
 * Checks if the user has an active timeclock session (clocked in)
 * Returns the active time entry if found, null if not clocked in
 */
export async function hasActiveTimeclockSession(userId: string): Promise<any | null> {
  try {
    const activeTimeEntry = await prisma.timeEntry.findFirst({
      where: {
        userId,
        endedAt: null, // Active session has no end time
      },
    });
    
    return activeTimeEntry;
  } catch (error) {
    console.error('Error checking timeclock session:', error);
    return null;
  }
}

/**
 * Checks if the user has an active break (break with no endedAt)
 * Scoped to the current active timeclock session to prevent orphaned breaks from blocking new breaks
 */
export async function hasActiveBreak(userId: string): Promise<BreakEntry | null> {
  // Get the current active timeclock session
  const activeTimeclockSession = await hasActiveTimeclockSession(userId);
  if (!activeTimeclockSession) {
    return null; // No active session means no active break
  }
  
  // Find active break that started after the current timeclock session began
  const activeBreak = await db.breakEntry.findFirst({
    where: {
      userId,
      endedAt: null,
      startedAt: {
        gte: activeTimeclockSession.startedAt, // Only breaks from current session
      },
    },
  });
  
  return activeBreak;
}

/**
 * Checks if the user has already taken a lunch break today (completed lunch only)
 * Active lunch breaks are handled separately by hasActiveBreak()
 */
export async function hasLunchToday(userId: string, date: Date): Promise<boolean> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  const completedLunchBreak = await db.breakEntry.findFirst({
    where: {
      userId,
      type: 'lunch',
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      endedAt: {
        not: null, // Only count COMPLETED lunch breaks
      },
    },
  });
  
  return completedLunchBreak !== null;
}

/**
 * Validates that a break can be started
 * Returns error message if validation fails, null if valid
 */
export async function validateBreakStart(
  userId: string,
  type: BreakType,
  date: Date
): Promise<string | null> {
  // FIRST: Check if user is clocked in (has active timeclock session)
  const activeTimeclockSession = await hasActiveTimeclockSession(userId);
  if (!activeTimeclockSession) {
    return 'You must be clocked in to start a break';
  }
  
  // Check for ANY active break (lunch or short) - mutual exclusivity when active
  const activeBreak = await hasActiveBreak(userId);
  if (activeBreak) {
    return 'Another break is active';
  }
  
  // Check lunch limit ONLY if starting a lunch break
  // Only completed lunch breaks count toward the daily limit
  if (type === 'lunch') {
    const lunchAlreadyTaken = await hasLunchToday(userId, date);
    if (lunchAlreadyTaken) {
      return 'Lunch break already taken today';
    }
  }
  
  // Short breaks have no daily limit - can take multiple if no active break
  
  return null;
}

/**
 * Starts a new break for the user
 * Validates before creating the break entry
 */
export async function startBreak(
  userId: string,
  type: BreakType
): Promise<BreakEntry> {
  const now = new Date();
  
  // Validate break type
  if (!validateBreakType(type)) {
    throw new Error('Break type must be "lunch" or "short"');
  }
  
  // Validate break can be started
  const validationError = await validateBreakStart(userId, type, now);
  if (validationError) {
    throw new Error(validationError);
  }
  
  // Create the break entry
  const breakEntry = await db.breakEntry.create({
    data: {
      userId,
      type,
      date: now,
      startedAt: now,
    },
  });
  
  return breakEntry;
}

/**
 * Ends the active break for the user
 * Calculates duration and updates the break entry
 */
export async function endBreak(userId: string): Promise<BreakEntry> {
  // FIRST: Check if user is clocked in (has active timeclock session)
  const activeTimeclockSession = await hasActiveTimeclockSession(userId);
  if (!activeTimeclockSession) {
    throw new Error('You must be clocked in to end a break');
  }
  
  // Find the active break
  const activeBreak = await hasActiveBreak(userId);
  
  if (!activeBreak) {
    throw new Error('No active break to end');
  }
  
  const now = new Date();
  
  // Calculate duration in minutes
  const durationMs = now.getTime() - activeBreak.startedAt.getTime();
  const durationMinutes = Math.floor(durationMs / (1000 * 60));
  
  // Update the break entry
  const updatedBreak = await db.breakEntry.update({
    where: {
      id: activeBreak.id,
    },
    data: {
      endedAt: now,
      duration: durationMinutes,
    },
  });
  
  return updatedBreak;
}

/**
 * Gets the break summary for the user for the current day
 * Includes lunch status, short break count, active break, and all breaks
 */
export async function getBreakSummary(userId: string, date?: Date): Promise<BreakSummary> {
  const targetDate = date || new Date();
  
  // Set date boundaries for the current day
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);
  
  // Get all breaks for the day, ordered chronologically
  const breaks = await db.breakEntry.findMany({
    where: {
      userId,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
    orderBy: {
      startedAt: 'asc',
    },
  });
  
  // Calculate lunch status - only count COMPLETED lunch breaks
  const lunchTaken = breaks.some((b: BreakEntry) => b.type === 'lunch' && b.endedAt !== null);
  
  // Calculate short break count (only completed breaks)
  const shortBreakCount = breaks.filter((b: BreakEntry) => b.type === 'short' && b.endedAt !== null).length;
  
  // Find active break using scoped logic (only from current timeclock session)
  const activeBreak = await hasActiveBreak(userId);
  
  return {
    lunchTaken,
    shortBreakCount,
    activeBreak,
    breaks,
  };
}
