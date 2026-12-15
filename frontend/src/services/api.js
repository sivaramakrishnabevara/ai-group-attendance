import axios from 'axios';

// =====================================
// API CONFIGURATION
// =====================================

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// =====================================
// REQUEST INTERCEPTOR - JWT TOKEN
// =====================================

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Allow browser to set multipart boundary
    if (config.data instanceof FormData) {
      config.headers.delete('Content-Type');
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);

// =====================================
// RESPONSE INTERCEPTOR
// =====================================

api.interceptors.response.use(
  (response) => {
    return response;
  },

  (error) => {
    if (error.response) {
      const status = error.response.status;

      // Unauthorized or expired token
      if (status === 401) {
        if (!window.location.pathname.includes('/login')) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');

          window.location.href = '/login?expired=true';
        }
      }

      // Forbidden access
      if (status === 403) {
        console.error('Access denied');
      }

      // Server error
      if (status >= 500) {
        console.error('Backend server error');
      }
    } else if (error.code === 'ECONNABORTED') {
      console.error('API request timed out');
    } else if (error.request) {
      console.error('Unable to connect to backend server');
    }

    return Promise.reject(error);
  }
);

// =====================================
// EXPORT API INSTANCE
// =====================================

export default api;