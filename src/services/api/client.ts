import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CONFIG } from '../../config/constant';

export const apiClient = axios.create({
  baseURL: CONFIG.API_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request Interceptor: Sync runtime baseURL, inject JWT Bearer Token & handle FormData
apiClient.interceptors.request.use(
  async config => {
    config.baseURL = CONFIG.API_URL;

    try {
      const token = await AsyncStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Let React Native's native networking stack set multipart/form-data + boundary for FormData
      if (config.data instanceof FormData) {
        delete config.headers['Content-Type'];
      }
    } catch (error) {
      console.error('Error preparing request headers:', error);
    }
    return config;
  },
  error => Promise.reject(error),
);

// Response Interceptor: Handle global errors and token lifecycle
apiClient.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
    }
    return Promise.reject(error);
  },
);
