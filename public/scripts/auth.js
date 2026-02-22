/**
 * Centralized Authentication Utility
 * Handles authentication checks, logout, and user session management
 */

// MASTER URL SWITCH - Change this only when hosting
const BASE_URL = 'http://localhost:4000';

// Check if user is authenticated
function checkAuth() {
  console.log('[AUTH] Checking authentication...');
  const token = localStorage.getItem('token');
  console.log('[AUTH] Token exists:', !!token);
  
  if (!token) {
    console.log('[AUTH] No token found - redirecting to login');
    // No token found - redirect to login
    const currentPath = window.location.pathname;
    console.log('[AUTH] Current path:', currentPath);
    
    let loginPath;
    
    // Determine correct path based on current location
    if (currentPath.includes('/employee/') || currentPath.includes('/project_employee/')) {
      // Pages in subfolders: /pages/employee/*.html or /pages/project_employee/*.html
      loginPath = '../login.html';
    } else if (currentPath.endsWith('employee_window.html') || currentPath.endsWith('employee_portal.html')) {
      // Pages in root pages folder: /pages/employee_window.html, /pages/employee_portal.html
      loginPath = 'login.html';
    } else {
      // Default fallback
      loginPath = '../login.html';
    }
    
    console.log('[AUTH] Calculated login path:', loginPath);
    window.location.href = loginPath;
    return false;
  }
  
  console.log('[AUTH] Authentication check passed');
  return true;
}

// Load and display user name in header
async function loadUserName(elementId = 'headerEmployeeName') {
  console.log('[AUTH] loadUserName called with elementId:', elementId);
  const token = localStorage.getItem('token');
  
  if (!token) {
    console.log('[AUTH] No token found, skipping name load');
    return;
  }
  
  console.log('[AUTH] Token found, fetching user data from API...');
  
  try {
    // UPDATED: Added BASE_URL to the fetch call
    const response = await fetch(`${BASE_URL}/api/me`, {
      headers: { 
        'Authorization': `Bearer ${token}` 
      }
    });
    
    console.log('[AUTH] API response status:', response.status);
    
    if (!response.ok) {
      console.log('[AUTH] API response not OK');
      // Token is invalid - logout
      if (response.status === 401 || response.status === 403) {
        console.log('[AUTH] Unauthorized - logging out');
        handleLogout();
        return;
      }
      throw new Error('Failed to load user data');
    }
    
    const data = await response.json();
    console.log('[AUTH] API response data:', data);
    
    if (data && data.user) {
      console.log('[AUTH] User data found:', data.user);
      const nameElement = document.getElementById(elementId);
      console.log('[AUTH] Name element found:', !!nameElement);
      
      if (nameElement) {
        const userName = data.user.name || 'User';
        console.log('[AUTH] Setting name to:', userName);
        nameElement.textContent = userName;
        console.log('[AUTH] Name element text content after setting:', nameElement.textContent);
      } else {
        console.error('[AUTH] ERROR: Element with id "' + elementId + '" not found in DOM!');
      }
    } else {
      console.error('[AUTH] ERROR: No user data in API response');
    }
  } catch (error) {
    console.error('[AUTH] Error loading user name:', error);
    // Don't logout on network errors, just show default
    const nameElement = document.getElementById(elementId);
    if (nameElement) {
      console.log('[AUTH] Setting fallback name "User"');
      nameElement.textContent = 'User';
    }
  }
}

// Handle logout
function handleLogout() {
  console.log('[AUTH] Logging out...');
  // Clear all authentication data
  localStorage.clear();
  sessionStorage.clear();
  
  // Clear any cookies (if used)
  document.cookie.split(";").forEach(function(c) { 
    document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); 
  });
  
  console.log('[AUTH] Session cleared, redirecting to login');
  // Redirect to login page - determine correct path based on current location
  const currentPath = window.location.pathname;
  console.log('[AUTH] Current path:', currentPath);
  
  let loginPath;
  
  // Determine correct path based on current location
  if (currentPath.includes('/employee/') || currentPath.includes('/project_employee/')) {
    // Pages in subfolders: /pages/employee/*.html or /pages/project_employee/*.html
    loginPath = '../login.html';
  } else if (currentPath.endsWith('employee_window.html') || currentPath.endsWith('employee_portal.html')) {
    // Pages in root pages folder: /pages/employee_window.html, /pages/employee_portal.html
    loginPath = 'login.html';
  } else {
    // Default fallback
    loginPath = '../login.html';
  }
  
  console.log('[AUTH] Calculated login path:', loginPath);
  window.location.href = loginPath;
}

// Setup logout button
function setupLogoutButton(buttonId = 'logoutBtn') {
  console.log('[AUTH] Setting up logout button with id:', buttonId);
  const logoutBtn = document.getElementById(buttonId);
  console.log('[AUTH] Logout button found:', !!logoutBtn);
  
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      console.log('[AUTH] Logout button clicked');
      
      if (confirm('Are you sure you want to log out?')) {
        handleLogout();
      }
    });
  }
}

// Initialize authentication on page load
function initAuth(options = {}) {
  console.log('[AUTH] ========================================');
  console.log('[AUTH] initAuth called with options:', options);
  
  const {
    nameElementId = 'headerEmployeeName',
    logoutButtonId = 'logoutBtn',
    skipAuthCheck = false
  } = options;
  
  console.log('[AUTH] Configuration:');
  console.log('[AUTH]   - nameElementId:', nameElementId);
  console.log('[AUTH]   - logoutButtonId:', logoutButtonId);
  console.log('[AUTH]   - skipAuthCheck:', skipAuthCheck);
  
  // Check authentication (unless skipped)
  if (!skipAuthCheck) {
    if (!checkAuth()) {
      console.log('[AUTH] Auth check failed, stopping initialization');
      return; // Will redirect to login
    }
  }
  
  // Load user name
  console.log('[AUTH] Calling loadUserName...');
  loadUserName(nameElementId);
  
  // Setup logout button
  console.log('[AUTH] Setting up logout button...');
  setupLogoutButton(logoutButtonId);
  
  // Setup header scroll effect
  console.log('[AUTH] Setting up scroll effect...');
  window.addEventListener('scroll', () => {
    const header = document.querySelector('.main-header');
    if (header && window.scrollY > 10) {
      header.classList.add('scrolled');
    } else if (header) {
      header.classList.remove('scrolled');
    }
  });
  
  console.log('[AUTH] Initialization complete');
  console.log('[AUTH] ========================================');
}

// Make functions available globally
console.log('[AUTH] Attaching functions to window object...');
window.checkAuth = checkAuth;
window.loadUserName = loadUserName;
window.handleLogout = handleLogout;
window.setupLogoutButton = setupLogoutButton;
window.initAuth = initAuth;
console.log('[AUTH] Functions attached successfully');
console.log('[AUTH] window.initAuth type:', typeof window.initAuth);