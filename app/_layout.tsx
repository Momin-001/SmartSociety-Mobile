import { Stack, useRouter, useSegments } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { NotificationsProvider } from '../src/contexts/NotificationsContext';
import { Colors } from '../src/theme';

// Lets in-app Safari / ASWebAuthenticationSession hand off custom-scheme return URLs after Stripe.
WebBrowser.maybeCompleteAuthSession();

let isSplashHidden = false;

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore error if it's already hidden or not applicable (e.g. returning from deep link via WebBrowser)
});

function RootLayoutNav() {
  const { isAuthenticated, isLoading, isApproved, hasCompletedOnboarding } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Ensure the native splash always goes away, even if auth loading is slow.
    if (!isSplashHidden) {
      SplashScreen.hideAsync()
        .catch(() => {/* already hidden */ })
        .finally(() => { isSplashHidden = true; });
    }

    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding = segments[0] === '(onboarding)';
    const inTabs = segments[0] === '(tabs)';

    if (!hasCompletedOnboarding && !inOnboarding) {
      router.replace('/(onboarding)');
    } else if (!isAuthenticated && !inAuthGroup && !inOnboarding) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && !isApproved && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && isApproved && (inAuthGroup || inOnboarding)) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, isApproved, hasCompletedOnboarding, segments]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = (response.notification.request.content.data?.route as string | undefined) ?? '';
      if (route === '/(tabs)/bills' || route === '/(tabs)/announcements') {
        router.push(route as any);
        return;
      }
      router.push('/(pages)/notifications');
    });

    return () => subscription.remove();
  }, [router]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background.primary },
        }}
      >
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(pages)" />

      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NotificationsProvider>
          <RootLayoutNav />
        </NotificationsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}