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
    
    const noticeList = document.getElementById('noticeList');
    const noticeModal = document.getElementById('noticeModal');
    const closeModal = document.getElementById('closeModal');
    const loadingElement = document.getElementById('loading');
    const noticeContent = document.getElementById('noticeContent');
    const noNotices = document.getElementById('noNotices');

    let noticesData = []; // Store notices globally

    // Load notice data
    loadNoticeData();

    // Modal functionality
    if (closeModal) {
        closeModal.addEventListener('click', () => {
            noticeModal.style.display = 'none';
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === noticeModal) {
            noticeModal.style.display = 'none';
        }
    });

    // Load employee name
    loadEmployeeName();

    // Header scroll effect
    setupHeaderScroll();

    // Load notice data function
    async function loadNoticeData() {
        try {
            // Show loading, hide content
            showElement(loadingElement);
            hideElement(noticeContent);

            // Try to fetch real data from backend
            noticesData = await fetchNoticesFromAPI();
            updateNoticeUI(noticesData);

            // Hide loading, show content
            hideElement(loadingElement);
            showElement(noticeContent);
        } catch (error) {
            console.error('[X] Failed to load notices from API:', error);
            console.log('[BOX] Using demo data as fallback');
            noticesData = getDemoNoticeData();
            updateNoticeUI(noticesData);

            // Hide loading, show content
            hideElement(loadingElement);
            showElement(noticeContent);
        }
    }

    // Helper functions for showing/hiding elements
    function showElement(element) {
        if (element) {
            element.style.display = '';
        }
    }

    function hideElement(element) {
        if (element) {
            element.style.display = 'none';
        }
    }

    // Load employee name
    function loadEmployeeName() {
        const token = localStorage.getItem('token');
        if (token) {
            fetch(`${BASE_URL}/api/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                if (data && data.user) {
                    const nameElement = document.getElementById('employeeName');
                    if (nameElement) nameElement.textContent = data.user.name || 'Employee';
                }
            })
            .catch(err => console.log('Could not load user name'));
        }
    }

    // Setup header scroll effect
    function setupHeaderScroll() {
        window.addEventListener('scroll', () => {
            const header = document.querySelector('.main-header');
            if (header) {
                if (window.scrollY > 10) {
                    header.classList.add('scrolled');
                } else {
                    header.classList.remove('scrolled');
                }
            }
        });
    }

    // Fetch notices from backend API
    async function fetchNoticesFromAPI() {
        const token = localStorage.getItem('token');
        
        if (!token) {
            console.log('⚠️ No token found, using demo data');
            throw new Error('No authentication token');
        }

        console.log('[REFRESH] Fetching project notices from API...');
        
        const response = await fetch(`${BASE_URL}/api/announcements/project`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        console.log(`✅ Received ${data.tasks?.length || 0} notices from API`);

        // Transform ClickUp data to frontend format
        const transformedNotices = data.tasks?.map(task => ({
            id: task.id,
            title: task.name,
            content: task.description || 'No content available',
            date: task.date_created ? new Date(parseInt(task.date_created)).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
        })) || [];

        return transformedNotices;
    }

    // Demo notice data - FALLBACK ONLY
    function getDemoNoticeData() {
        return [
            {
                id: 1,
                title: "System Maintenance Tonight",
                content: "IMPORTANT SYSTEM MAINTENANCE NOTICE\n\nOur systems will undergo critical maintenance tonight...",
                date: "2024-12-20"
            },
            {
                id: 2,
                title: "New Project Submission Guidelines",
                content: "UPDATED PROJECT SUBMISSION GUIDELINES\n\nWe have updated our project submission requirements...",
                date: "2024-12-18"
            }
            // ... (rest of your demo data)
        ];
    }

    // Update notice UI
    function updateNoticeUI(data) {
        if (!noticeList) return;
        noticeList.innerHTML = '';
        
        if (data.length === 0) {
            showElement(noNotices);
            return;
        }
        
        hideElement(noNotices);
        
        data.forEach((notice, index) => {
            const noticeElement = createNoticeElement(notice, index);
            noticeList.appendChild(noticeElement);
        });
    }

    // Create notice element
    function createNoticeElement(notice, index) {
        const noticeDiv = document.createElement('div');
        noticeDiv.className = 'notice-item';
        
        const previewText = notice.content.length > 180 
            ? notice.content.substring(0, 180) + '...' 
            : notice.content;
        
        noticeDiv.innerHTML = `
            <div class="notice-header">
                <div class="notice-title">${notice.title}</div>
                <div class="notice-date">${formatDate(notice.date)}</div>
            </div>
            <div class="notice-content">${previewText}</div>
        `;
        
        noticeDiv.addEventListener('click', () => {
            showFullNotice(notice);
        });
        
        return noticeDiv;
    }

    // Show full notice in modal
    function showFullNotice(notice) {
        const titleEl = document.getElementById('modalNoticeTitle');
        const dateEl = document.getElementById('modalDate');
        const contentEl = document.getElementById('modalContent');
        
        if (titleEl) titleEl.textContent = notice.title;
        if (dateEl) dateEl.textContent = formatDate(notice.date);
        if (contentEl) contentEl.textContent = notice.content;
        
        if (noticeModal) noticeModal.style.display = 'block';
    }

    // Utility functions
    function formatDate(dateString) {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    }

    console.log('✅ Notice page loaded successfully!');
});