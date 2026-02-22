// CALENDAR - Connected to ClickUp and Database
console.log('📅 Calendar loaded!');

document.addEventListener('DOMContentLoaded', function() {
    // MASTER URL SWITCH - Change this only when hosting
    const BASE_URL = 'http://localhost:4000';

    console.log('DOM loaded, initializing calendar...');
    
    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    const calendarGrid = document.getElementById('calendarGrid');
    const currentMonthYear = document.getElementById('currentMonthYear');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const dayModal = document.getElementById('dayModal');
    const closeModal = document.getElementById('closeModal');

    let currentDate = new Date();
    let tasksData = [];
    let isLoading = false;

    if (!calendarGrid) {
        console.error('Calendar grid element not found!');
        return;
    }

    // ============================
    // LOAD USER NAME FOR HEADER
    // ============================
    async function loadUserName() {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                console.log('No token available for fetching user name');
                return;
            }
            
            console.log('👤 Fetching user name...');
            // UPDATED: Added BASE_URL
            const response = await fetch(`${BASE_URL}/api/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data && data.user) {
                    const nameElement = document.getElementById('headerEmployeeName');
                    if (nameElement) {
                        nameElement.textContent = data.user.name || 'User';
                        console.log('✅ User name loaded:', data.user.name);
                    }
                }
            } else {
                console.log('⚠️ Could not load user name, status:', response.status);
            }
        } catch (error) {
            console.log('⚠️ Error loading user name:', error.message);
        }
    }

    // ============================
    // LOAD TASKS FROM API
    // ============================
    async function loadTasksData() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            const token = localStorage.getItem('token');
            
            if (!token) {
                console.warn('No token found, cannot fetch calendar data');
                showError('Please log in to view calendar');
                return;
            }

            // Show loading state
            showLoading();
            
            const month = currentDate.getMonth() + 1;
            const year = currentDate.getFullYear();
            
            console.log(`📡 Fetching calendar data for ${year}-${month}...`);
            
            // UPDATED: Used BASE_URL variable
            const url = `${BASE_URL}/api/calendar?month=${month}&year=${year}`;
            console.log('📡 Fetching from:', url);
            
            const response = await fetch(url, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                throw new Error(`API error: ${response.status} - ${errorData.error || errorData.details || 'Unknown'}`);
            }

            const apiData = await response.json();
            tasksData = apiData.tasks || [];
            
            // Update stats
            if (apiData.stats) {
                document.getElementById('totalTasksMonth').textContent = apiData.stats.totalTasks || 0;
                document.getElementById('dueSoonCount').textContent = apiData.stats.dueSoon || 0;
                document.getElementById('completedCount').textContent = apiData.stats.completed || 0;
            }
            
            // Generate calendar with real data
            generateCalendar();
            
        } catch (error) {
            console.error('❌ Error loading calendar:', error);
            showError(`Failed to load calendar: ${error.message}`);
        } finally {
            isLoading = false;
        }
    }

    // Show loading state
    function showLoading() {
        calendarGrid.innerHTML = `
            <div class="loading-message">
                <div class="loading-spinner"></div>
                <p>📅 Loading calendar...</p>
            </div>
        `;
    }

    // Show error message
    function showError(message) {
        calendarGrid.innerHTML = `
            <div class="error-message">
                <p>⚠️ ${message}</p>
            </div>
        `;
    }

    // Update calendar statistics - Fixed timezone handling
    function updateStats() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        
        const monthTasks = tasksData.filter(task => {
            if (!task.dueDate) return false;
            const [y, m, d] = task.dueDate.split('-').map(Number);
            const taskDate = new Date(y, m - 1, d);
            return taskDate.getFullYear() === year && taskDate.getMonth() === month;
        });
        
        const dueSoonTasks = monthTasks.filter(task => {
            const [y, m, d] = task.dueDate.split('-').map(Number);
            const taskDate = new Date(y, m - 1, d);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            taskDate.setHours(0, 0, 0, 0);
            const diffTime = taskDate - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays <= 7 && diffDays >= 0 && task.status !== 'completed';
        });
        
        const completedTasks = monthTasks.filter(task => task.status === 'completed');
        
        document.getElementById('totalTasksMonth').textContent = monthTasks.length;
        document.getElementById('dueSoonCount').textContent = dueSoonTasks.length;
        document.getElementById('completedCount').textContent = completedTasks.length;
    }

    // Generate calendar for current month
    function generateCalendar() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        
        // Update month/year display
        currentMonthYear.textContent = `${getMonthName(month)} ${year}`;
        
        // Get first day of month and total days
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const totalDays = lastDay.getDate();
        const startingDay = firstDay.getDay(); // 0 = Sunday
        
        // Clear existing content
        calendarGrid.innerHTML = '';
        
        // Add empty days for start of month
        for (let i = 0; i < startingDay; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day other-month';
            emptyDay.innerHTML = '<div class="empty-day"></div>';
            calendarGrid.appendChild(emptyDay);
        }

        // Add days of the month
        const today = new Date();
        for (let day = 1; day <= totalDays; day++) {
            const date = new Date(year, month, day);
            const isToday = date.toDateString() === today.toDateString();
            const dayTasks = getTasksForDate(date);
            
            const dayElement = createCalendarDay(day, isToday ? 'today' : '', dayTasks, date);
            calendarGrid.appendChild(dayElement);
        }

        updateStats();
    }

    // Create calendar day element
    function createCalendarDay(dayNumber, className, tasks = [], date = null) {
        const dayElement = document.createElement('div');
        dayElement.className = `calendar-day ${className}`;
        
        const taskIndicators = renderTaskIndicators(tasks);
        
        dayElement.innerHTML = `
            <div class="day-number">${dayNumber}</div>
            <div class="task-indicators">
                ${taskIndicators}
            </div>
        `;
        
        if (date) {
            dayElement.addEventListener('click', () => showDayDetails(date, tasks));
        }
        
        return dayElement;
    }

    function renderTaskIndicators(tasks) {
        if (tasks.length === 0) {
            return '<div class="no-tasks-indicator">-</div>';
        }
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        let html = '';
        const visibleTasks = tasks.slice(0, 2); 
        
        visibleTasks.forEach(task => {
            const shortTitle = task.title.length > 8 ? task.title.substring(0, 8) + '...' : task.title;
            
            let taskClass = 'pending-task';
            if (task.status === 'completed') {
                taskClass = 'completed-task';
            } else {
                const [year, month, day] = task.dueDate.split('-').map(Number);
                const taskDate = new Date(year, month - 1, day);
                taskDate.setHours(0, 0, 0, 0);
                
                if (taskDate < today) {
                    taskClass = 'overdue-task';
                }
            }
            
            html += `<div class="task-indicator ${taskClass}">${shortTitle}</div>`;
        });
        
        if (tasks.length > 2) {
            html += `<div class="more-tasks">+${tasks.length - 2} more</div>`;
        }
        
        return html;
    }

    function getTasksForDate(date) {
        return tasksData.filter(task => {
            if (!task.dueDate) return false;
            const [year, month, day] = task.dueDate.split('-').map(Number);
            const taskDate = new Date(year, month - 1, day);
            return isSameDate(taskDate, date);
        });
    }
    
    function isSameDate(d1, d2) {
        return (
            d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate()
        );
    }

    function showDayDetails(date, tasks) {
        const modalDayTitle = document.getElementById('modalDayTitle');
        const dayTasksList = document.getElementById('dayTasksList');
        
        const dateString = formatDateForDisplay(date);
        modalDayTitle.textContent = `TASKS FOR ${dateString}`;
        
        dayTasksList.innerHTML = '';
        
        if (tasks.length === 0) {
            dayTasksList.innerHTML = '<div class="no-tasks">NO TASKS SCHEDULED FOR THIS DAY</div>';
        } else {
            tasks.forEach(task => {
                const taskElement = createDayTaskElement(task);
                dayTasksList.appendChild(taskElement);
            });
        }
        
        dayModal.style.display = 'block';
    }

    function createDayTaskElement(task) {
        const taskElement = document.createElement('div');
        taskElement.className = 'day-task-item';
        
        const [year, month, day] = task.dueDate.split('-').map(Number);
        const taskDate = new Date(year, month - 1, day);
        taskDate.setHours(0, 0, 0, 0);
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        let titleClass = 'pending-task';
        let statusText = 'PENDING';
        
        if (task.status === 'completed') {
            titleClass = 'completed-task';
            statusText = 'COMPLETED';
        } else if (taskDate < today) {
            titleClass = 'overdue-task';
            statusText = 'OVERDUE';
        }
        
        const priorityText = task.priority || 'normal';
        
        taskElement.innerHTML = `
            <div class="day-task-header">
                <div class="day-task-title ${titleClass}">${task.title}</div>
                <div class="day-task-info">Priority: ${priorityText}</div>
            </div>
            <div class="day-task-details">
                Due: ${formatDateForDisplay(taskDate)}
                 • ${statusText}
            </div>
        `;
        
        return taskElement;
    }

    prevMonthBtn.addEventListener('click', function() {
        currentDate.setMonth(currentDate.getMonth() - 1);
        loadTasksData();
    });

    nextMonthBtn.addEventListener('click', function() {
        currentDate.setMonth(currentDate.getMonth() + 1);
        loadTasksData();
    });

    closeModal.addEventListener('click', function() {
        dayModal.style.display = 'none';
    });

    window.addEventListener('click', function(e) {
        if (e.target === dayModal) {
            dayModal.style.display = 'none';
        }
    });

    function getMonthName(monthIndex) {
        const months = [
            'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
            'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
        ];
        return months[monthIndex];
    }

    function formatDateForDisplay(date) {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return date.toLocaleDateString(undefined, options).toUpperCase();
    }

    // Initialize
    loadUserName();  
    loadTasksData();
    console.log('🎉 Calendar ready!');
});