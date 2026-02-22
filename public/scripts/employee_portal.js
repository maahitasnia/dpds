document.addEventListener('DOMContentLoaded', () => {
    // MASTER URL SWITCH - Change this only when hosting
    const BASE_URL = 'http://localhost:4000';

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    // Scroll-Triggered Dashboard Carousel (for dashboard cards section only)
    let currentDashboardSlide = 0;
    const totalDashboardSlides = 3;
    let isDashboardTransitioning = false;
    
    function handleDashboardCarousel() {
        if (isDashboardTransitioning) return;
        
        const carouselContainer = document.querySelector('.dashboard-carousel-container');
        if (!carouselContainer) return;
        
        const containerRect = carouselContainer.getBoundingClientRect();
        const containerHeight = carouselContainer.offsetHeight;
        const scrollProgress = -containerRect.top / (containerHeight - window.innerHeight);
        
        // Determine which slide should be active based on scroll progress
        let targetSlide = Math.floor(scrollProgress * totalDashboardSlides);
        targetSlide = Math.max(0, Math.min(totalDashboardSlides - 1, targetSlide));
        
        if (targetSlide !== currentDashboardSlide) {
            transitionDashboardSlide(targetSlide);
        }
    }
    
    function transitionDashboardSlide(targetSlide) {
        if (isDashboardTransitioning) return;
        
        isDashboardTransitioning = true;
        const slides = document.querySelectorAll('.dashboard-slide');
        const currentSlideEl = slides[currentDashboardSlide];
        const targetSlideEl = slides[targetSlide];
        
        if (!currentSlideEl || !targetSlideEl) {
            isDashboardTransitioning = false;
            return;
        }
        
        // Determine direction
        const direction = targetSlide > currentDashboardSlide ? 'up' : 'down';
        
        // Slide out current
        currentSlideEl.classList.remove('active');
        if (direction === 'up') {
            currentSlideEl.classList.add('slide-out-up');
        }
        
        // Slide in target
        setTimeout(() => {
            if (direction === 'up') {
                targetSlideEl.classList.remove('slide-in-down');
            }
            targetSlideEl.classList.add('active');
            
            // Clean up classes
            setTimeout(() => {
                currentSlideEl.classList.remove('slide-out-up', 'slide-in-down');
                isDashboardTransitioning = false;
            }, 400);
        }, 50);
        
        currentDashboardSlide = targetSlide;
    }
    
    // Add scroll listener for dashboard carousel
    window.addEventListener('scroll', handleDashboardCarousel);
    
    // Initial dashboard carousel check
    handleDashboardCarousel();

    // Scroll Reveal Animation
    function revealOnScroll() {
        const reveals = document.querySelectorAll('.scroll-reveal');
        const rightReveals = document.querySelectorAll('.scroll-reveal-right');
        
        reveals.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            const elementVisible = 150;
            
            if (elementTop < window.innerHeight - elementVisible) {
                element.classList.add('revealed');
            }
        });

        rightReveals.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            const elementVisible = 100; 
            
            if (elementTop < window.innerHeight - elementVisible) {
                element.classList.add('revealed');
            }
        });
    }

    revealOnScroll();
    window.addEventListener('scroll', revealOnScroll);

    // Load and display real user profile
    async function loadRealUserProfile() {
        try {
            const token = localStorage.getItem('token');
            
            if (token) {
                // UPDATED: Added BASE_URL
                const response = await fetch(`${BASE_URL}/api/me`, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    updateDashboardWithRealUser(data.user);
                    loadBoxData(token);
                }
            }
        } catch (error) {
            console.log('Using demo data as fallback');
            const employeeName = document.getElementById('employeeName');
            const employeeNameWelcome = document.getElementById('employeeNameWelcome');
            if (employeeName) employeeName.textContent = 'Employee';
            if (employeeNameWelcome) employeeNameWelcome.textContent = 'Employee';
        }
    }

    // Load data for the new action boxes
    async function loadBoxData(token) {
        try {
            // UPDATED: Added BASE_URL
            const tasksResponse = await fetch(`${BASE_URL}/api/tasks`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (tasksResponse.ok) {
                const tasks = await tasksResponse.json();
                const activeTasks = tasks.filter(task => 
                    task.status !== 'completed' && task.status !== 'submitted'
                ).length;
                const taskCountEl = document.getElementById('taskCount');
                if (taskCountEl) taskCountEl.textContent = activeTasks;
                
                const completedTasks = tasks.filter(task => 
                    task.status === 'completed' || task.status === 'submitted'
                ).length;
                const completionRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
                const completionRateEl = document.getElementById('completionRate');
                if (completionRateEl) completionRateEl.textContent = `${completionRate}%`;
            }
            
            // UPDATED: Added BASE_URL
            const timeclockResponse = await fetch(`${BASE_URL}/api/timeclock/sessions`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (timeclockResponse.ok) {
                const sessions = await timeclockResponse.json();
                const today = new Date().toDateString();
                const todayActivities = sessions.filter(session => 
                    new Date(session.clockIn).toDateString() === today
                ).length;
                const activityCountEl = document.getElementById('activityCount');
                if (activityCountEl) activityCountEl.textContent = todayActivities;
            }
            
            const noticeCountEl = document.getElementById('noticeCount');
            if (noticeCountEl) noticeCountEl.textContent = '3';
        } catch (error) {
            console.log('Error loading box data:', error);
        }
    }

    function updateDashboardWithRealUser(user) {
        const employeeName = document.getElementById('employeeName');
        const employeeNameWelcome = document.getElementById('employeeNameWelcome');
        
        if (employeeName && user.name) {
            employeeName.textContent = user.name;
        }
        if (employeeNameWelcome && user.name) {
            employeeNameWelcome.textContent = user.name;
        }
        
        console.log('✅ Dashboard updated with real user:', user.name);
    }

    async function loadDashboardStats() {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            await loadTasksStats(token);
            await loadRecentActivities(token);

        } catch (error) {
            console.log('Error loading dashboard stats:', error);
            document.getElementById('totalCount').textContent = '0';
            document.getElementById('pendingCount').textContent = '0';
            document.getElementById('completedCount').textContent = '0';
        }
    }

    async function loadTasksStats(token) {
        try {
            // UPDATED: Added BASE_URL
            const response = await fetch(`${BASE_URL}/api/tasks/project`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const data = await response.json();
                
                const tasks = (data.tasks || []).map(task => ({
                    id: task.id,
                    title: task.name,
                    description: task.description || 'No description provided',
                    status: (task.status?.status === 'complete' || task.status?.status === 'closed') ? 'completed' : 'pending'
                }));
                
                const total = tasks.length;
                const pending = tasks.filter(task => task.status === 'pending').length;
                const completed = tasks.filter(task => task.status === 'completed').length;
                
                document.getElementById('totalCount').textContent = total;
                document.getElementById('pendingCount').textContent = pending;
                document.getElementById('completedCount').textContent = completed;
                
                console.log(`[STATS] Tasks: ${total} total, ${pending} pending, ${completed} completed`);
            } else {
                document.getElementById('totalCount').textContent = '--';
                document.getElementById('pendingCount').textContent = '--';
                document.getElementById('completedCount').textContent = '--';
            }
            
        } catch (error) {
            console.log('Tasks API not available');
            document.getElementById('totalCount').textContent = '--';
            document.getElementById('pendingCount').textContent = '--';
            document.getElementById('completedCount').textContent = '--';
        }
    }

    async function loadRecentActivities(token) {
        try {
            // UPDATED: Added BASE_URL
            const response = await fetch(`${BASE_URL}/api/me/recent-activities?limit=5`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const data = await response.json();
                const activities = data.activities || [];
                displayActivities(activities);
            } else {
                await loadRecentActivitiesLegacy(token);
            }
            
        } catch (error) {
            console.log('Error loading activities, falling back:', error);
            await loadRecentActivitiesLegacy(token);
        }
    }

    async function loadRecentActivitiesLegacy(token) {
        try {
            let activities = [];
            
            try {
                // UPDATED: Added BASE_URL
                const timeclockResponse = await fetch(`${BASE_URL}/api/time/entries`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (timeclockResponse.ok) {
                    const timeData = await timeclockResponse.json();
                    const entries = timeData.entries || [];
                    const sevenDaysAgo = new Date();
                    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                    
                    entries.forEach(entry => {
                        const startTime = new Date(entry.startedAt);
                        if (startTime >= sevenDaysAgo) {
                            activities.push({
                                title: 'Clocked In',
                                description: 'Started work session',
                                timestamp: startTime,
                                type: 'clock-in',
                                iconColor: 'var(--success-green)'
                            });
                            
                            if (entry.endedAt) {
                                activities.push({
                                    title: 'Clocked Out',
                                    description: `Worked ${Math.floor(entry.minutes / 60)}h ${entry.minutes % 60}m`,
                                    timestamp: new Date(entry.endedAt),
                                    type: 'clock-out',
                                    iconColor: 'var(--warning-orange)'
                                });
                            }
                        }
                    });
                }
            } catch (e) {}
            
            try {
                // UPDATED: Added BASE_URL
                const tasksResponse = await fetch(`${BASE_URL}/api/tasks/project`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (tasksResponse.ok) {
                    const taskData = await tasksResponse.json();
                    const tasks = taskData.tasks || [];
                    const sevenDaysAgo = new Date();
                    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                    
                    tasks.forEach(task => {
                        if (task.status === 'complete' || task.status === 'closed') {
                            const completedDate = task.date_closed ? 
                                new Date(parseInt(task.date_closed)) : 
                                new Date(task.date_updated);
                            
                            if (completedDate >= sevenDaysAgo) {
                                activities.push({
                                    title: 'Task Completed',
                                    description: `"${task.name}" marked as completed`,
                                    timestamp: completedDate,
                                    type: 'task-completed',
                                    iconColor: 'var(--success-green)'
                                });
                            }
                        }
                        
                        const createdDate = new Date(task.date_created);
                        if (createdDate >= sevenDaysAgo) {
                            activities.push({
                                title: 'Task Assigned',
                                description: `"${task.name}" assigned to you`,
                                timestamp: createdDate,
                                type: 'task-assigned',
                                iconColor: 'var(--primary-blue)'
                            });
                        }
                    });
                }
            } catch (e) {}
            
            activities = activities
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, 5);
            
            displayActivities(activities);
            
        } catch (error) {
            displayActivities([]);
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
            let cleanDescription = activity.description;
            if (cleanDescription) {
                cleanDescription = cleanDescription.replace(/\s*\([0-9]+\s*points?\)\s*/gi, '');
                cleanDescription = cleanDescription.replace(/\s*\+[0-9]+\s*points?\s*/gi, '');
                cleanDescription = cleanDescription.replace(/\s*[0-9]+\s*points?\s*/gi, '');
                cleanDescription = cleanDescription.trim();
            }
            
            return `
                <div class="activity-item">
                    <div class="activity-icon" style="background: ${activity.iconColor || 'var(--primary-blue)'}">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            ${getActivityIcon(activity.type)}
                        </svg>
                    </div>
                    <div class="activity-content">
                        <div class="activity-title">${activity.title}</div>
                        <div class="activity-description">${cleanDescription}</div>
                        <div class="activity-time">${formatTime(activity.timestamp)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function getActivityIcon(type) {
        switch(type) {
            case 'clock-in':
                return '<path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>';
            case 'clock-out':
                return '<path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z"/>';
            case 'task-submitted':
                return '<path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>';
            case 'task-completed':
                return '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>';
            case 'task-assigned':
                return '<path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>';
            default:
                return '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>';
        }
    }

    function formatTime(timestamp) {
        const now = new Date();
        const time = new Date(timestamp);
        const diffMs = now - time;
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);

        if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffMinutes > 0) return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
        return 'Just now';
    }

    // Navigation and Interaction Logic
    const actionCards = document.querySelectorAll('.action-card');
    const cardArrows = document.querySelectorAll('.card-arrow');
    const actionBoxes = document.querySelectorAll('.action-box');
    const navLinks = document.querySelectorAll('.nav-link');
    const dashboardLink = document.getElementById('dashboardLink');

    dashboardLink.addEventListener('click', (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    function navigateToPage(optionNumber) {
        switch(optionNumber) {
            case '1':
                window.location.href = '../pages/project_employee/task_portal.html';
                break;
            case '2':
                window.location.href = '../pages/project_employee/notice.html';
                break;
        }
    }

    actionCards.forEach(card => {
        card.addEventListener('click', () => navigateToPage(card.getAttribute('data-option')));
    });

    cardArrows.forEach(arrow => {
        arrow.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            navigateToPage(arrow.getAttribute('data-option'));
        });
    });

    actionBoxes.forEach(box => {
        box.addEventListener('click', (e) => {
            e.preventDefault();
            const target = box.getAttribute('data-target');
            if (target === 'task_portal') {
                window.location.href = '../pages/project_employee/task_portal.html';
            } else if (target === 'notice') {
                window.location.href = '../pages/project_employee/notice.html';
            }
        });
        box.setAttribute('tabindex', '0');
    });

    navLinks.forEach(link => {
        if (link.getAttribute('data-option') !== 'dashboard') {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navigateToPage(link.getAttribute('data-option'));
            });
        }
    });

    // Scroll effect for header
    window.addEventListener('scroll', () => {
        const header = document.querySelector('.main-header');
        window.scrollY > 10 ? header.classList.add('scrolled') : header.classList.remove('scrolled');
    });

    // Initialization
    loadRealUserProfile();
    loadDashboardStats();
    setInterval(loadDashboardStats, 2 * 60 * 1000);
});