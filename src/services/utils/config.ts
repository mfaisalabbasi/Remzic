import { CONFIG } from '../../config/constant';

export const getAppWebUrl = (): string => {
  return CONFIG.FRONTEND_URL;
};

export const getAppApiUrl = (): string => {
  return CONFIG.API_URL;
};

export const getAppSocketUrl = (): string => {
  return CONFIG.SOCKET_URL || CONFIG.API_URL.replace(/\/api$/, '');
};
