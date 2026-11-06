import { Platform } from 'react-native';

export const CONFIG = {
  API_URL:
    process.env.EXPO_PUBLIC_API_URL ||
    (Platform.OS === 'android'
      ? 'http://10.0.2.2:4000/api'
      : 'http://localhost:4000/api'),
  FRONTEND_URL:
    // process.env.EXPO_PUBLIC_FRONTEND_URL ||
    Platform.OS === 'android'
      ? 'http://localhost:3000'
      : 'http://localhost:3000',
  STABLECOIN_ADDRESS:
    process.env.EXPO_PUBLIC_STABLECOIN_ADDRESS ||
    '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  MARKETPLACE_ADDRESS:
    process.env.EXPO_PUBLIC_MARKETPLACE_ADDRESS ||
    '0xA51c1fc2f0D1a1b8494Ed1FE312d7C3a78Ed91c0',
  TARGET_CHAIN_ID: Number(process.env.EXPO_PUBLIC_TARGET_CHAIN_ID) || 31337,
};
