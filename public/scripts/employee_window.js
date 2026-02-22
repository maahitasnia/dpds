document.addEventListener('DOMContentLoaded', () => {
    // CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
    // OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
    const BASE_URL = 'http://localhost:4000';

    console.log('[ROCKET] Initializing Employee Window Dashboard...');
    console.log('[LOCATION] Timestamp:', new Date().toISOString());
    
    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    // Load and display real user profile
    async function loadRealUserProfile() {
        try {
            const token = localStorage.getItem('token');
            
            if (!token) {
                console.log('❌ No token found, user not logged in');
                return null;
            }

            console.log(`[SIGNAL] Fetching employee profile from ${BASE_URL}/api/me...`);
            const response = await fetch(`${BASE_URL}/api/me`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                console.log('[CHECK] Fetched employee profile:', data);
                console.log('[CHART] Profile stats:', data.stats);
                
                // Update dashboard with user data and stats
                updateDashboardWithRealUser(data.user, data.stats || {});
                
                // Store stats for later use
                window.employeeStats = data.stats || {};
                
                return data;
            } else {
                console.log('⚠️ Failed to fetch profile, status:', response.status);
                const errorText = await response.text();
                console.log('⚠️ Error response:', errorText);
                updateDashboardWithRealUser({
                    name: 'Employee',
                    employeeId: '--',
                    email: '--',
                    role: '--',
                    position: '--',
                    department: '--'
                });
                return null;
            }
        } catch (error) {
            console.error('❌ Error fetching profile:', error);
            updateDashboardWithRealUser({
                name: 'Employee',
                employeeId: '--',
                email: '--',
                role: '--',
                position: '--',
                department: '--'
            });
            return null;
        }
    }

    function updateDashboardWithRealUser(user, stats = {}) {
        console.log('[FORM] Updating dashboard with user data:', user);
        
        const employeeNameElements = document.querySelectorAll('#employeeName, #empName');
        employeeNameElements.forEach(element => {
            if (element) {
                element.textContent = user.name || '--';
            }
        });

        const empId = document.getElementById('empId');
        const empEmail = document.getElementById('empEmail');
        const empPosition = document.getElementById('empPosition');

        if (empId) empId.textContent = user.employeeId || '--';
        if (empEmail) empEmail.textContent = user.email || '--';
        
        if (empPosition) {
            empPosition.textContent = user.position || user.role || '--';
        }

        console.log('[CHECK] Dashboard updated with employee:', user.name || 'Unknown');
        console.log('[CHART] Employee stats:', stats);
    }

    async function loadDashboardStats() {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                console.log('❌ No token available for loading stats');
                return;
            }

            console.log('[CHART] Loading dashboard statistics...');
            
            await loadTasksStats(token);
            await loadPointsStats(token);
            await loadRecentActivities(token);
            await loadPerformanceMetrics(token);

            console.log('✅ All dashboard stats loaded');
        } catch (error) {
            console.error('❌ Error loading dashboard stats:', error);
        }
    }

    async function loadTasksStats(token) {
        try {
            console.log(`[CLIPBOARD] Fetching tasks from ${BASE_URL}/api/tasks/regular...`);
            const response = await fetch(`${BASE_URL}/api/tasks/regular`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const data = await response.json();
                const tasks = data.tasks || [];
                
                const completed = tasks.filter(task => {
                    const status = task.status?.status?.toLowerCase() || '';
                    return status === 'complete' || status === 'closed';
                }).length;
                
                const total = tasks.length;
                const now = Date.now();
                const threeDaysFromNow = now + (3 * 24 * 60 * 60 * 1000);
                
                const due = tasks.filter(task => {
                    const status = task.status?.status?.toLowerCase() || '';
                    if (status === 'complete' || status === 'closed') return false;
                    if (!task.due_date) return false;
                    const dueDate = parseInt(task.due_date);
                    return dueDate <= threeDaysFromNow;
                }).length;

                updateStatCard('tasksCompleted', `${completed}/${total}`);
                updateStatCard('dueTasks', `${due} task${due !== 1 ? 's' : ''}`);
                updateProgressBar('tasksProgress', total > 0 ? (completed / total) * 100 : 0);
                updateProgressBar('dueTasksProgress', total > 0 ? (due / total) * 100 : 0);
            } else {
                setEmptyTasksStats();
            }
        } catch (error) {
            console.error('❌ Error fetching tasks:', error);
            setEmptyTasksStats();
        }
    }

    function setEmptyTasksStats() {
        updateStatCard('tasksCompleted', '--/--');
        updateStatCard('dueTasks', '-- tasks');
        updateProgressBar('tasksProgress', 0);
        updateProgressBar('dueTasksProgress', 0);
    }

    async function loadPointsStats(token) {
        try {
            if (window.employeeStats && window.employeeStats.pointsEarned !== undefined) {
                const points = window.employeeStats.pointsEarned;
                updateStatCard('pointsEarned', `${points.toLocaleString()} pts`);
                updateProgressBar('pointsProgress', Math.min((points / 2000) * 100, 100));
                return;
            }
            
            const response = await fetch(`${BASE_URL}/api/leaderboard/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const leaderboardData = await response.json();
                const points = leaderboardData.points || 0;
                updateStatCard('pointsEarned', `${points.toLocaleString()} pts`);
                updateProgressBar('pointsProgress', Math.min((points / 2000) * 100, 100));
            } else {
                setEmptyPointsStats();
            }
        } catch (error) {
            console.error('❌ Error fetching points:', error);
            setEmptyPointsStats();
        }
    }

    function setEmptyPointsStats() {
        updateStatCard('pointsEarned', '-- pts');
        updateProgressBar('pointsProgress', 0);
    }

    async function loadRecentActivities(token) {
        try {
            let activities = [];
            
            try {
                const submissionsResponse = await fetch(`${BASE_URL}/api/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (submissionsResponse.ok) {
                    const profileData = await submissionsResponse.json();
                    if (profileData.stats && profileData.stats.totalTasks > 0) {
                        const tasksResponse = await fetch(`${BASE_URL}/api/tasks/regular`, {
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        
                        if (tasksResponse.ok) {
                            const tasksData = await tasksResponse.json();
                            const tasks = tasksData.tasks || [];
                            const completedTasks = tasks.filter(task => {
                                const status = task.status?.status?.toLowerCase() || '';
                                return status === 'complete' || status === 'closed';
                            });
                            
                            completedTasks.forEach(task => {
                                const completedDate = task.date_closed ? new Date(parseInt(task.date_closed)) : new Date(parseInt(task.date_updated));
                                activities.push({
                                    title: 'Task Completed',
                                    description: task.name || 'Task completed',
                                    timestamp: completedDate,
                                    type: 'task-completed',
                                    icon: 'task-complete'
                                });
                            });
                        }
                    }
                }
            } catch (e) { console.log('⚠️ Task submissions not available'); }
            
            try {
                const timeclockResponse = await fetch(`${BASE_URL}/api/timeclock/sessions`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (timeclockResponse.ok) {
                    const sessions = await timeclockResponse.json();
                    sessions.slice(0, 10).forEach(session => {
                        if (session.clockIn) {
                            activities.push({
                                title: 'Clocked In',
                                description: 'Started work session',
                                timestamp: new Date(session.clockIn),
                                type: 'clock-in',
                                icon: 'clock-in'
                            });
                        }
                        if (session.clockOut) {
                            activities.push({
                                title: 'Clocked Out',
                                description: `Worked ${calculateDuration(session.clockIn, session.clockOut)}`,
                                timestamp: new Date(session.clockOut),
                                type: 'clock-out',
                                icon: 'clock-out'
                            });
                        }
                    });
                }
            } catch (e) { console.log('⚠️ Timeclock API not available'); }
            
            activities = activities
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, 5);
            
            displayActivities(activities);
        } catch (error) {
            console.error('❌ Error loading activities:', error);
            displayActivities([]);
        }
    }

    function calculateDuration(clockIn, clockOut) {
        if (!clockIn || !clockOut) return '';
        const start = new Date(clockIn);
        const end = new Date(clockOut);
        const diffMs = end - start;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        return diffHours > 0 ? `${diffHours}h ${diffMinutes}m` : `${diffMinutes}m`;
    }

    async function loadPerformanceMetrics(token) {
        try {
            try {
                const insightsResponse = await fetch(`${BASE_URL}/api/insights/metrics?period=7`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (insightsResponse.ok) {
                    const insights = await insightsResponse.json();
                    const productivity = insights.productivity || null;
                    const attendance = insights.hours ? Math.min(100, Math.round((insights.hours / 40) * 100)) : null;
                    const efficiency = insights.completed && insights.tasks ? Math.round((insights.completed / insights.tasks) * 100) : null;
                    const quality = insights.completed && insights.missed !== undefined ? Math.max(0, Math.round(((insights.completed - insights.missed) / insights.completed) * 100)) : null;
                    
                    updatePerformanceMetric('productivity', productivity);
                    updatePerformanceMetric('attendance', attendance);
                    updatePerformanceMetric('efficiency', efficiency);
                    updatePerformanceMetric('quality', quality);
                    return;
                }
            } catch (e) { console.log('⚠️ Insights API not available'); }
            
            try {
                const leaderboardResponse = await fetch(`${BASE_URL}/api/leaderboard/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (leaderboardResponse.ok) {
                    const leaderboardData = await leaderboardResponse.json();
                    const productivity = leaderboardData.completionRate ? Math.round(leaderboardData.completionRate * 100) : null;
                    updatePerformanceMetric('productivity', productivity);
                    updatePerformanceMetric('attendance', null);
                    updatePerformanceMetric('efficiency', null);
                    updatePerformanceMetric('quality', null);
                    return;
                }
            } catch (e) { console.log('⚠️ Leaderboard API not available'); }
            
            setEmptyPerformanceMetrics();
        } catch (error) {
            console.error('❌ Error loading performance metrics:', error);
            setEmptyPerformanceMetrics();
        }
    }

    function updateStatCard(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function updateProgressBar(id, percentage) {
        const element = document.getElementById(id);
        if (element) element.style.width = `${Math.min(Math.max(percentage, 0), 100)}%`;
    }

    function updatePerformanceMetric(metric, value) {
        const fillElement = document.getElementById(`${metric}Fill`);
        const valueElement = document.getElementById(`${metric}Value`);
        if (value !== null && value !== undefined) {
            if (fillElement) fillElement.style.width = `${Math.min(Math.max(value, 0), 100)}%`;
            if (valueElement) valueElement.textContent = `${value}%`;
        } else {
            if (fillElement) fillElement.style.width = '0%';
            if (valueElement) valueElement.textContent = '--';
        }
    }

    function displayActivities(activities) {
        const activityList = document.getElementById('activityList');
        if (!activityList) return;
        if (activities.length === 0) {
            activityList.innerHTML = '<div class="activity-loading">No recent activities yet</div>';
            return;
        }
        activityList.innerHTML = activities.map(activity => {
            const iconPath = getActivityIconPath(activity.icon || activity.type);
            const iconColor = getActivityIconColor(activity.type);
            return `
                <div class="activity-item">
                    <div class="activity-icon" style="background-color: ${iconColor}">
                        <svg viewBox="0 0 24 24" fill="currentColor">${iconPath}</svg>
                    </div>
                    <div class="activity-content">
                        <div class="activity-title">${activity.title}</div>
                        <div class="activity-description">${activity.description}</div>
                        <div class="activity-time">${formatTime(activity.timestamp)}</div>
                    </div>
                </div>`;
        }).join('');
    }

    function getActivityIconPath(iconType) {
        const icons = {
            'clock-in': '<path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>',
            'clock-out': '<path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z"/>',
            'task-complete': '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>',
            'task-new': '<path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>'
        };
        return icons[iconType] || icons['task-new'];
    }

    function getActivityIconColor(activityType) {
        const colors = { 'clock-in': '#10b981', 'clock-out': '#f59e0b', 'task-completed': '#10b981' };
        return colors[activityType] || '#2563eb';
    }

    function setEmptyPerformanceMetrics() {
        ['productivity', 'attendance', 'efficiency', 'quality'].forEach(m => updatePerformanceMetric(m, null));
    }

    function formatTime(timestamp) {
        const diffMs = new Date() - new Date(timestamp);
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        return `${Math.max(diffMinutes, 1)} minute${diffMinutes > 1 ? 's' : ''} ago`;
    }

    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (href === '#' || link.dataset.page === 'dashboard') e.preventDefault();
        });
    });

    function handleHeaderScroll() {
        const header = document.querySelector('.main-header');
        if (window.scrollY > 10) header.classList.add('scrolled');
        else header.classList.remove('scrolled');
    }
    window.addEventListener('scroll', handleHeaderScroll);

    async function initializeDashboard() {
        const profileData = await loadRealUserProfile();
        await loadDashboardStats();
    }

    initializeDashboard();
    
    let refreshInterval = setInterval(() => {
        loadDashboardStats();
    }, 5 * 60 * 1000);

    window.addEventListener('beforeunload', () => {
        if (refreshInterval) clearInterval(refreshInterval);
    });
    
    window.addEventListener('taskSubmitted', () => loadDashboardStats());
    window.addEventListener('clockAction', () => loadDashboardStats());
});