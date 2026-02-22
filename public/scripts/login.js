document.addEventListener('DOMContentLoaded', () => {
    // CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
    // OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
    const BASE_URL = 'http://localhost:4000';

    const loginButton = document.querySelector('.login-btn');
    const employeeIdInput = document.getElementById('employeeId');
    const passwordInput = document.getElementById('password');

    console.log('✅ login.js loaded successfully!'); // Debug line

    // NEW: Real login function
    async function handleLogin() {
        const employeeId = employeeIdInput.value.trim();
        const password = passwordInput.value;
        
        console.log('[FORM] Input values:', { employeeId, password }); // Debug line
        
        try {
            // Using BASE_URL for the fetch request
            const response = await fetch(`${BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ employeeId, password })
            });

            if (!response.ok) {
                throw new Error('Invalid employee ID or password');
            }

            const data = await response.json();
            
            console.log('✅ Login successful!', data.user); // Debug line
            
            // Save token and user data
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            // NEW: Redirect based on role from backend
            if (data.user.role === 'REGULAR') {
                console.log('[ARROW] Redirecting regular employee to employee_window.html...');
                window.location.href = '../pages/employee_window.html';
            } else if (data.user.role === 'PROJECT') {
                console.log('[ARROW] Redirecting project employee to employee_portal.html...');
                window.location.href = '../pages/employee_portal.html';
            } else {
                // Fallback for any other roles
                console.log('[ARROW] Redirecting to default employee window...');
                window.location.href = '../pages/employee_window.html';
            }
            
        } catch (error) {
            console.log('❌ Login failed:', error.message);
            alert('❌ ' + error.message);
            passwordInput.value = '';
            passwordInput.focus();
        }
    }

    // Update the click event to use REAL login
    loginButton.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('[BUTTON] Login button clicked!'); // Debug line
        handleLogin(); // Call the REAL login function
    });

    // Keep all your existing hover effects and styling
    loginButton.addEventListener('mouseenter', () => {
        loginButton.style.transform = 'translateY(-2px)';
        loginButton.style.boxShadow = '0 8px 0 var(--button-bottom), 0 12px 20px var(--button-shadow)';
    });

    loginButton.addEventListener('mouseleave', () => {
        loginButton.style.transform = 'translateY(0)';
        loginButton.style.boxShadow = '0 6px 0 var(--button-bottom), 0 8px 16px var(--button-shadow)';
    });

    // Keyboard accessibility
    loginButton.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            loginButton.click();
        }
    });

    // focus styles
    loginButton.addEventListener('focus', () => {
        loginButton.style.transform = 'translateY(-2px)';
        loginButton.style.boxShadow = '0 8px 0 var(--button-bottom), 0 12px 20px var(--button-shadow)';
    });

    loginButton.addEventListener('blur', () => {
        loginButton.style.transform = 'translateY(0)';
        loginButton.style.boxShadow = '0 6px 0 var(--button-bottom), 0 8px 16px var(--button-shadow)';
    });

    // Enter key to submit form
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            loginButton.click();
        }
    });
});