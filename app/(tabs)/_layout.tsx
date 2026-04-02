// app/(tabs)/_layout.tsx
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing } from '../../src/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const tabPaddingTop = Spacing.sm;
  // Keep tab content above Android nav bar / gesture area and iOS home indicator
  const tabPaddingBottom = Math.max(
    insets.bottom,
    Platform.OS === 'ios' ? 20 : Spacing.md
  );
  const tabContentHeight = Platform.OS === 'ios' ? 52 : 54;
  const tabBarHeight = tabContentHeight + tabPaddingTop + tabPaddingBottom;

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.primary[500],
          tabBarInactiveTintColor: Colors.neutral[400],
          tabBarStyle: {
            backgroundColor: Colors.background.primary,
            borderTopWidth: 1,
            borderTopColor: Colors.border.light,
            height: tabBarHeight,
            paddingBottom: tabPaddingBottom,
            paddingTop: tabPaddingTop,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.06,
            shadowRadius: 8,
            elevation: 8,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="announcements"
          options={{
            title: 'Announcements',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="megaphone" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="complaints"
          options={{
            title: 'Complaints',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbox-ellipses" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="bills"
          options={{
            title: 'Bills',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="card" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="chatbot"
          options={{
            title: 'Chatbot',
            // Android: tab bar + keyboard often leaves the composer under the keyboard; hide bar while typing.
            tabBarHideOnKeyboard: Platform.OS === 'android',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbubbles" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person" size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </>
  );
}
