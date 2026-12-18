import { api } from '../../services/lib/axios';

export type BackendUser = {
  id: string;
  email: string;
  phone: string;
  role: 'INVESTOR' | 'PARTNER' | 'ADMIN';
  walletAddress?: string;
  isVerified?: boolean;
};

export type AuthLoginResponse = {
  user: BackendUser;
  accessToken: string;
  message: string;
};

export const login = async (data: { email: string; password: string }) => {
  const res = await api.post<AuthLoginResponse>('/auth/login', data);
  return res.data;
};

export const registerWithKyc = async (formData: FormData) => {
  // Axios automatically appends the correct multipart boundary headers for FormData
  const res = await api.post('/users/register-with-kyc', formData);
  return res.data;
};

export const provisionWallet = async () => {
  const res = await api.post('/auth/provision-wallet', {});
  return res.data;
};

export const requestPasswordReset = async (email: string) => {
  const res = await api.post('/users/forgot-password', { email });
  return res.data;
};

export const resetPasswordWithToken = async (data: {
  email: string;
  token: string;
  newPassword: string;
}) => {
  const res = await api.post('/users/reset-password', data);
  return res.data;
};
