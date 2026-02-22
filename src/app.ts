import express from 'express';
import path from 'path'; // Added this
const cors = require('cors');
// import './config/env'; // Remember to comment this out if you deleted the file!

import authRoutes from './routes/auth.routes';
import meRoutes from './routes/me.routes';
import timeRoutes from './routes/time.routes';
import breakRoutes from './routes/break.routes';
import tasksRoutes from './routes/tasks.routes';
import announcementsRoutes from './routes/announcements.routes';
import commentsRoutes from './routes/comments.routes';
import calendarRoutes from './routes/calendar.routes';
import insightsRoutes from './routes/insights.routes';
import leaderboardRoutes from './routes/leaderboard.routes';

export const app = express();

// Simple CORS
app.use(cors({ 
  origin: true, 
  credentials: true 
}));

app.use(express.json());

// --- START OF ADDED CODE FOR FRONTEND ---

// 1. Serve static files (CSS, JS, Images) from the public folder
app.use(express.static(path.join(__dirname, '../public')));

// 2. Main route to serve login.html when someone visits the domain root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/pages/login.html'));
});

// --- END OF ADDED CODE FOR FRONTEND ---

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/time', timeRoutes);
app.use('/api/time', breakRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/comments', commentsRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/leaderboard', leaderboardRoutes);

// Test routes
app.get('/api/test', (req, res) => {
  res.json({ message: "Backend is working! 🚀" });
});

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((err: any, req: any, res: any, next: any) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Something went wrong!' });
});