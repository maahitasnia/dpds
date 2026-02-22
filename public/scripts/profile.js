// Enhanced profile.js with loading states and better error handling
document.addEventListener('DOMContentLoaded', async () => {
    // CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
    // OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
    const BASE_URL = 'http://localhost:4000';
    window.API_BASE_URL = BASE_URL; // Making it accessible to helper functions if needed

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    await loadProfileData();
    
    // Initialize event listeners
    initializeEventListeners();
    console.log('✅ Profile page loaded successfully!');
});

async function loadProfileData() {
    const loadingElement = document.getElementById('loading');
    const profileContent = document.getElementById('profileContent');
    const errorState = document.getElementById('errorState');
    const baseUrl = window.API_BASE_URL || 'http://localhost:4000';

    try {
        // Show loading, hide other states
        showElement(loadingElement);
        hideElement(profileContent);
        hideElement(errorState);

        // Check if user is authenticated
        const token = localStorage.getItem('token');
        
        if (!token) {
            window.location.href = '/login.html';
            return;
        }

        const response = await fetch(`${baseUrl}/api/me`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch user data: ${response.status}`);
        }

        const userData = await response.json();
        console.log('User data received:', userData);

        // Update profile page with real user data
        updateProfileWithUserData(userData);

        // Show profile content
        hideElement(loadingElement);
        showElement(profileContent);

    } catch (error) {
        console.error('Error loading user profile:', error);
        hideElement(loadingElement);
        showElement(errorState);
        showErrorMessage('Failed to load profile data. Please try again.');
    }
}

function initializeEventListeners() {
    const backButton = document.querySelector('.back-btn');
    const statCards = document.querySelectorAll('.stat-card');
    const retryButton = document.querySelector('.retry-btn');

    // Back button animation and functionality
    if (backButton) {
        backButton.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Smooth click effect
            backButton.style.transform = 'translateY(2px)';
            backButton.style.boxShadow = '0 2px 0 var(--button-bottom), 0 4px 8px var(--button-shadow)';
            
            // Navigate back after animation
            setTimeout(() => {
                window.history.back();
            }, 150);
        });
    }

    // Retry button functionality
    if (retryButton) {
        retryButton.addEventListener('click', loadProfileData);
    }

    // Stat cards hover effects
    statCards.forEach(card => {
        card.addEventListener('mouseenter', () => {
            card.style.transform = 'translateY(-2px)';
            card.style.boxShadow = '0 4px 12px rgba(0,0,0,0.4)';
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = 'translateY(0)';
            card.style.boxShadow = 'none';
        });
    });
}

function updateProfileWithUserData(userData) {
    if (!userData || !userData.user) {
        console.warn('No user data available');
        return;
    }

    const user = userData.user;

    // Update profile header
    setElementText('employeeName', user.name);
    setElementText('employeePosition', user.position);
    setElementText('employeeDepartment', user.department);

    // Update personal information
    setElementText('fullName', user.name);
    setElementText('position', user.position);
    setElementText('department', user.department);
    setElementText('employeeId', user.employeeId || 'EMP-0000-000');
    setElementText('joinDate', formatDate(user.joinDate));
    setElementText('email', user.email);

    // Update achievements/stats if available
    if (userData.stats) {
        updateAchievementsWithUserStats(userData.stats);
    }
}

function updateAchievementsWithUserStats(stats) {
    setElementText('pointsEarned', stats.pointsEarned ? stats.pointsEarned.toLocaleString() : '0');
    setElementText('totalTasks', stats.totalTasks || '0');
    setElementText('onTimeTasks', stats.onTimeTasks || '0');
    setElementText('timeWithCompany', stats.timeWithCompany || '-');
}

// Helper functions
function setElementText(elementId, text) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = text || '-';
    }
}

function showElement(element) {
    if (element) {
        element.style.display = 'block';
    }
}

function hideElement(element) {
    if (element) {
        element.style.display = 'none';
    }
}

function formatDate(dateString) {
    if (!dateString) return '-';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    } catch (error) {
        return dateString; // Return original string if parsing fails
    }
}

function showErrorMessage(message) {
    // Create error message element
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #cc3d4a;
        color: white;
        padding: 10px 15px;
        border-radius: 5px;
        font-family: "VT323", monospace;
        font-size: 16px;
        z-index: 1000;
        border: 2px solid #ff6b4a;
    `;
    errorDiv.textContent = message;
    
    document.body.appendChild(errorDiv);
    
    // Remove error message after 5 seconds
    setTimeout(() => {
        if (errorDiv.parentNode) {
            errorDiv.parentNode.removeChild(errorDiv);
        }
    }, 5000);
}