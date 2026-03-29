import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { residentsService } from '../../src/services/residentsService';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../src/theme';
import { User } from '../../src/types/user.types';

export default function ResidentDirectoryScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [residents, setResidents] = useState<User[]>([]);

  const loadResidents = async () => {
    try {
      const list = await residentsService.getAllResidents();
      setResidents(list);
    } catch (error) {
      Alert.alert('Error', 'Failed to load residents.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadResidents();
  }, []);

  const filteredResidents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return residents;
    return residents.filter((resident) =>
      resident.fullName.toLowerCase().includes(query)
      || resident.houseNumber.toLowerCase().includes(query)
      || (resident.flatNumber || '').toLowerCase().includes(query)
      || (resident.block || '').toLowerCase().includes(query)
    );
  }, [residents, search]);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={22} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Resident Directory</Text>
          <View style={styles.headerBtn} />
        </View>
      </SafeAreaView>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={20} color={Colors.text.tertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, house, flat, or block"
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={Colors.text.tertiary}
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary[600]} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={filteredResidents}
          keyExtractor={(item) => item.uid}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadResidents();
              }}
              tintColor={Colors.primary[500]}
            />
          )}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(item.fullName?.[0] || 'R').toUpperCase()}</Text>
                </View>
                <View style={styles.userMain}>
                  <Text style={styles.name}>{item.fullName}</Text>
                  <Text style={styles.meta}>House {item.houseNumber || 'N/A'}</Text>
                </View>
                <View style={[styles.statusPill, item.isActive ? styles.activePill : styles.inactivePill]}>
                  <Text style={[styles.statusText, item.isActive ? styles.activeText : styles.inactiveText]}>
                    {item.isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
              <Text style={styles.detail}>Email: {item.email || 'N/A'}</Text>
              <Text style={styles.detail}>Phone: {item.phone || 'N/A'}</Text>
              <Text style={styles.detail}>Flat: {item.flatNumber || 'N/A'} | Block: {item.block || 'N/A'} | Floor: {item.floor || 'N/A'}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>No residents found.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
  },
  safeArea: {
    backgroundColor: Colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...Typography.h4,
    color: Colors.text.primary,
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: Spacing.lg,
    gap: Spacing.sm,
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    ...Shadows.small,
  },
  searchInput: {
    flex: 1,
    ...Typography.body2,
    color: Colors.text.primary,
    paddingVertical: Spacing.md,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    ...Shadows.small,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...Typography.body1,
    fontWeight: '800',
    color: Colors.primary[700],
  },
  userMain: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  name: {
    ...Typography.body1,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  meta: {
    ...Typography.caption,
    color: Colors.text.secondary,
  },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  activePill: {
    backgroundColor: '#DCFCE7',
  },
  inactivePill: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    ...Typography.caption,
    fontWeight: '800',
  },
  activeText: {
    color: '#166534',
  },
  inactiveText: {
    color: '#B91C1C',
  },
  detail: {
    ...Typography.body2,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  emptyText: {
    ...Typography.body1,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});
