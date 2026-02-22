document.addEventListener('DOMContentLoaded', () => {
    // CHANGE THIS TO YOUR BACKEND URL
    const BASE_URL = 'http://localhost:4000';

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    const tasksList = document.getElementById('tasksList');
    const taskModal = document.getElementById('taskModal');
    const closeModal = document.getElementById('closeModal');
    
    // Loading/Error/Content elements
    const loadingElement = document.getElementById('tasksLoading');
    const tasksContent = document.getElementById('tasksContent');
    const errorElement = document.getElementById('tasksError');
    
    // File upload elements
    const confirmationModal = document.getElementById('confirmationModal');
    const fileInput = document.getElementById('taskFileUpload');
    const fileNameDisplay = document.getElementById('fileName');
    const cancelSubmit = document.getElementById('cancelSubmit');
    const confirmSubmit = document.getElementById('confirmSubmit');
    const lateWarning = document.getElementById('lateWarning');
    const closeConfirmationBtn = document.getElementById('closeConfirmationModal');
    
    // New form fields
    const submissionTitle = document.getElementById('submissionTitle');
    const submissionDescription = document.getElementById('submissionDescription');
    const titleError = document.getElementById('titleError');
    const descriptionError = document.getElementById('descriptionError');

    let tasksData = null;
    let pendingCompletionTask = null;

    // Load tasks data
    loadTasksData();

    // Modal functionality
    closeModal.addEventListener('click', () => {
        taskModal.style.display = 'none';
    });
    
    // Close confirmation modal button
    if (closeConfirmationBtn) {
        closeConfirmationBtn.addEventListener('click', closeConfirmationModal);
    }

    // ESC key to close modals
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (confirmationModal.style.display === 'block' || confirmationModal.style.display === 'flex') {
                closeConfirmationModal();
            }
            if (taskModal.style.display === 'block') {
                taskModal.style.display = 'none';
            }
        }
    });

    // Click outside modal to close
    window.addEventListener('click', (e) => {
        if (e.target === taskModal) {
            taskModal.style.display = 'none';
        }
        if (e.target === confirmationModal) {
            closeConfirmationModal();
        }
    });

    // File upload functionality
    fileInput.addEventListener('change', function(e) {
        const fileName = this.files[0] ? this.files[0].name : 'No file chosen';
        fileNameDisplay.textContent = fileName;
    });

    // Confirmation buttons
    cancelSubmit.addEventListener('click', closeConfirmationModal);
    confirmSubmit.addEventListener('click', confirmTaskSubmit);

    // Event delegation for dynamic buttons
    tasksList.addEventListener('click', (e) => {
        const submitBtn = e.target.closest('.submit-btn');
        const viewDetailsBtn = e.target.closest('.view-details-btn');
        const taskItem = e.target.closest('.task-item');
        
        if (!taskItem) return;
        
        const taskId = taskItem.getAttribute('data-task-id');
        
        if (submitBtn) {
            e.preventDefault();
            e.stopPropagation();
            showSubmitModal(taskId);
        } else if (viewDetailsBtn) {
            e.preventDefault();
            e.stopPropagation();
            openTaskDetails(taskId);
        }
    });

    // ============================
    // LOAD TASKS DATA
    // ============================
    async function loadTasksData() {
        try {
            // Show loading, hide other states
            showElement(loadingElement);
            hideElement(tasksContent);
            hideElement(errorElement);

            const token = localStorage.getItem('token');
            
            if (!token) {
                throw new Error('No authentication token found');
            }

            console.log('[SIGNAL] Fetching real tasks from API...');
            
            // PATH CHANGED TO USE BASE_URL
            const response = await fetch(`${BASE_URL}/api/tasks/regular`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const apiData = await response.json();
            console.log('✅ Got real tasks:', apiData.tasks?.length || 0, 'tasks');
            
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            const transformedData = transformClickUpData(apiData, user);
            
            tasksData = transformedData;
            updateTasksUI(tasksData);
            updateStats(tasksData);
            
            console.log('[PARTY] Frontend updated with REAL tasks from ClickUp!');
            
            hideElement(loadingElement);
            showElement(tasksContent);
            
        } catch (error) {
            console.error('❌ Error loading tasks:', error);
            hideElement(loadingElement);
            showElement(errorElement);
        }
    }

    function showElement(element) {
        if (element) element.style.display = 'block';
    }

    function hideElement(element) {
        if (element) element.style.display = 'none';
    }

    // ============================
    // TRANSFORM CLICKUP DATA
    // ============================
    function transformClickUpData(clickUpData, user) {
        const tasks = clickUpData.tasks || [];
        
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        
        console.log(`\n[CHART] === STATISTICS CALCULATION ===`);
        
        const allTimePending = tasks.filter(t => t.status?.status !== 'complete' && t.status?.status !== 'closed').length;
        const allTimeCompleted = tasks.filter(t => t.status?.status === 'complete' || t.status?.status === 'closed').length;
        const allTimeTotal = tasks.length;
        const allTimeCompletionPercentage = allTimeTotal > 0 ? Math.round((allTimeCompleted / allTimeTotal) * 100) : 0;
        
        const monthlyAssignedTasks = tasks.filter(t => {
            if (!t.date_created) return false;
            const createdDate = new Date(parseInt(t.date_created));
            return createdDate >= currentMonthStart && createdDate <= currentMonthEnd;
        });
        
        const monthlyCompletedTasks = tasks.filter(t => {
            if (t.status?.status !== 'complete' && t.status?.status !== 'closed') return false;
            if (t.date_closed) {
                const closedDate = new Date(parseInt(t.date_closed));
                return closedDate >= currentMonthStart && closedDate <= currentMonthEnd;
            }
            if (t.date_done) {
                const doneDate = new Date(parseInt(t.date_done));
                return doneDate >= currentMonthStart && doneDate <= currentMonthEnd;
            }
            return false;
        });
        
        const monthlyPendingTasks = monthlyAssignedTasks.filter(t => 
            t.status?.status !== 'complete' && t.status?.status !== 'closed'
        );
        
        const monthlyAssignedCount = monthlyAssignedTasks.length;
        const monthlyCompletedCount = monthlyCompletedTasks.length;
        const monthlyPendingCount = monthlyPendingTasks.length;
        const monthlyCompletionRate = monthlyAssignedCount > 0 
            ? Math.round((monthlyCompletedCount / monthlyAssignedCount) * 100) 
            : null;
        
        return {
            stats: {
                total: allTimeTotal,
                pending: allTimePending,
                completed: allTimeCompleted,
                completionPercentage: allTimeCompletionPercentage,
                monthlyAssigned: monthlyAssignedCount,
                monthlyCompleted: monthlyCompletedCount,
                monthlyPending: monthlyPendingCount,
                monthlyCompletionRate: monthlyCompletionRate,
                dueSoon: calculateDueSoon(tasks),
                totalPoints: calculateTotalPoints(tasks),
                earnedPoints: calculateEarnedPoints(tasks),
                lateSubmissions: countLateTasks(tasks)
            },
            tasks: tasks.map(task => ({
                id: task.id,
                title: task.name,
                description: task.description || task.text_content || 'No description provided',
                rawDescription: task.description || task.text_content || '',
                dueDate: task.due_date ? formatDateFromTimestamp(task.due_date) : 'No due date',
                dueDateTime: task.due_date ? new Date(parseInt(task.due_date)) : null,
                dueTimestamp: task.due_date ? parseInt(task.due_date) : null,
                hasSpecificTime: task.due_date ? isSpecificTimeSet(task.due_date) : false,
                priority: getPriorityFromClickUp(task.priority?.id),
                points: estimatePointsFromTask(task),
                status: task.status?.status === 'complete' || task.status?.status === 'closed' ? 'completed' : 'pending',
                isLate: isTaskLate(task.due_date),
                submitter: task.custom_fields?.find(f => f.name === 'Submitted By')?.value || null,
                dateCreated: task.date_created ? new Date(parseInt(task.date_created)) : null,
                dateClosed: task.date_closed ? new Date(parseInt(task.date_closed)) : null
            }))
        };
    }

    function isSpecificTimeSet(timestampStr) {
        if (!timestampStr) return false;
        const timestamp = Number(timestampStr);
        return timestamp % 86400000 !== 0;
    }

    function isTaskLate(dueTimestamp) {
        if (!dueTimestamp) return false;
        const dueDate = new Date(parseInt(dueTimestamp));
        const now = new Date();
        return now > dueDate;
    }

    function formatDateFromTimestamp(timestampStr) {
        if (!timestampStr) return 'No due date';
        const timestamp = Number(timestampStr);
        const date = new Date(timestamp);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hasSpecificTime = isSpecificTimeSet(timestampStr);
        if (hasSpecificTime) {
            const hours = date.getHours();
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            const formattedHours = hours % 12 || 12;
            return `${year}-${month}-${day} ${formattedHours}:${minutes} ${ampm}`;
        } else {
            return `${year}-${month}-${day}`;
        }
    }

    function formatDateShort(dateString) {
        if (dateString === 'No due date') return 'No due date';
        const datePart = dateString.split(' ')[0];
        const date = new Date(datePart);
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return date.toLocaleDateString(undefined, options);
    }

    function getPriorityFromClickUp(priorityId) {
        const priorityMap = { '1': 'urgent', '2': 'high', '3': 'normal', '4': 'low' };
        return priorityMap[priorityId] || 'normal';
    }

    function estimatePointsFromTask(task) {
        const isLate = task.due_date ? new Date() > new Date(parseInt(task.due_date)) : false;
        if (isLate && task.status?.status !== 'complete') return 0;
        const priorityPoints = { 'urgent': 50, 'high': 40, 'normal': 30, 'low': 20 };
        const priority = getPriorityFromClickUp(task.priority?.id);
        return priorityPoints[priority] || 25;
    }

    function countLateTasks(tasks) {
        return tasks.filter(task => {
            if (!task.due_date || task.status?.status === 'complete') return false;
            return isTaskLate(task.due_date);
        }).length;
    }

    function calculateDueSoon(tasks) {
        const now = new Date();
        const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
        return tasks.filter(task => {
            if (!task.due_date || task.status?.status === 'complete') return false;
            const dueDate = new Date(parseInt(task.due_date));
            return dueDate <= threeDaysFromNow && dueDate >= now;
        }).length;
    }

    function calculateTotalPoints(tasks) {
        return tasks.reduce((total, task) => total + estimatePointsFromTask(task), 0);
    }

    function calculateEarnedPoints(tasks) {
        const completed = tasks.filter(t => t.status?.status === 'complete');
        return completed.reduce((total, task) => total + estimatePointsFromTask(task), 0);
    }

    // ============================
    // UI UPDATES
    // ============================
    function updateTasksUI(data) {
        const { tasks } = data;
        tasksList.innerHTML = '';
        tasks.forEach(task => {
            const taskElement = createTaskElement(task);
            tasksList.appendChild(taskElement);
        });
    }

    function updateStats(data) {
        if (!data || !data.stats) return;
        const { stats } = data;
        document.getElementById('monthlyAssigned').textContent = stats.monthlyAssigned || 0;
        document.getElementById('monthlyCompleted').textContent = stats.monthlyCompleted || 0;
        document.getElementById('monthlyPending').textContent = stats.monthlyPending || 0;
        document.getElementById('totalTasks').textContent = stats.total || 0;
        document.getElementById('completedTasks').textContent = stats.completed || 0;
        document.getElementById('pendingTasks').textContent = stats.pending || 0;
    }

    function createTaskElement(task) {
        const taskDiv = document.createElement('div');
        taskDiv.className = `task-item ${task.priority}-priority ${task.status === 'completed' ? 'completed' : ''} ${task.isLate ? 'late-task' : ''}`;
        taskDiv.setAttribute('data-task-id', task.id);
        
        const isUrgent = isTaskUrgent(task.dueDateTime);
        const dueDateClass = isUrgent ? 'due-date urgent' : 'due-date';
        const lateIndicator = task.isLate && task.status !== 'completed' ? '<span class="late-indicator">⏰ LATE</span>' : '';
        
        taskDiv.innerHTML = `
            <div class="task-header">
                <div class="task-title">${task.title} ${lateIndicator}</div>
                <div class="task-meta">
                    ${task.status === 'completed' ? 
                        '<span class="completion-badge">✅ COMPLETED</span>' : 
                        `<span class="priority-badge">${task.priority.toUpperCase()}</span>`
                    }
                    <span class="points-badge">${task.points}PTS</span>
                </div>
            </div>
            <div class="task-details">
                <div class="${dueDateClass}">Due: ${formatDateShort(task.dueDate)}</div>
                <div class="time-display">${getTimeDisplay(task)}</div>
                ${task.status === 'completed' ? '<div class="completed-indicator"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20,6 9,17 4,12"/></svg> Submitted and verified</div>' : ''}
            </div>
            <div class="task-actions">
                ${task.status !== 'completed' ? `
                    <button class="submit-btn" data-task-id="${task.id}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg> SUBMIT TASK
                    </button>` : ''}
                <button class="view-details-btn" data-task-id="${task.id}">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg> VIEW DETAILS
                </button>
            </div>
        `;
        return taskDiv;
    }

    function getTimeDisplay(task) {
        if (task.dueDate === 'No due date') return '';
        if (task.hasSpecificTime) {
            const parts = task.dueDate.split(' ');
            if (parts.length >= 3) return parts[1] + ' ' + parts[2];
        }
        return '';
    }

    // ============================
    // TASK SUBMISSION
    // ============================
    function showSubmitModal(taskId) {
        const task = tasksData.tasks.find(t => t.id === taskId);
        if (!task || task.status === 'completed') return;
        pendingCompletionTask = task;
        fileInput.value = '';
        fileNameDisplay.textContent = 'No file chosen';
        submissionTitle.value = '';
        submissionDescription.value = '';
        titleError.style.display = 'none';
        descriptionError.style.display = 'none';
        if (task.isLate) {
            lateWarning.style.display = 'block';
            lateWarning.innerHTML = `⚠️ <strong>LATE SUBMISSION WARNING</strong><br>This task was due on <strong>${task.dueDate}</strong><br><span style="color: #ff6b4a; font-weight: bold;">⚡ You will receive <strong>0 POINTS</strong> for late submission!</span>`;
        } else {
            lateWarning.style.display = 'none';
        }
        confirmationModal.style.display = 'flex';
    }

    function closeConfirmationModal() {
        confirmationModal.style.display = 'none';
        pendingCompletionTask = null;
        confirmSubmit.textContent = 'SUBMIT TASK';
        confirmSubmit.disabled = false;
    }

    function validateSubmissionForm() {
        let isValid = true;
        if (!submissionTitle.value.trim()) {
            titleError.style.display = 'block';
            submissionTitle.style.borderColor = '#ef4444';
            isValid = false;
        } else {
            titleError.style.display = 'none';
            submissionTitle.style.borderColor = '#cbd5e1';
        }
        if (!submissionDescription.value.trim()) {
            descriptionError.style.display = 'block';
            submissionDescription.style.borderColor = '#ef4444';
            isValid = false;
        } else {
            descriptionError.style.display = 'none';
            submissionDescription.style.borderColor = '#cbd5e1';
        }
        return isValid;
    }

    function confirmTaskSubmit() {
        if (!pendingCompletionTask) return;
        if (!validateSubmissionForm()) return;
        
        confirmSubmit.disabled = true;
        confirmSubmit.textContent = 'Submitting...';

        const formData = new FormData();
        if (fileInput.files[0]) {
            formData.append('file', fileInput.files[0]);
        }
        formData.append('title', submissionTitle.value.trim());
        formData.append('description', submissionDescription.value.trim());
        formData.append('late', pendingCompletionTask.isLate ? 'true' : 'false');

        // PATH CHANGED TO USE BASE_URL
        fetch(`${BASE_URL}/api/tasks/${pendingCompletionTask.id}/complete`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
        })
        .then(async (res) => {
            const response = await res.json();
            if (res.ok) {
                const pointsAwarded = response.data?.pointsAwarded || 0;
                const fileName = fileInput.files[0]?.name || 'No file';
                
                const taskIndex = tasksData.tasks.findIndex(t => t.id === pendingCompletionTask.id);
                if (taskIndex !== -1) {
                    tasksData.tasks[taskIndex].status = 'completed';
                    tasksData.tasks[taskIndex].points = pointsAwarded;
                    tasksData.stats.completed = (tasksData.stats.completed || 0) + 1;
                    tasksData.stats.pending = Math.max(0, (tasksData.stats.pending || 0) - 1);
                    tasksData.stats.earnedPoints = (tasksData.stats.earnedPoints || 0) + pointsAwarded;
                    updateTasksUI(tasksData);
                    updateStats(tasksData);
                }
                
                showBigSuccessNotification(pendingCompletionTask.title, fileName, pointsAwarded, pendingCompletionTask.isLate);
                closeConfirmationModal();
                setTimeout(() => { loadTasksData(); }, 1500);
            } else {
                alert(`Submission failed: ${response.message || 'Unknown error'}`);
            }
        })
        .catch((err) => {
            alert('Network error. Please try again.');
        })
        .finally(() => {
            confirmSubmit.disabled = false;
            confirmSubmit.textContent = 'SUBMIT TASK';
        });
    }

    function openTaskDetails(taskId) {
        const task = tasksData.tasks.find(t => t.id === taskId);
        if (task) {
            document.getElementById('modalTaskTitle').textContent = task.title;
            document.getElementById('modalDueDate').textContent = task.dueDate;
            document.getElementById('modalPriority').textContent = task.priority.toUpperCase();
            document.getElementById('modalPoints').textContent = `${task.points} Points`;
            document.getElementById('modalDescription').innerHTML = formatDescription(task.rawDescription);
            taskModal.style.display = 'block';
        }
    }
    
    function formatDescription(text) {
        if (!text) return '<em>No description provided</em>';
        let html = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
        html = html.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
        return html;
    }

    function isTaskUrgent(dueDateTime) {
        if (!dueDateTime) return false;
        const now = new Date();
        const diffTime = dueDateTime - now;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        return diffDays <= 3;
    }

    function showBigSuccessNotification(taskTitle, fileName, points, isLate = false) {
        const notification = document.createElement('div');
        notification.style.cssText = `position: fixed; top: 20px; right: 20px; background: ${isLate ? '#fff3cd' : '#d4edda'}; border: 2px solid ${isLate ? '#ffc107' : '#28a745'}; border-radius: 10px; padding: 20px; min-width: 300px; z-index: 9999; animation: slideIn 0.3s ease-out;`;
        
        notification.innerHTML = `
            <div style="font-weight: bold; font-size: 18px;">${isLate ? '⚠️ Task Submitted (Late)' : '✅ Task Submitted Successfully!'}</div>
            <div style="margin: 10px 0;"><strong>${taskTitle}</strong><br>File: ${fileName}</div>
            <div style="background: #fff; padding: 10px; border-radius: 5px;">
                <strong style="color: ${isLate ? '#dc3545' : '#28a745'}; font-size: 20px;">+${points} POINTS</strong>
            </div>
        `;
        document.body.appendChild(notification);
        setTimeout(() => { notification.remove(); }, 5000);
    }

    console.log('✅ Tasks page loaded successfully!');
});