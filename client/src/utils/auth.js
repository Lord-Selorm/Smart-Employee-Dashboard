// Get token from local storage
export const getToken = () => {
  return localStorage.getItem('token');
};

// Set token in local storage
export const setToken = (token) => {
  localStorage.setItem('token', token);
};

// Remove token from local storage
export const removeToken = () => {
  localStorage.removeItem('token');
};

// Check if user is authenticated
export const isAuthenticated = () => {
  return !!getToken();
};

// Get user role from token
export const getUserRole = () => {
  const token = getToken();
  if (!token) return null;
  
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64));
    return payload.role || null;
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};

// Check if user has required role
export const hasRole = (requiredRole) => {
  const userRole = getUserRole();
  if (!userRole) return false;
  
  // If admin, always return true
  if (userRole === 'admin') return true;
  
  // Check if user has the required role
  return userRole === requiredRole;
};

// Check if user has any of the required roles
export const hasAnyRole = (requiredRoles = []) => {
  const userRole = getUserRole();
  if (!userRole) return false;
  
  // If admin, always return true
  if (userRole === 'admin') return true;
  
  // Check if user has any of the required roles
  return requiredRoles.includes(userRole);
};

// Format date to display
export const formatDate = (dateString) => {
  if (!dateString) return '';
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(undefined, options);
};

// Format time to display
export const formatTime = (timeString) => {
  if (!timeString) return '';
  return new Date(`2000-01-01T${timeString}`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// Format date and time to display
export const formatDateTime = (dateTimeString) => {
  if (!dateTimeString) return '';
  const options = { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  };
  return new Date(dateTimeString).toLocaleDateString(undefined, options);
};
