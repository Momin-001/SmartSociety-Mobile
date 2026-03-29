import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { announcementsService } from '../../src/services/announcementsService';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../src/theme';
import { Announcement } from '../../src/types/announcement.types';

type AnnouncementsSection = 'bulletins' | 'events';

export default function AnnouncementsScreen() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [activeSection, setActiveSection] = useState<AnnouncementsSection>('bulletins');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const bulletins = announcements.filter((a) => a.type === 'announcement');
  const events = announcements.filter((a) => a.type === 'event');

  const fetchAnnouncements = async () => {
    try {
      const data = await announcementsService.getAllAnnouncements();
      setAnnouncements(data);
    } catch (error) {
      console.error('Failed to load announcements:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnnouncements().finally(() => setRefreshing(false));
  };

  const formatDate = (date?: Date) => {
    if (!date) return 'N/A';

    // Handle Firestore Timestamp to Date conversion if needed
    let d = date;
    if (typeof (date as any).toDate === 'function') {
      d = (date as any).toDate();
    } else if (typeof date === 'string' || typeof date === 'number') {
      d = new Date(date);
    }

    if (!(d instanceof Date) || isNaN(d.getTime())) return 'N/A';

    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getConfigForType = (type: 'announcement' | 'event') => {
    if (type === 'event') {
      return {
        gradient: ['#F3E8FF', '#E9D5FF'], // Purple tones
        color: '#9333EA',
        icon: 'calendar' as const,
        label: 'Event'
      };
    }
    // Default announcement
    return {
      gradient: ['#DBEAFE', '#BFDBFE'], // Blue tones
      color: '#2563EB',
      icon: 'megaphone' as const,
      label: 'Announcement'
    };
  };

  const renderAnnouncementCard = (item: Announcement, index: number) => {
    const config = getConfigForType(item.type);

    return (
      <Animated.View key={item.id} entering={FadeInDown.delay(index * 80).duration(600)}>
        <View style={styles.card}>
          <LinearGradient
            colors={['#FFFFFF', '#F9FAFB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardGradient}
          >
            <View style={[styles.cardAccent, { backgroundColor: config.color }]} />

            <View style={styles.cardHeader}>
              <LinearGradient
                colors={[config.color + '25', config.color + '15']}
                style={styles.iconContainer}
              >
                <Ionicons name={config.icon} size={24} color={config.color} />
              </LinearGradient>
              <View style={styles.cardHeaderText}>
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                </View>
                <View style={[styles.typeBadge, { backgroundColor: config.gradient[0], borderColor: config.color }]}>
                  <Text style={[styles.typeText, { color: config.color }]}>
                    {config.label.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.cardDescription}>{item.description}</Text>

            {/* Display event specific details if applicable */}
            {item.type === 'event' && (item.date || item.time) && (
              <View style={styles.eventDetailsBox}>
                <View style={styles.eventDetailRow}>
                  <Ionicons name="calendar-outline" size={16} color={Colors.text.secondary} />
                  <Text style={styles.eventDetailText}>{formatDate(item.date)}</Text>
                </View>
                {item.time && (
                  <View style={[styles.eventDetailRow, { marginLeft: Spacing.md }]}>
                    <Ionicons name="time-outline" size={16} color={Colors.text.secondary} />
                    <Text style={styles.eventDetailText}>{item.time}</Text>
                  </View>
                )}
              </View>
            )}

            {/* Optional Image */}
            {item.imageUrl && (
              <Image source={{ uri: item.imageUrl }} style={styles.cardImage} resizeMode="cover" />
            )}

            <View style={styles.cardFooter}>
              <View style={styles.authorContainer}>
                <Ionicons name="person-circle-outline" size={16} color={Colors.text.tertiary} />
                <Text style={styles.authorText}>By {item.createdBy || 'Admin'}</Text>
              </View>
              <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
            </View>
          </LinearGradient>
        </View>
      </Animated.View>
    );
  };

  const renderEmpty = () => {
    const isBulletins = activeSection === 'bulletins';
    return (
      <View style={styles.emptyContainer}>
        <LinearGradient
          colors={isBulletins ? ['#ECFDF5', '#D1FAE5'] : ['#F3E8FF', '#EDE9FE']}
          style={styles.emptyGradient}
        >
          <Ionicons
            name={isBulletins ? 'megaphone-outline' : 'calendar-outline'}
            size={80}
            color={isBulletins ? Colors.primary[500] : '#9333EA'}
          />
        </LinearGradient>
        <Text style={styles.emptyTitle}>
          No {isBulletins ? 'Bulletins' : 'Events'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {isBulletins
            ? 'There are no bulletin announcements right now. Pull to refresh or check the Events tab.'
            : 'There are no scheduled events right now. Pull to refresh or check Bulletins.'}
        </Text>
        <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
          <Text style={styles.refreshButtonText}>Refresh</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#10B981', '#059669', '#047857']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />

        <SafeAreaView edges={['top']}>
          <Animated.View entering={FadeInUp.duration(600)} style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Notice Board</Text>
              <Text style={styles.headerSubtitle}>Latest announcements and events</Text>
            </View>
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>

      <Animated.View entering={FadeInDown.duration(600)} style={styles.tabsContainer}>
        <LinearGradient colors={['#FFFFFF', '#F9FAFB']} style={styles.tabsGradient}>
          <TouchableOpacity
            style={[styles.tab, activeSection === 'bulletins' && styles.tabActive]}
            onPress={() => setActiveSection('bulletins')}
            activeOpacity={0.85}
          >
            {activeSection === 'bulletins' && (
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Ionicons
              name="megaphone"
              size={18}
              color={activeSection === 'bulletins' ? Colors.text.inverse : Colors.text.secondary}
              style={styles.tabIcon}
            />
            <Text style={[styles.tabText, activeSection === 'bulletins' && styles.tabTextActive]}>
              Bulletins ({bulletins.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeSection === 'events' && styles.tabActive]}
            onPress={() => setActiveSection('events')}
            activeOpacity={0.85}
          >
            {activeSection === 'events' && (
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Ionicons
              name="calendar"
              size={18}
              color={activeSection === 'events' ? Colors.text.inverse : Colors.text.secondary}
              style={styles.tabIcon}
            />
            <Text style={[styles.tabText, activeSection === 'events' && styles.tabTextActive]}>
              Events ({events.length})
            </Text>
          </TouchableOpacity>
        </LinearGradient>
      </Animated.View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary[500]}
            colors={[Colors.primary[500]]}
          />
        }
      >
        {loading && !refreshing ? (
          <ActivityIndicator size="large" color={Colors.primary[500]} style={{ marginTop: 40 }} />
        ) : activeSection === 'bulletins' ? (
          bulletins.length > 0 ? (
            bulletins.map((item, index) => renderAnnouncementCard(item, index))
          ) : (
            renderEmpty()
          )
        ) : events.length > 0 ? (
          events.map((item, index) => renderAnnouncementCard(item, index))
        ) : (
          renderEmpty()
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFB',
  },
  headerGradient: {
    paddingBottom: Spacing.xxl,
    position: 'relative',
    overflow: 'hidden',
  },
  headerCircle1: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    top: -60,
    right: -40,
  },
  headerCircle2: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    bottom: -20,
    left: -30,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    zIndex: 1,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text.inverse,
    fontWeight: '800',
    marginBottom: 4,
  },
  headerSubtitle: {
    ...Typography.body2,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  tabsContainer: {
    marginHorizontal: Spacing.xl,
    marginTop: -Spacing.lg,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    ...Shadows.large,
  },
  tabsGradient: {
    flexDirection: 'row',
    padding: Spacing.xs,
    gap: Spacing.xs,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  tabActive: {},
  tabIcon: {
    marginRight: 6,
    zIndex: 1,
  },
  tabText: {
    ...Typography.body2,
    fontWeight: '700',
    color: Colors.text.secondary,
    zIndex: 1,
  },
  tabTextActive: {
    color: Colors.text.inverse,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 40,
  },
  card: {
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.medium,
  },
  cardGradient: {
    padding: Spacing.lg,
    position: 'relative',
  },
  cardAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
  },
  cardTitle: {
    ...Typography.body1,
    fontWeight: '800',
    color: Colors.text.primary,
    flex: 1,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1.5,
  },
  typeText: {
    ...Typography.caption,
    fontWeight: '800',
    fontSize: 10,
  },
  cardDescription: {
    ...Typography.body2,
    color: Colors.text.secondary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  eventDetailsBox: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  eventDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventDetailText: {
    ...Typography.body2,
    color: Colors.text.primary,
    fontWeight: '600',
    marginLeft: 6,
  },
  cardImage: {
    width: '100%',
    height: 180,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    backgroundColor: Colors.neutral[200],
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
  },
  authorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorText: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    fontWeight: '500',
    marginLeft: 4,
  },
  dateText: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl * 2,
  },
  emptyGradient: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.medium,
  },
  emptyTitle: {
    ...Typography.h4,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    fontWeight: '700',
  },
  emptySubtitle: {
    ...Typography.body2,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  refreshButton: {
    backgroundColor: Colors.primary[600],
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    ...Shadows.medium,
  },
  refreshButtonText: {
    color: Colors.text.inverse,
    fontWeight: '700',
  }
});