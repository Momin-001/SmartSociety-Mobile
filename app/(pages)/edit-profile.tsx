import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { residentsService } from '../../src/services/residentsService';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../src/theme';
import { useAuth } from '../../src/contexts/AuthContext';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [phone, setPhone] = useState(user?.phone || '');
  const [houseNumber, setHouseNumber] = useState(user?.houseNumber || '');
  const [flatNumber, setFlatNumber] = useState(user?.flatNumber || '');
  const [block, setBlock] = useState(user?.block || '');
  const [floor, setFloor] = useState(user?.floor || '');

  const isValid = useMemo(() => {
    return phone.trim().length >= 10 && houseNumber.trim().length > 0;
  }, [phone, houseNumber]);

  const handleSave = async () => {
    if (!user?.uid) {
      Alert.alert('Error', 'Unable to identify current resident.');
      return;
    }

    if (!isValid) {
      Alert.alert('Validation', 'Please provide a valid phone and house number.');
      return;
    }

    setIsSaving(true);
    try {
      await residentsService.updateResidentProfile(user.uid, {
        phone: phone.trim(),
        houseNumber: houseNumber.trim(),
        flatNumber: flatNumber.trim(),
        block: block.trim(),
        floor: floor.trim(),
      });

      Alert.alert('Profile Updated', 'Your profile was updated successfully.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={22} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <View style={styles.headerBtn} />
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Input label="Full Name" value={user?.fullName || ''} editable={false} icon="person-outline" />
            <Input label="Email" value={user?.email || ''} editable={false} icon="mail-outline" />
            <Input
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              icon="call-outline"
              placeholder="Enter phone number"
            />
            <Input
              label="House Number"
              value={houseNumber}
              onChangeText={setHouseNumber}
              icon="home-outline"
              placeholder="Enter house number"
            />
            <Input
              label="Flat Number"
              value={flatNumber}
              onChangeText={setFlatNumber}
              icon="grid-outline"
              placeholder="Optional"
            />
            <Input
              label="Block"
              value={block}
              onChangeText={setBlock}
              icon="business-outline"
              placeholder="Optional"
            />
            <Input
              label="Floor"
              value={floor}
              onChangeText={setFloor}
              icon="layers-outline"
              placeholder="Optional"
            />
          </View>

          <Button title="Save Changes" onPress={handleSave} isLoading={isSaving} disabled={!isValid} fullWidth />
        </ScrollView>
      </KeyboardAvoidingView>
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
    borderRadius: BorderRadius.md,
  },
  headerTitle: {
    ...Typography.h4,
    color: Colors.text.primary,
    fontWeight: '800',
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.background.primary,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    ...Shadows.small,
  },
});
