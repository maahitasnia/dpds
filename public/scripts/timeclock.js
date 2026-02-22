// Enhanced Time Clock with Backend API Integration
console.log('[CLOCK] Enhanced Time Clock with Backend loaded!');

document.addEventListener('DOMContentLoaded', function() {
    // CHANGE THIS TO YOUR BACKEND URL
    const BASE_URL = 'http://localhost:4000';

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    // Elements
    const employeeName = document.getElementById('employeeName');
    const statusBadge = document.getElementById('statusBadge');
    const lastPunchTime = document.getElementById('lastPunchTime');
    const currentDate = document.getElementById('currentDate');
    const currentTimeDisplay = document.getElementById('currentTimeDisplay');
    const punchInBtn = document.getElementById('punchInBtn');
    const punchOutBtn = document.getElementById('punchOutBtn');
    const hoursWorked = document.getElementById('hoursWorked');
    const minutesWorked = document.getElementById('minutesWorked');
    const punchCount = document.getElementById('punchCount');
    const breakStatus = document.getElementById('breakStatus');
    const activityLog = document.getElementById('activityLog');
    const confirmationModal = document.getElementById('confirmationModal');
    const confirmationTitle = document.getElementById('confirmationTitle');
    const confirmationMessage = document.getElementById('confirmationMessage');
    const confirmationTime = document.getElementById('confirmationTime');
    const confirmPunch = document.getElementById('confirmPunch');
    const cancelPunch = document.getElementById('cancelPunch');

    // Break elements
    const activeBreakIndicator = document.getElementById('activeBreakIndicator');
    const activeBreakType = document.getElementById('activeBreakType');
    const lunchStatus = document.getElementById('lunchStatus');
    const shortBreakCount = document.getElementById('shortBreakCount');
    const lunchStartBtn = document.getElementById('lunchStartBtn');
    const lunchEndBtn = document.getElementById('lunchEndBtn');
    const shortStartBtn = document.getElementById('shortStartBtn');
    const shortEndBtn = document.getElementById('shortEndBtn');

    // State
    let isClockedIn = false;
    let clockInTime = null;
    let totalWorkTime = 0;
    let todayPunches = [];
    let currentPunchType = '';

    // Break state
    let breakSummary = {
        lunchTaken: false,
        shortBreakCount: 0,
        activeBreak: null,
        breaks: []
    };

    // Initialize
    loadEmployeeName();
    loadTimeData();
    loadBreakStatus();
    updateBangladeshClock();
    setInterval(updateBangladeshClock, 1000);

    // Event Listeners
    punchInBtn.addEventListener('click', () => showConfirmation('in'));
    punchOutBtn.addEventListener('click', () => showConfirmation('out'));
    confirmPunch.addEventListener('click', handlePunch);
    cancelPunch.addEventListener('click', closeConfirmationModal);

    // Break event listeners
    let breakOperationInProgress = false;

    lunchStartBtn.addEventListener('click', async () => {
        if (breakOperationInProgress) return;
        breakOperationInProgress = true;
        lunchStartBtn.disabled = true;
        try {
            await startBreak('lunch');
        } catch (error) {
            console.error('Error in lunch start:', error);
            lunchStartBtn.disabled = false;
        } finally {
            breakOperationInProgress = false;
        }
    });

    lunchEndBtn.addEventListener('click', async () => {
        if (breakOperationInProgress) return;
        breakOperationInProgress = true;
        lunchEndBtn.disabled = true;
        try {
            await endBreak();
        } catch (error) {
            console.error('Error in lunch end:', error);
            lunchEndBtn.disabled = false;
        } finally {
            breakOperationInProgress = false;
        }
    });

    shortStartBtn.addEventListener('click', async () => {
        if (breakOperationInProgress) return;
        breakOperationInProgress = true;
        shortStartBtn.disabled = true;
        try {
            await startBreak('short');
        } catch (error) {
            console.error('Error in short break start:', error);
            shortStartBtn.disabled = false;
        } finally {
            breakOperationInProgress = false;
        }
    });

    shortEndBtn.addEventListener('click', async () => {
        if (breakOperationInProgress) return;
        breakOperationInProgress = true;
        shortEndBtn.disabled = true;
        try {
            await endBreak();
        } catch (error) {
            console.error('Error in short break end:', error);
            shortEndBtn.disabled = false;
        } finally {
            breakOperationInProgress = false;
        }
    });

    // Load employee name from backend
    async function loadEmployeeName() {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                window.location.href = '/login.html';
                return;
            }

            const endpoints = [
                `${BASE_URL}/api/employee/profile`,
                `${BASE_URL}/api/auth/profile`,
                `${BASE_URL}/api/user/profile`
            ];
            
            let employeeData = null;
            
            for (const endpoint of endpoints) {
                try {
                    const response = await fetch(endpoint, {
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        if (data.name || data.fullName || data.employeeName || data.username) {
                            employeeData = data;
                            break;
                        }
                    }
                } catch (error) {
                    console.log(`Tried endpoint ${endpoint}:`, error.message);
                }
            }
            
            if (employeeData) {
                const name = employeeData.name || employeeData.fullName || employeeData.employeeName || employeeData.username;
                employeeName.textContent = name || 'Employee';
            } else {
                try {
                    const response = await fetch(`${BASE_URL}/api/time/today`, {
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        employeeName.textContent = data.employeeName || 'Employee';
                    } else {
                        employeeName.textContent = 'Employee';
                    }
                } catch (error) {
                    employeeName.textContent = 'Employee';
                }
            }
        } catch (error) {
            console.error('Error loading employee name:', error);
            employeeName.textContent = 'Employee';
        }
    }

    async function loadTimeData() {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const response = await fetch(`${BASE_URL}/api/time/today`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                isClockedIn = false;
                clockInTime = null;
                totalWorkTime = data.totalMinutes * 60 * 1000;
                
                const activeEntry = data.entries.find(entry => !entry.endedAt);
                if (activeEntry) {
                    isClockedIn = true;
                    clockInTime = new Date(activeEntry.startedAt);
                }
                
                todayPunches = data.entries.map(entry => {
                    if (entry.endedAt) {
                        return [
                            { type: 'in', time: entry.startedAt, auto: false },
                            { type: 'out', time: entry.endedAt, auto: false }
                        ];
                    } else {
                        return [{ type: 'in', time: entry.startedAt, auto: false }];
                    }
                }).flat();
            }
        } catch (error) {
            console.error('Error loading time data:', error);
            showPunchNotification('⚠️ Using offline mode', 'warning');
        }
        updateDisplay();
    }

    async function loadBreakStatus() {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            const response = await fetch(`${BASE_URL}/api/time/breaks/today`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                breakSummary = {
                    lunchTaken: data.lunchTaken || false,
                    shortBreakCount: data.shortBreakCount || 0,
                    activeBreak: data.activeBreak || null,
                    breaks: data.breaks || []
                };
                updateBreakUI(breakSummary);
                updateDisplay();
            }
        } catch (error) {
            console.error('Error loading break status:', error);
        }
    }

    async function startBreak(type) {
        const token = localStorage.getItem('token');
        const response = await fetch(`${BASE_URL}/api/time/break/start`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ type })
        });

        if (response.ok) {
            await loadBreakStatus();
            showPunchNotification(`${type.toUpperCase()} BREAK STARTED!`, 'in');
        } else {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to start break');
        }
    }

    async function endBreak() {
        const token = localStorage.getItem('token');
        const response = await fetch(`${BASE_URL}/api/time/break/end`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            await loadBreakStatus();
            showPunchNotification('BREAK ENDED!', 'out');
        } else {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to end break');
        }
    }

    function updateBreakUI(summary) {
        if (!summary) return;

        if (summary.lunchTaken) {
            lunchStatus.textContent = 'TAKEN';
            lunchStatus.className = 'break-stat-value taken';
        } else {
            lunchStatus.textContent = 'NOT TAKEN';
            lunchStatus.className = 'break-stat-value not-taken';
        }

        shortBreakCount.textContent = summary.shortBreakCount;

        if (summary.activeBreak) {
            activeBreakIndicator.style.display = 'flex';
            activeBreakType.textContent = summary.activeBreak.type.toUpperCase();
        } else {
            activeBreakIndicator.style.display = 'none';
        }

        const hasActiveBreak = summary.activeBreak !== null;
        const activeLunch = hasActiveBreak && summary.activeBreak.type === 'lunch';
        const activeShort = hasActiveBreak && summary.activeBreak.type === 'short';

        if (!isClockedIn) {
            lunchStartBtn.disabled = true;
            lunchEndBtn.disabled = true;
            shortStartBtn.disabled = true;
            shortEndBtn.disabled = true;
        } else {
            lunchStartBtn.disabled = summary.lunchTaken || hasActiveBreak;
            lunchEndBtn.disabled = !activeLunch;
            shortStartBtn.disabled = hasActiveBreak;
            shortEndBtn.disabled = !activeShort;
        }
    }

    function updateBangladeshClock() {
        const now = new Date();
        const bangladeshTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }));
        
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        currentDate.textContent = bangladeshTime.toLocaleDateString('en-US', options).toUpperCase();
        
        let hours = bangladeshTime.getHours();
        let minutes = bangladeshTime.getMinutes().toString().padStart(2, '0');
        let seconds = bangladeshTime.getSeconds().toString().padStart(2, '0');
        let period = hours >= 12 ? 'PM' : 'AM';
        
        if (hours > 12) hours -= 12;
        if (hours === 0) hours = 12;
        
        currentTimeDisplay.innerHTML = `${hours.toString().padStart(2, '0')}:${minutes}:${seconds} ${period} <span class="timezone">BDT</span>`;

        if (isClockedIn && clockInTime) {
            updateWorkTimeDisplay();
        }
    }

    function showConfirmation(type) {
        currentPunchType = type;
        const now = new Date();
        const timeString = now.toLocaleTimeString();
        
        if (type === 'in') {
            confirmationTitle.textContent = 'CONFIRM CLOCK IN';
            confirmationMessage.textContent = 'Are you sure you want to start your work day?';
        } else {
            confirmationTitle.textContent = 'CONFIRM CLOCK OUT';
            if (clockInTime) {
                const workTime = totalWorkTime + (new Date() - clockInTime);
                const totalMins = Math.floor(workTime / (1000 * 60));
                confirmationMessage.innerHTML = `Are you sure you want to end your work day?<br><strong>Estimated: ${Math.floor(totalMins/60)}h ${totalMins%60}m</strong>`;
            }
        }
        confirmationTime.textContent = `Current Time: ${timeString}`;
        confirmationModal.style.display = 'block';
    }

    function closeConfirmationModal() {
        confirmationModal.style.display = 'none';
        currentPunchType = '';
    }

    async function handlePunch() {
        const token = localStorage.getItem('token');
        const url = currentPunchType === 'in' ? `${BASE_URL}/api/time/clock-in` : `${BASE_URL}/api/time/clock-out`;
        
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                if (currentPunchType === 'in') {
                    isClockedIn = true;
                    clockInTime = new Date();
                    todayPunches.push({ type: 'in', time: new Date().toISOString(), auto: false });
                    showPunchNotification('CLOCKED IN SUCCESSFULLY!', 'in');
                } else {
                    isClockedIn = false;
                    todayPunches.push({ type: 'out', time: new Date().toISOString(), auto: false });
                    showPunchNotification('CLOCKED OUT SUCCESSFULLY!', 'out');
                    await loadTimeData();
                }
                updateDisplay();
                closeConfirmationModal();
            } else {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Operation failed');
            }
        } catch (error) {
            showPunchNotification(`ERROR: ${error.message}`, 'error');
        }
    }

    function updateWorkTimeDisplay() {
        if (!isClockedIn || !clockInTime) return;
        const workTime = totalWorkTime + (new Date() - clockInTime);
        const totalMinutes = Math.floor(workTime / (1000 * 60));
        hoursWorked.textContent = Math.floor(totalMinutes / 60);
        minutesWorked.textContent = totalMinutes % 60;
    }

    function updateDisplay() {
        if (isClockedIn) {
            statusBadge.textContent = 'CLOCKED IN';
            statusBadge.className = 'status-badge clocked-in';
            lastPunchTime.textContent = `Clocked in: ${clockInTime ? clockInTime.toLocaleTimeString() : '--:-- --'}`;
            punchInBtn.disabled = true;
            punchOutBtn.disabled = false;
        } else {
            statusBadge.textContent = 'CLOCKED OUT';
            statusBadge.className = 'status-badge clocked-out';
            const lastPunch = todayPunches[todayPunches.length - 1];
            lastPunchTime.textContent = lastPunch ? `Last clock: ${new Date(lastPunch.time).toLocaleTimeString()}` : 'Last clock: --:-- --';
            punchInBtn.disabled = false;
            punchOutBtn.disabled = true;
        }
        
        updateWorkTimeDisplay();
        punchCount.textContent = todayPunches.length;

        if (breakSummary.lunchTaken) {
            breakStatus.textContent = 'TAKEN';
            breakStatus.className = 'break-status taken';
        } else {
            breakStatus.textContent = 'NOT TAKEN';
            breakStatus.className = 'break-status not-taken';
        }
        
        updateActivityLog();
        updateBreakUI(breakSummary);
    }

    function updateActivityLog() {
        if (todayPunches.length === 0) {
            activityLog.innerHTML = '<div class="no-activity">No activity recorded today</div>';
            return;
        }
        activityLog.innerHTML = '';
        [...todayPunches].reverse().slice(0, 10).forEach(punch => {
            const item = document.createElement('div');
            item.className = 'activity-item';
            item.innerHTML = `
                <div class="activity-type ${punch.type} ${punch.auto ? 'auto' : ''}">${punch.auto ? 'AUTO OUT' : punch.type.toUpperCase()}</div>
                <div class="activity-time">${new Date(punch.time).toLocaleTimeString()}</div>
            `;
            activityLog.appendChild(item);
        });
    }

    function showPunchNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `punch-notification ${type}`;
        const icons = {
            in: '<svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
            out: '<svg viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.59L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg>',
            warning: '<svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>',
            error: '<svg viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>'
        };
        notification.innerHTML = `<div class="notification-icon">${icons[type] || icons.warning}</div><div class="notification-text">${message}</div>`;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
    }
});

// Styles
const styleSheet = document.createElement('style');
styleSheet.textContent = `
.punch-notification { position: fixed; top: 20px; right: 20px; background: #fff; border: 2px solid; border-radius: 8px; padding: 15px 20px; display: flex; align-items: center; gap: 10px; z-index: 3000; animation: slideInRight 0.5s ease; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
.punch-notification.in { border-color: #10b981; background: #f0fdf4; }
.punch-notification.out { border-color: #ef4444; background: #fef2f2; }
.punch-notification.warning { border-color: #f59e0b; background: #fffbeb; }
.punch-notification.error { border-color: #ef4444; background: #fef2f2; }
.notification-icon svg { width: 24px; height: 24px; }
.notification-text { font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 600; color: #0f172a; }
.activity-type.auto { background: #f59e0b !important; color: #ffffff !important; }
@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
`;
document.head.appendChild(styleSheet);