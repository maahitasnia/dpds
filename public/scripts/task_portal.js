document.addEventListener('DOMContentLoaded', () => {
    // CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
    // OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
    const BASE_URL = 'http://localhost:4000';

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    const tasksList = document.getElementById('tasksList');
    const backButton = document.querySelector('.back-btn');
    const confirmationModal = document.getElementById('confirmationModal');
    const fileInput = document.getElementById('taskFileUpload');
    const fileUploadArea = document.getElementById('fileUploadArea');
    const selectedFile = document.getElementById('selectedFile');
    const cancelSubmit = document.getElementById('cancelSubmit');
    const confirmSubmit = document.getElementById('confirmSubmit');
    const loadingElement = document.getElementById('loading');
    const taskContent = document.getElementById('taskContent');
    const successNotification = document.getElementById('successNotification');
    const successMessage = document.getElementById('successMessage');
    const noTasksMessage = document.getElementById('noTasks');
    const taskStats = {
        totalCount: document.getElementById('totalCount'),
        pendingCount: document.getElementById('pendingCount'),
        completedCount: document.getElementById('completedCount')
    };

    let tasksData = null;
    let pendingCompletionTask = null;

    // Load tasks data
    loadTasksData();

    // File upload functionality
    if (fileInput) fileInput.addEventListener('change', handleFileSelect);
    if (fileUploadArea) fileUploadArea.addEventListener('click', () => fileInput.click());

    // Modal functionality
    if (cancelSubmit) cancelSubmit.addEventListener('click', closeConfirmationModal);
    if (confirmSubmit) confirmSubmit.addEventListener('click', confirmTaskSubmit);

    window.addEventListener('click', (e) => {
        if (e.target === confirmationModal) {
            closeConfirmationModal();
        }
    });

    // Close success notification
    window.closeSuccessNotification = function() {
        if (successNotification) successNotification.classList.remove('show');
    };

    // Load tasks data function
    async function loadTasksData() {
        try {
            // Show loading, hide content
            showElement(loadingElement);
            hideElement(taskContent);

            const token = localStorage.getItem('token');
            
            if (!token) {
                console.warn('No auth token found, using demo data');
                tasksData = getDemoTasksData();
                renderUI(tasksData);
                return;
            }
            
            console.log('[SEARCH] Fetching PROJECT tasks from API...');
            
            const response = await fetch(`${BASE_URL}/api/tasks/project`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            console.log('✅ Tasks received:', data.tasks?.length || 0);
            
            // Transform ClickUp response to frontend format
            tasksData = {
                tasks: (data.tasks || []).map(task => ({
                    id: task.id,
                    title: task.name,
                    description: task.description || 'No description provided',
                    status: (task.status?.status === 'complete' || task.status?.status === 'closed') ? 'completed' : 'pending'
                }))
            };
            
            renderUI(tasksData);
            
        } catch (error) {
            console.error('[X] Error loading tasks:', error);
            console.log('[BOX] Falling back to demo data');
            tasksData = getDemoTasksData();
            renderUI(tasksData);
        }
    }

    // Helper to dry up the loading sequence
    function renderUI(data) {
        updateTasksUI(data);
        updateTaskStats(data);
        hideElement(loadingElement);
        showElement(taskContent);
    }

    // Helper functions for showing/hiding elements
    function showElement(element) {
        if (element) element.style.display = 'block';
    }

    function hideElement(element) {
        if (element) element.style.display = 'none';
    }

    // Demo tasks data - Fallback if API fails
    function getDemoTasksData() {
        return {
            tasks: [
                {
                    id: 1,
                    title: "CREATE CLIENT PRESENTATION SLIDES",
                    description: "Prepare slides for quarterly business review with Client XYZ.",
                    status: "pending"
                },
                {
                    id: 2,
                    title: "MARKET RESEARCH ANALYSIS",
                    description: "Research current market trends in the consulting industry.",
                    status: "pending"
                }
            ]
        };
    }

    // Update task stats
    function updateTaskStats(data) {
        const { tasks } = data;
        const total = tasks.length;
        const pending = tasks.filter(task => task.status === 'pending').length;
        const completed = tasks.filter(task => task.status === 'completed').length;
        
        if (taskStats.totalCount) taskStats.totalCount.textContent = total;
        if (taskStats.pendingCount) taskStats.pendingCount.textContent = pending;
        if (taskStats.completedCount) taskStats.completedCount.textContent = completed;
    }

    // Update tasks UI
    function updateTasksUI(data) {
        const { tasks } = data;
        if (!tasksList) return;
        
        tasksList.innerHTML = '';
        
        if (tasks.length === 0) {
            showElement(noTasksMessage);
            return;
        }
        
        hideElement(noTasksMessage);
        
        tasks.forEach(task => {
            const taskElement = createTaskElement(task);
            tasksList.appendChild(taskElement);
        });
    }

    // Create task element
    function createTaskElement(task) {
        const taskDiv = document.createElement('div');
        const statusClass = task.status === 'completed' ? 'completed' : 'pending';
        
        taskDiv.className = `task-item ${statusClass}`;
        taskDiv.setAttribute('data-task-id', task.id);
        taskDiv.setAttribute('data-status', task.status);
        
        taskDiv.innerHTML = `
            <div class="task-header">
                <div class="task-title">${task.title}</div>
                <div class="task-status ${task.status === 'completed' ? 'completed' : 'pending'}">
                    ${task.status === 'completed' ? 'COMPLETED' : 'PENDING'}
                </div>
            </div>
            <div class="task-description">${task.description}</div>
            ${task.status !== 'completed' ? `
                <div class="task-actions">
                    <button class="btn btn-primary" onclick="showSubmitModal('${task.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg> Submit Task
                    </button>
                </div>
            ` : ''}
        `;
        
        return taskDiv;
    }

    // Handle file selection
    function handleFileSelect() {
        const file = this.files[0];
        if (!file) return;
        
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (file.size > maxSize) {
            alert('File size exceeds 10MB limit.');
            this.value = '';
            return;
        }
        
        const fileSize = (file.size / 1024 / 1024).toFixed(2);
        selectedFile.innerHTML = `
            <div class="file-info">
                <div class="file-icon">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
                </div>
                <div class="file-details">
                    <div class="file-name">${file.name}</div>
                    <div class="file-size">${fileSize} MB</div>
                </div>
                <button class="remove-file" onclick="removeSelectedFile()">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                </button>
            </div>
        `;
        selectedFile.classList.add('show');
    }

    window.removeSelectedFile = function() {
        if (fileInput) fileInput.value = '';
        if (selectedFile) {
            selectedFile.classList.remove('show');
            selectedFile.innerHTML = '';
        }
    };

    window.showSubmitModal = function(taskId) {
        const task = tasksData.tasks.find(t => t.id == taskId);
        if (!task || task.status === 'completed') return;
        
        pendingCompletionTask = task;
        removeSelectedFile();
        if (confirmationModal) confirmationModal.style.display = 'block';
    };

    function closeConfirmationModal() {
        if (confirmationModal) confirmationModal.style.display = 'none';
        pendingCompletionTask = null;
        removeSelectedFile();
        
        const submissionTitle = document.getElementById('submissionTitle');
        const submissionDescription = document.getElementById('submissionDescription');
        if (submissionTitle) submissionTitle.value = '';
        if (submissionDescription) submissionDescription.value = '';
    }

    window.closeConfirmationModal = closeConfirmationModal;

    async function confirmTaskSubmit() {
        if (!pendingCompletionTask) return;
        
        const task = pendingCompletionTask;
        const file = fileInput.files[0];
        const submissionTitle = document.getElementById('submissionTitle');
        const submissionDescription = document.getElementById('submissionDescription');
        
        if (!file || !submissionTitle.value.trim() || !submissionDescription.value.trim()) {
            alert('Please fill in all fields and attach a file.');
            return;
        }
        
        confirmSubmit.textContent = 'Submitting...';
        confirmSubmit.disabled = true;
        
        try {
            const token = localStorage.getItem('token');
            const formData = new FormData();
            formData.append('file', file);
            formData.append('title', submissionTitle.value.trim());
            formData.append('description', submissionDescription.value.trim());
            
            const response = await fetch(`${BASE_URL}/api/tasks/${task.id}/complete`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
            
            task.status = 'completed';
            renderUI(tasksData);
            
            closeConfirmationModal();
            showSuccessNotification(task.title, file.name);
            
            setTimeout(loadTasksData, 2000);
            
        } catch (error) {
            console.error('❌ Error submitting task:', error);
            alert(`Failed to submit task: ${error.message}`);
        } finally {
            confirmSubmit.textContent = 'Submit Task';
            confirmSubmit.disabled = false;
        }
    }

    function showSuccessNotification(taskTitle, fileName) {
        if (!successNotification) return;
        successMessage.textContent = `"${taskTitle}" submitted with file: ${fileName}`;
        successNotification.classList.add('show');
        setTimeout(() => successNotification.classList.remove('show'), 5000);
    }

    console.log('✅ Task Portal loaded successfully!');
});