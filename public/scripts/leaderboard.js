document.addEventListener('DOMContentLoaded', async () => {
    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    await loadLeaderboardData();
    
    // Initialize event listeners
    initializeEventListeners();
    console.log('✅ Leaderboard page loaded successfully!');
});

// CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
// OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
const BASE_URL = 'http://localhost:4000';
const API_BASE_URL = `${BASE_URL}/api`;

let currentPeriod = 'monthly'; // Default to monthly view

function initializeEventListeners() {
    const backButton = document.querySelector('.back-btn');
    
    if (backButton) {
        // Back button animation
        backButton.addEventListener('click', (e) => {
            e.preventDefault();
            
            backButton.style.transform = 'translateY(2px)';
            backButton.style.boxShadow = '0 2px 0 var(--button-bottom), 0 4px 8px var(--button-shadow)';
            
            setTimeout(() => {
                window.history.back();
            }, 150);
        });
    }
}

// Load leaderboard data function
async function loadLeaderboardData() {
    const loadingElement = document.getElementById('loading');
    const leaderboardContent = document.getElementById('leaderboardContent');
    const errorState = document.getElementById('errorState');
    
    try {
        // Show loading, hide other states
        showElement(loadingElement);
        hideElement(leaderboardContent);
        hideElement(errorState);
        
        const token = localStorage.getItem('token');
        if (!token) {
            console.error('No auth token found');
            throw new Error('Please log in to view the leaderboard');
        }
        
        console.log('[SEARCH] Fetching leaderboard from:', `${API_BASE_URL}/leaderboard?period=${currentPeriod}`);
        
        const response = await fetch(`${API_BASE_URL}/leaderboard?period=${currentPeriod}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        console.log('[SIGNAL] Response status:', response.status);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('❌ API Error:', errorData);
            throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('✅ Leaderboard data received:', data);
        
        if (data.success) {
            updateLeaderboardUI(data.leaderboard);
            updateHeaderStats(data.userStats);
            
            // Show leaderboard content
            hideElement(loadingElement);
            showElement(leaderboardContent);
        } else {
            throw new Error(data.error || 'Failed to load leaderboard');
        }
    } catch (error) {
        console.error('[BOOM] Error loading leaderboard:', error);
        
        // Show error state
        hideElement(loadingElement);
        hideElement(leaderboardContent);
        showElement(errorState);
        
        const errorMessage = document.getElementById('errorMessage');
        if (errorMessage) {
            errorMessage.textContent = error.message || 'Please try again later';
        }
    }
}

// Helper functions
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

// Update header stats
function updateHeaderStats(stats) {
    const rankNumber = document.querySelector('.rank-number');
    const pointsNumber = document.querySelector('.points-number');
    const periodValue = document.querySelector('.period-value');
    
    if (rankNumber) {
        rankNumber.textContent = stats.rank > 0 ? `#${stats.rank}` : 'N/A';
    }
    
    if (pointsNumber) {
        pointsNumber.textContent = stats.points.toLocaleString();
    }
    
    if (periodValue) {
        const now = new Date();
        const monthYear = now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        periodValue.textContent = currentPeriod === 'monthly' ? monthYear : 'All Time';
    }
    
    console.log('User stats updated:', stats);
}

// Update leaderboard UI
function updateLeaderboardUI(data) {
    const leaderboardList = document.getElementById('leaderboardList');
    if (!leaderboardList) return;
    
    leaderboardList.innerHTML = '';
    
    if (!data || data.length === 0) {
        leaderboardList.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #aaaaaa;">
                <div style="font-size: 24px; margin-bottom: 10px;"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></div>
                <div>No leaderboard data available</div>
            </div>
        `;
        return;
    }
    
    data.forEach(employee => {
        const leaderboardItem = createLeaderboardItem(employee);
        leaderboardList.appendChild(leaderboardItem);
    });
}

// Create leaderboard item
function createLeaderboardItem(employee) {
    const itemDiv = document.createElement('div');
    itemDiv.className = `leaderboard-item ${employee.isCurrentUser ? 'current-user' : ''}`;
    
    const rankClass = getRankClass(employee.rank);
    
    itemDiv.innerHTML = `
        <div class="rank-position ${rankClass}">
            ${employee.rank}
        </div>
        <div class="user-info">
            <div class="user-name">${employee.name}</div>
            <div class="user-department">${employee.department || 'No Department'}</div>
        </div>
        <div class="user-points">
            ${employee.points.toLocaleString()} PTS
        </div>
    `;
    
    return itemDiv;
}

// Get rank styling class
function getRankClass(rank) {
    switch(rank) {
        case 1: return 'rank-1';
        case 2: return 'rank-2';
        case 3: return 'rank-3';
        default: return 'rank-other';
    }
}