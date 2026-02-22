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
    
    const announcementsList = document.getElementById('announcementsList');
    const announcementModal = document.getElementById('announcementModal');
    const closeModal = document.getElementById('closeModal');
    const refreshBtn = document.getElementById('refreshBtn');
    const announcementCount = document.getElementById('announcementCount');

    // Loading/Error/Content elements
    const loadingElement = document.getElementById('announcementsLoading');
    const announcementsContent = document.getElementById('announcementsContent');
    const errorElement = document.getElementById('announcementsError');

    let announcementsData = [];
    const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

    // Load announcements data
    loadAnnouncementsData();

    // Set up auto-refresh
    setInterval(loadAnnouncementsData, REFRESH_INTERVAL);

    // Refresh button functionality
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            console.log('🔄 Manual refresh triggered');
            refreshBtn.disabled = true;
            
            try {
                // Clear cache on backend
                const token = localStorage.getItem('token');
                if (token) {
                    // UPDATED: Added BASE_URL
                    await fetch(`${BASE_URL}/api/announcements/clear-cache`, {
                        method: 'POST',
                        headers: { 
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                }
            } catch (error) {
                console.log('Could not clear cache:', error);
            }
            
            // Reload data
            await loadAnnouncementsData();
            refreshBtn.disabled = false;
        });
    }

    // Modal functionality
    if (closeModal) {
        closeModal.addEventListener('click', () => {
            announcementModal.style.display = 'none';
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === announcementModal) {
            announcementModal.style.display = 'none';
        }
    });

    // ============================
    // LOAD ANNOUNCEMENTS FROM API
    // ============================
    async function loadAnnouncementsData() {
        try {
            // Show loading, hide other states
            showElement(loadingElement);
            hideElement(announcementsContent);
            hideElement(errorElement);

            const token = localStorage.getItem('token');
            
            if (!token) {
                throw new Error('Please log in to view announcements');
            }

            console.log('📡 Fetching announcements from API...');
            
            // UPDATED: Added BASE_URL
            const response = await fetch(`${BASE_URL}/api/announcements/regular`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const apiData = await response.json();
            console.log('✅ Got data:', apiData.tasks?.length || 0, 'items');
            
            // Transform ClickUp data to announcement format
            announcementsData = transformClickUpData(apiData);
            
            // Update UI
            updateAnnouncementsUI(announcementsData);
            updateCounts();
            
            console.log('🎉 Announcements loaded successfully!');
            
            // Show content, hide loading
            hideElement(loadingElement);
            showElement(announcementsContent);
            
        } catch (error) {
            console.error('❌ Error loading announcements:', error);
            hideElement(loadingElement);
            showElement(errorElement);
            const errorMessage = document.getElementById('errorMessage');
            if (errorMessage) {
                errorMessage.textContent = error.message || 'Failed to load announcements';
            }
        }
    }

    // Helper functions for showing/hiding elements
    function showElement(element) {
        if (element) element.style.display = 'flex';
    }

    function hideElement(element) {
        if (element) element.style.display = 'none';
    }

    // ============================
    // TRANSFORM CLICKUP DATA
    // ============================
    function transformClickUpData(clickUpData) {
        const tasks = clickUpData.tasks || [];
        
        return tasks.map(task => ({
            id: task.id,
            title: task.name,
            content: task.description || task.text_content || 'No content provided',
            date: task.date_created ? new Date(parseInt(task.date_created)) : new Date(),
            status: task.status?.status || 'active',
            rawDate: task.date_created ? parseInt(task.date_created) : Date.now()
        }))
        .sort((a, b) => {
            // Sort by date (newest first)
            return b.rawDate - a.rawDate;
        });
    }

    // ============================
    // UPDATE UI
    // ============================
    function updateAnnouncementsUI(data) {
        if (!announcementsList) return;
        
        announcementsList.innerHTML = '';
        
        if (data.length === 0) {
            announcementsList.innerHTML = `
                <div class="no-announcements">
                    <p>No announcements to display</p>
                </div>
            `;
            return;
        }
        
        data.forEach(announcement => {
            const announcementElement = createAnnouncementElement(announcement);
            announcementsList.appendChild(announcementElement);
        });
    }

    // ============================
    // CREATE ANNOUNCEMENT ELEMENT
    // ============================
    function createAnnouncementElement(announcement) {
        const announcementDiv = document.createElement('div');
        announcementDiv.className = 'announcement-item';
        
        // Show preview (first 150 characters)
        let previewText = announcement.content || 'No content provided';
        previewText = previewText.length > 150 
            ? previewText.substring(0, 150) + '...' 
            : previewText;
        
        announcementDiv.innerHTML = `
            <div class="announcement-title">${escapeHtml(announcement.title)}</div>
            <div class="announcement-content">${escapeHtml(previewText)}</div>
            <div class="announcement-meta">
                ${formatDate(announcement.date)}
            </div>
        `;
        
        // Add click event to show full announcement
        announcementDiv.addEventListener('click', () => {
            showFullAnnouncement(announcement);
        });
        
        return announcementDiv;
    }

    // ============================
    // SHOW FULL ANNOUNCEMENT
    // ============================
    function showFullAnnouncement(announcement) {
        const modalTitle = document.getElementById('modalAnnouncementTitle');
        const modalDate = document.getElementById('modalDate');
        const modalContent = document.getElementById('modalContent');
        
        if (modalTitle) modalTitle.textContent = announcement.title;
        if (modalDate) modalDate.textContent = formatDate(announcement.date);
        if (modalContent) modalContent.innerHTML = formatContent(announcement.content);
        
        if (announcementModal) {
            announcementModal.style.display = 'block';
        }
    }

    function updateCounts() {
        const total = announcementsData.length;
        
        if (announcementCount) {
            announcementCount.textContent = total;
        }
    }

    // ============================
    // UTILITY FUNCTIONS
    // ============================
    function formatDate(date) {
        if (!(date instanceof Date) || isNaN(date)) {
            date = new Date();
        }
        
        const options = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return date.toLocaleDateString(undefined, options);
    }

    function formatContent(text) {
        if (!text) return '<em>No content provided</em>';
        
        // Escape HTML first
        let safeText = escapeHtml(text);
        
        // Format markdown-style content
        let html = safeText
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
            
        // Format links
        html = html.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
        
        return html;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    console.log('✅ Announcements page loaded successfully!');
});