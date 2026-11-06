import { Platform } from 'react-native';

export const getAppWebUrl = (): string => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // Both iOS Simulator and Android Emulator (with `adb reverse`)
    // map http://localhost:3000 as a Secure Context for Privy!
    return 'http://localhost:3000';
  }
  return (
    process.env.EXPO_PUBLIC_WEB_URL || 'https://your-production-domain.com'
  );
};

export const getAppApiUrl = (): string => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    return 'http://localhost:4000/api';
  }
  return (
    process.env.EXPO_PUBLIC_API_URL || 'https://api.your-production-domain.com'
  );
};
