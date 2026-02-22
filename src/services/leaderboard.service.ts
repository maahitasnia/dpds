import { prisma } from '../db/prisma';

interface LeaderboardEntry {
  id: string;
  name: string;
  employeeId: string;
  department: string | null;
  points: number;
  rank: number;
  isCurrentUser: boolean;
}

/**
 * Get current month date range
 */
function getCurrentMonthRange(): { startDate: Date; endDate: Date } {
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  
  return { startDate, endDate };
}

/**
 * Get monthly leaderboard (REGULAR employees only)
 * Points calculated from TaskSubmission.pointsAwarded for current month
 */
export async function getMonthlyLeaderboard(currentUserId: string): Promise<LeaderboardEntry[]> {
  console.time('getMonthlyLeaderboard');
  
  const { startDate, endDate } = getCurrentMonthRange();
  
  // OPTIMIZED: Single query with aggregation
  // Get all regular employees with their monthly points
  const usersWithPoints = await prisma.user.findMany({
    where: {
      role: 'REGULAR' // ONLY regular employees
    },
    select: {
      id: true,
      name: true,
      employeeId: true,
      department: true,
      submissions: {
        where: {
          submittedAt: {
            gte: startDate,
            lte: endDate
          }
        },
        select: {
          pointsAwarded: true
        }
      }
    }
  });
  
  // Calculate monthly points for each user
  const leaderboard = usersWithPoints.map(user => {
    const monthlyPoints = user.submissions.reduce((sum, sub) => sum + sub.pointsAwarded, 0);
    
    return {
      id: user.id,
      name: user.name,
      employeeId: user.employeeId,
      department: user.department,
      points: monthlyPoints,
      rank: 0, // Will be assigned after sorting
      isCurrentUser: user.id === currentUserId
    };
  });
  
  // Sort by points descending
  leaderboard.sort((a, b) => b.points - a.points);
  
  // Assign ranks
  leaderboard.forEach((entry, index) => {
    entry.rank = index + 1;
  });
  
  console.timeEnd('getMonthlyLeaderboard');
  console.log(`📊 Monthly leaderboard: ${leaderboard.length} regular employees`);
  
  return leaderboard;
}

/**
 * Get all-time leaderboard (REGULAR employees only)
 * Points from User.points field
 */
export async function getAllTimeLeaderboard(currentUserId: string): Promise<LeaderboardEntry[]> {
  console.time('getAllTimeLeaderboard');
  
  // OPTIMIZED: Single query, no joins needed
  const users = await prisma.user.findMany({
    where: {
      role: 'REGULAR' // ONLY regular employees
    },
    select: {
      id: true,
      name: true,
      employeeId: true,
      department: true,
      points: true
    },
    orderBy: {
      points: 'desc'
    }
  });
  
  // Map to leaderboard format with ranks
  const leaderboard: LeaderboardEntry[] = users.map((user, index) => ({
    id: user.id,
    name: user.name,
    employeeId: user.employeeId,
    department: user.department,
    points: user.points,
    rank: index + 1,
    isCurrentUser: user.id === currentUserId
  }));
  
  console.timeEnd('getAllTimeLeaderboard');
  console.log(`📊 All-time leaderboard: ${leaderboard.length} regular employees`);
  
  return leaderboard;
}

/**
 * Get user's rank and stats for header
 */
export async function getUserRankStats(userId: string, period: 'monthly' | 'alltime') {
  if (period === 'monthly') {
    const leaderboard = await getMonthlyLeaderboard(userId);
    const userEntry = leaderboard.find(entry => entry.id === userId);
    
    return {
      rank: userEntry?.rank || 0,
      points: userEntry?.points || 0,
      totalPlayers: leaderboard.length
    };
  } else {
    const leaderboard = await getAllTimeLeaderboard(userId);
    const userEntry = leaderboard.find(entry => entry.id === userId);
    
    return {
      rank: userEntry?.rank || 0,
      points: userEntry?.points || 0,
      totalPlayers: leaderboard.length
    };
  }
}
