import axios from 'axios';
import { CONFIG } from '../../config/constant';

export const api = axios.create({
  baseURL: CONFIG.API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});
