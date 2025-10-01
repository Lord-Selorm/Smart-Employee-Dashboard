// DOM Elements
const navLinks = document.querySelectorAll('.nav-links li');
const contentSections = document.querySelectorAll('.content-section');
const themeToggle = document.getElementById('themeToggle');
const modal = document.getElementById('modal');
const closeModalBtn = document.querySelector('.close-btn');
const modalContent = document.getElementById('modalContent');
const checkInBtn = document.getElementById('checkInBtn');
const checkOutBtn = document.getElementById('checkOutBtn');
const requestLeaveBtn = document.getElementById('requestLeaveBtn');
const addEmployeeBtn = document.getElementById('addEmployeeBtn');

// API Base URL
const API_URL = 'http://localhost:5000/api';

// Current user (will be populated after login)
let currentUser = null;

// Helper function to make authenticated API requests
async function apiRequest(url, options = {}) {
    const token = localStorage.getItem('token');
    
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };
    
    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }
    
    try {
        const response = await fetch(`${API_URL}${url}`, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...(options.headers || {})
            }
        });
        
        // Handle 401 Unauthorized
        if (response.status === 401) {
            // Clear invalid token
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            // Redirect to login
            window.location.href = '/login.html';
            return null;
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'Something went wrong');
        }
        
        return data;
    } catch (error) {
        console.error('API request failed:', error);
        throw error;
    }
}

// Initialize current user from localStorage
function initCurrentUser() {
    const userData = localStorage.getItem('user');
    if (userData) {
        currentUser = JSON.parse(userData);
        updateUIForUser();
    }
}

// Update UI based on user role and authentication
function updateUIForUser() {
    // Update user profile in sidebar
    const userProfile = document.querySelector('.user-profile');
    if (userProfile && currentUser) {
        const userName = userProfile.querySelector('.user-name');
        const userRole = userProfile.querySelector('.user-role');
        const userAvatar = userProfile.querySelector('img');
        
        if (userName) userName.textContent = currentUser.name || 'User';
        if (userRole) userRole.textContent = currentUser.role || 'Employee';
        if (userAvatar) {
            userAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name || 'User')}&background=random`;
        }
    }
    
    // Show/hide admin features based on role
    const adminOnlyElements = document.querySelectorAll('.admin-only');
    adminOnlyElements.forEach(el => {
        el.style.display = (currentUser && currentUser.role === 'admin') ? 'block' : 'none';
    });
}

// Initialize the app
async function init() {
    // Check authentication first
    const isAuthenticated = await checkAuth();
    
    if (!isAuthenticated) {
        return; // Stop initialization if not authenticated
    }
    
    // Initialize current user
    initCurrentUser();
    
    // Set up event listeners
    setupEventListeners();
    
    // Set initial active section
    showSection('dashboard');
    
    // Load initial data
    loadDashboardData();
    
    // Set initial theme
    setTheme(localStorage.getItem('theme') || 'light');
}

// Set up event listeners
function setupEventListeners() {
    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const section = link.getAttribute('data-section');
            showSection(section);
        });
    });
    
    // Theme toggle
    themeToggle.addEventListener('click', toggleTheme);
    
    // Modal close
    closeModalBtn.addEventListener('click', closeModal);
    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // Quick action buttons
    checkInBtn?.addEventListener('click', () => handleCheckInOut('check-in'));
    checkOutBtn?.addEventListener('click', () => handleCheckInOut('check-out'));
    requestLeaveBtn?.addEventListener('click', () => showRequestLeaveForm());
    addEmployeeBtn?.addEventListener('click', () => showAddEmployeeForm());
    
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            // Clear authentication
            localStorage.removeItem('isAuthenticated');
            // Redirect to login page
            window.location.href = '/login.html';
        });
    }
}

// Show section based on navigation
function showSection(sectionId) {
    // Update active nav link
    navLinks.forEach(link => {
        if (link.getAttribute('data-section') === sectionId) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
    
    // Show corresponding section
    contentSections.forEach(section => {
        if (section.id === sectionId) {
            section.classList.add('active');
            
            // Load section-specific data
            if (sectionId === 'dashboard') {
                loadDashboardData();
            } else if (sectionId === 'attendance') {
                loadAttendanceData();
            } else if (sectionId === 'employees') {
                loadEmployeesData();
            } else if (sectionId === 'reports') {
                loadReportsData();
            }
        } else {
            section.classList.remove('active');
        }
    });
}

// Load dashboard data
async function loadDashboardData() {
    try {
        // In a real app, you would fetch this data from your API
        // For now, we'll use mock data
        const mockData = {
            totalEmployees: 24,
            presentToday: 18,
            lateToday: 3,
            absentToday: 3,
            recentActivities: [
                {
                    id: 1,
                    type: 'check-in',
                    title: 'John Doe checked in',
                    time: '9:05 AM',
                    date: 'Today'
                },
                {
                    id: 2,
                    type: 'check-out',
                    title: 'Jane Smith checked out',
                    time: '5:30 PM',
                    date: 'Today'
                },
                {
                    id: 3,
                    type: 'leave',
                    title: 'Mike Johnson requested leave',
                    time: '10:15 AM',
                    date: 'Today'
                },
                {
                    id: 4,
                    type: 'new',
                    title: 'New employee onboarded',
                    time: 'Yesterday',
                    date: 'Yesterday'
                }
            ]
        };
        
        // Update UI with data
        document.getElementById('totalEmployees').textContent = mockData.totalEmployees;
        document.getElementById('presentToday').textContent = mockData.presentToday;
        document.getElementById('lateToday').textContent = mockData.lateToday;
        document.getElementById('absentToday').textContent = mockData.absentToday;
        
        // Render recent activities
        const activityList = document.getElementById('recentActivity');
        if (activityList) {
            activityList.innerHTML = mockData.recentActivities.map(activity => `
                <div class="activity-item">
                    <div class="activity-icon">
                        <i class="fas fa-${getActivityIcon(activity.type)}"></i>
                    </div>
                    <div class="activity-details">
                        <h4>${activity.title}</h4>
                        <p>${activity.time} • ${activity.date}</p>
                    </div>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showNotification('Failed to load dashboard data', 'error');
    }
}

// Load attendance data
async function loadAttendanceData() {
    // In a real app, fetch from API
    const section = document.querySelector('#attendance .section-content');
    if (section) {
        section.innerHTML = `
            <div class="attendance-header">
                <h3>Attendance Records</h3>
                <button class="btn btn-primary" id="exportAttendance">
                    <i class="fas fa-download"></i> Export
                </button>
            </div>
            <div class="attendance-table">
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Employee</th>
                            <th>Check In</th>
                            <th>Check Out</th>
                            <th>Status</th>
                            <th>Hours</th>
                        </tr>
                    </thead>
                    <tbody id="attendanceTableBody">
                        <tr>
                            <td>2023-05-15</td>
                            <td>John Doe</td>
                            <td>09:05 AM</td>
                            <td>05:30 PM</td>
                            <td><span class="status-badge status-present">Present</span></td>
                            <td>8.5</td>
                        </tr>
                        <!-- More rows would be added here -->
                    </tbody>
                </table>
            </div>
        `;
    }
}

// Load employees data
async function loadEmployeesData() {
    // In a real app, fetch from API
    const section = document.querySelector('#employees .section-content');
    if (section) {
        section.innerHTML = `
            <div class="employees-header">
                <h3>Employee List</h3>
                <button class="btn btn-primary" id="addEmployee">
                    <i class="fas fa-plus"></i> Add Employee
                </button>
            </div>
            <div class="employees-grid">
                <!-- Employee cards would be added here -->
                <div class="loading">Loading employees...</div>
            </div>
        `;
    }
}

// Load reports data
async function loadReportsData() {
    // In a real app, fetch from API
    const section = document.querySelector('#reports .section-content');
    if (section) {
        section.innerHTML = `
            <div class="reports-container">
                <div class="report-card">
                    <h3>Attendance Report</h3>
                    <div class="chart-placeholder">
                        <p>Attendance chart will be displayed here</p>
                    </div>
                </div>
                <div class="report-card">
                    <h3>Leave Balance</h3>
                    <div class="chart-placeholder">
                        <p>Leave balance chart will be displayed here</p>
                    </div>
                </div>
            </div>
        `;
    }
}

// Handle check-in/check-out
async function handleCheckInOut(type) {
    try {
        // In a real app, this would call your API
        const now = new Date();
        const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        
        showNotification(`Successfully checked ${type === 'check-in' ? 'in' : 'out'} at ${timeString}`, 'success');
        
        // Update UI
        if (type === 'check-in') {
            checkInBtn.disabled = true;
            checkOutBtn.disabled = false;
        } else {
            checkInBtn.disabled = false;
            checkOutBtn.disabled = true;
        }
        
        // Reload dashboard data
        loadDashboardData();
    } catch (error) {
        console.error(`Error during check-${type}:`, error);
        showNotification(`Failed to check ${type === 'check-in' ? 'in' : 'out'}`, 'error');
    }
}

// Show request leave form in modal
function showRequestLeaveForm() {
    modalContent.innerHTML = `
        <h2>Request Leave</h2>
        <form id="leaveRequestForm">
            <div class="form-group">
                <label for="leaveType">Leave Type</label>
                <select id="leaveType" required>
                    <option value="">Select leave type</option>
                    <option value="sick">Sick Leave</option>
                    <option value="vacation">Vacation</option>
                    <option value="personal">Personal</option>
                </select>
            </div>
            <div class="form-group">
                <label for="startDate">Start Date</label>
                <input type="date" id="startDate" required>
            </div>
            <div class="form-group">
                <label for="endDate">End Date</label>
                <input type="date" id="endDate" required>
            </div>
            <div class="form-group">
                <label for="reason">Reason</label>
                <textarea id="reason" rows="4" required></textarea>
            </div>
            <div class="form-actions">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Submit Request</button>
            </div>
        </form>
    `;
    
    // Add form submission handler
    document.getElementById('leaveRequestForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        // In a real app, submit to API
        showNotification('Leave request submitted successfully', 'success');
        closeModal();
    });
    
    openModal();
}

// Show add employee form in modal
function showAddEmployeeForm() {
    modalContent.innerHTML = `
        <h2>Add New Employee</h2>
        <form id="addEmployeeForm">
            <div class="form-group">
                <label for="employeeName">Full Name</label>
                <input type="text" id="employeeName" required>
            </div>
            <div class="form-group">
                <label for="employeeEmail">Email</label>
                <input type="email" id="employeeEmail" required>
            </div>
            <div class="form-group">
                <label for="employeeRole">Role</label>
                <select id="employeeRole" required>
                    <option value="">Select role</option>
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Administrator</option>
                </select>
            </div>
            <div class="form-group">
                <label for="employeeDepartment">Department</label>
                <input type="text" id="employeeDepartment" required>
            </div>
            <div class="form-actions">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Add Employee</button>
            </div>
        </form>
    `;
    
    // Add form submission handler
    document.getElementById('addEmployeeForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        // In a real app, submit to API
        showNotification('Employee added successfully', 'success');
        closeModal();
        loadEmployeesData();
    });
    
    openModal();
}

// Theme functions
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    // Update theme toggle icon
    if (themeToggle) {
        themeToggle.innerHTML = theme === 'dark' 
            ? '<i class="fas fa-sun"></i>' 
            : '<i class="fas fa-moon"></i>';
    }
}

// Modal functions
function openModal() {
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
    modalContent.innerHTML = '';
}

// Helper functions
function getActivityIcon(type) {
    const icons = {
        'check-in': 'sign-in-alt',
        'check-out': 'sign-out-alt',
        'leave': 'calendar-minus',
        'new': 'user-plus'
    };
    return icons[type] || 'bell';
}

function showNotification(message, type = 'info') {
    // In a real app, you might use a more sophisticated notification system
    alert(`${type.toUpperCase()}: ${message}`);
}

async function checkAuth() {
    // Skip auth check for login page
    if (window.location.pathname.includes('login.html')) {
        // If already logged in, redirect to dashboard
        if (localStorage.getItem('token')) {
            window.location.href = '/';
            return false;
        }
        return true;
    }
    
    const token = localStorage.getItem('token');
    
    // No token, redirect to login
    if (!token) {
        window.location.href = '/login.html';
        return false;
    }
    
    // Verify token with server
    try {
        const data = await apiRequest('/auth/user');
        
        if (data && data.success) {
            // Update current user
            currentUser = data.user;
            localStorage.setItem('user', JSON.stringify(currentUser));
            return true;
        } else {
            throw new Error('Invalid user data');
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        // Clear invalid token
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // Redirect to login
        window.location.href = '/login.html';
        return false;
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
