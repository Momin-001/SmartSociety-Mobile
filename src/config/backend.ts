import Constants from 'expo-constants';
import { Platform } from 'react-native';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

const getExpoDevHost = (): string | null => {
  const constantsAny = Constants as any;
  const hostUri =
    constantsAny?.expoConfig?.hostUri
    || constantsAny?.manifest2?.extra?.expoClient?.hostUri
    || constantsAny?.manifest?.debuggerHost
    || null;

  if (!hostUri || typeof hostUri !== 'string') return null;
  return hostUri.split(':')[0] || null;
};

export const resolveBackendBaseUrl = (rawBaseUrl?: string): string | null => {
  if (!rawBaseUrl) return null;

  try {
    const url = new URL(rawBaseUrl);
    const isLocalHost = LOCAL_HOSTS.has(url.hostname);

    if (Platform.OS !== 'web' && isLocalHost) {
      const devHost = getExpoDevHost();
      if (devHost) {
        url.hostname = devHost;
      } else if (Platform.OS === 'android') {
        // Android emulator cannot access localhost from app runtime.
        url.hostname = '10.0.2.2';
      }
    }

    return url.toString().replace(/\/$/, '');
  } catch {
    return rawBaseUrl.replace(/\/$/, '');
  }
};
