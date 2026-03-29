import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotifications } from '../../src/contexts/NotificationsContext';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../src/theme';

const formatDateTime = (date: Date) =>
  date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, unreadCount, markAllAsRead, markAsRead } = useNotifications();

  useEffect(() => {
    markAllAsRead().catch(() => {});
  }, [markAllAsRead]);

  const headerSubtitle = useMemo(() => {
    if (unreadCount <= 0) return 'All caught up';
    return `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}`;
  }, [unreadCount]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#10B981', '#059669', '#047857']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
              <Ionicons name="chevron-back" size={22} color={Colors.text.inverse} />
            </TouchableOpacity>
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>Notifications</Text>
              <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
            </View>
            <TouchableOpacity onPress={markAllAsRead} style={styles.iconButton}>
              <Ionicons name="checkmark-done" size={20} color={Colors.text.inverse} />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, item.unread && styles.unreadCard]}
            activeOpacity={0.8}
            onPress={async () => {
              await markAsRead(item.id);
              router.push(item.route);
            }}
          >
            <View style={styles.cardRow}>
              <View style={styles.iconWrap}>
                <Ionicons
                  name={
                    item.type === 'bill'
                      ? 'card'
                      : item.type === 'event'
                        ? 'calendar'
                        : 'megaphone'
                  }
                  size={18}
                  color={Colors.primary[600]}
                />
              </View>
              <View style={styles.textWrap}>
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  {item.unread && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.cardBody}>{item.body}</Text>
                <Text style={styles.cardDate}>{formatDateTime(item.createdAt)}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="notifications-off-outline" size={64} color={Colors.neutral[300]} />
            <Text style={styles.emptyTitle}>No Notifications</Text>
            <Text style={styles.emptySubtitle}>New bills, events, and announcements will appear here.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFB' },
  headerGradient: { paddingBottom: Spacing.md },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  headerTextWrap: { flex: 1, marginHorizontal: Spacing.md },
  headerTitle: { ...Typography.h4, color: Colors.text.inverse, fontWeight: '800' },
  headerSubtitle: { ...Typography.caption, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  listContent: { padding: Spacing.lg, gap: Spacing.sm, flexGrow: 1 },
  card: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    ...Shadows.small,
  },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: Colors.primary[500] },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  textWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { ...Typography.body1, color: Colors.text.primary, fontWeight: '700', flex: 1 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    marginLeft: Spacing.sm,
  },
  cardBody: { ...Typography.body2, color: Colors.text.secondary, marginTop: 4 },
  cardDate: { ...Typography.caption, color: Colors.text.tertiary, marginTop: Spacing.xs },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: Spacing.xxxl },
  emptyTitle: { ...Typography.h4, color: Colors.text.primary, marginTop: Spacing.md },
  emptySubtitle: {
    ...Typography.body2,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
});
