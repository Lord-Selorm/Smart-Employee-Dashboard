import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance with base URL and headers
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to include the auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Handle specific status codes
      if (error.response.status === 401) {
        // Handle unauthorized access (e.g., redirect to login)
        localStorage.removeItem('token');
        window.location.href = '/auth/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (userId, userData) => api.put(`/auth/profile/${userId}`, userData),
  changePassword: (data) => api.post('/auth/change-password', data),
};

// Employees API
export const employeesAPI = {
  getEmployees: (params = {}) => api.get('/employees', { params }),
  getEmployee: (id) => api.get(`/employees/${id}`),
  createEmployee: (employeeData) => api.post('/employees', employeeData),
  updateEmployee: (id, employeeData) => api.put(`/employees/${id}`, employeeData),
  deleteEmployee: (id) => api.delete(`/employees/${id}`),
  getDepartments: () => api.get('/employees/departments'),
};

// Attendance API
export const attendanceAPI = {
  getAttendance: (params = {}) => api.get('/attendance', { params }),
  checkIn: () => api.post('/attendance/check-in'),
  checkOut: () => api.post('/attendance/check-out'),
  getEmployeeAttendance: (employeeId, params = {}) => 
    api.get(`/attendance/employee/${employeeId}`, { params }),
  updateAttendance: (id, data) => api.put(`/attendance/${id}`, data),
  getAttendanceStats: (params = {}) => api.get('/attendance/stats', { params }),
};

// Reports API
export const reportsAPI = {
  getAttendanceReport: (params = {}) => api.get('/reports/attendance', { params }),
  getEmployeeReport: (params = {}) => api.get('/reports/employees', { params }),
  getDepartmentReport: (params = {}) => api.get('/reports/departments', { params }),
  exportReport: (params = {}) => 
    api.get('/reports/export', { 
      params,
      responseType: 'blob',
    }),
};

// Upload API
export const uploadAPI = {
  uploadFile: (formData) => 
    api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }),
};

export default api;
