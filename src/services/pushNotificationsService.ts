import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const getProjectId = (): string | undefined => {
  const fromEas = Constants?.expoConfig?.extra?.eas?.projectId;
  if (typeof fromEas === 'string' && fromEas.length > 0) return fromEas;
  const fromLegacy = (Constants as any)?.easConfig?.projectId;
  return typeof fromLegacy === 'string' && fromLegacy.length > 0 ? fromLegacy : undefined;
};

export const requestNotificationPermission = async () => {
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return settings;
  }
  return Notifications.requestPermissionsAsync();
};

export const registerPushTokenForUser = async (userId: string): Promise<string | null> => {
  const permission = await requestNotificationPermission();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return null;
  }

  const projectId = getProjectId();
  if (!projectId) {
    console.warn('Missing EAS projectId. Cannot get Expo push token.');
    return null;
  }

  const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
  const expoPushToken = tokenResponse.data;

  await setDoc(
    doc(db, 'users', userId),
    {
      expoPushToken,
      pushTokenUpdatedAt: new Date(),
    },
    { merge: true }
  );

  return expoPushToken;
};
