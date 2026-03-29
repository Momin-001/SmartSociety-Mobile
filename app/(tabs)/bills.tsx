import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/contexts/AuthContext';
import { resolveBackendBaseUrl } from '../../src/config/backend';
import { billsService } from '../../src/services/billsService';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '../../src/theme';
import { Bill, BillStatus } from '../../src/types/bill.types';

export default function BillsScreen() {
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentRisk, setPaymentRisk] = useState<'high' | 'medium' | 'low'>('low');

  // Payment related state
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const fetchBills = async () => {
    if (!user?.uid) {
      setBills([]);
      setLoading(false);
      return;
    }

    try {
      const fetchedBills = await billsService.getUserBills(user.uid);
      setBills(fetchedBills);
      setPaymentRisk(billsService.getLatePaymentRisk(fetchedBills));
    } catch (error) {
      console.error('Failed to fetch bills:', error);
      Alert.alert('Error', 'Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, [user?.uid]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchBills().finally(() => setRefreshing(false));
  };

  const BACKEND_BASE_URL = resolveBackendBaseUrl(process.env.EXPO_PUBLIC_BACKEND_BASE_URL);
  // Temporary client-side Stripe key for testing only.
  const STRIPE_SECRET_KEY = process.env.EXPO_PUBLIC_STRIPE_SECRET_KEY
    || '';

  const handleStripePayment = async () => {
    if (!selectedBill || !user?.uid) return;
    setIsProcessingPayment(true);

    try {
      const deepLink = Linking.createURL('/bills');

      // Direct Stripe mode (testing only). Uses secret key on device.
      if (STRIPE_SECRET_KEY) {
        const formBody: string[] = [];
        const data = {
          success_url: deepLink,
          cancel_url: deepLink,
          'payment_method_types[0]': 'card',
          mode: 'payment',
          'line_items[0][price_data][currency]': 'usd',
          'line_items[0][price_data][product_data][name]': `${getTypeInfo(selectedBill.type).label} - ${selectedBill.userName}`,
          'line_items[0][price_data][unit_amount]': Math.round(selectedBill.amount * 100).toString(),
          'line_items[0][quantity]': '1',
        };

        for (const property in data) {
          const encodedKey = encodeURIComponent(property);
          const encodedValue = encodeURIComponent(data[property as keyof typeof data]);
          formBody.push(`${encodedKey}=${encodedValue}`);
        }

        const sessionResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
          },
          body: formBody.join('&'),
        });

        const session = await sessionResponse.json();
        if (!sessionResponse.ok || !session?.url) {
          Alert.alert('Payment Error', session?.error?.message || 'Unable to create checkout session.');
          return;
        }

        const result = await WebBrowser.openAuthSessionAsync(session.url, deepLink);
        if (result.type !== 'success') {
          Alert.alert('Payment Cancelled', 'You closed the payment window before completing payment.');
          return;
        }

        const verifyResponse = await fetch(`https://api.stripe.com/v1/checkout/sessions/${session.id}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
          },
        });
        const verifyData = await verifyResponse.json();

        if (verifyData?.payment_status === 'paid') {
          await billsService.updateBillStatus(selectedBill.id, 'paid');
          setBills((prev) => prev.map((b) => (
            b.id === selectedBill.id
              ? { ...b, status: 'paid' as BillStatus, paidAt: new Date() }
              : b
          )));
          Alert.alert('Payment Successful', 'Your bill has been marked as paid.');
        } else {
          Alert.alert('Payment Pending', 'Payment was not confirmed.');
        }
        return;
      }

      if (!BACKEND_BASE_URL) {
        Alert.alert(
          'Configuration Missing',
          'Set EXPO_PUBLIC_STRIPE_SECRET_KEY for direct testing or EXPO_PUBLIC_BACKEND_BASE_URL for backend mode.'
        );
        return;
      }

      // Payments must be created server-side. Client only requests a checkout session.
      const response = await fetch(`${BACKEND_BASE_URL}/payments/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          billId: selectedBill.id,
          userId: user.uid,
          amount: selectedBill.amount,
          title: `${getTypeInfo(selectedBill.type).label} - ${selectedBill.userName}`,
          successUrl: deepLink,
          cancelUrl: deepLink,
        }),
      });

      const session = await response.json();

      if (!response.ok || !session?.url) {
        Alert.alert('Payment Error', session?.message || 'Unable to start payment session.');
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(session.url, deepLink);

      if (result.type !== 'success') {
        Alert.alert('Payment Cancelled', 'You closed the payment window before completing payment.');
        return;
      }

      const verifyResponse = await fetch(`${BACKEND_BASE_URL}/payments/confirm-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: session.sessionId,
          billId: selectedBill.id,
          userId: user.uid,
        }),
      });
      const verifyData = await verifyResponse.json();

      if (verifyResponse.ok && verifyData?.status === 'paid') {
        await billsService.updateBillStatus(selectedBill.id, 'paid');
        setBills((prev) => prev.map((b) => (
          b.id === selectedBill.id
            ? { ...b, status: 'paid' as BillStatus, paidAt: new Date() }
            : b
        )));
        Alert.alert('Payment Successful', 'Your bill has been marked as paid.');
      } else {
        Alert.alert('Payment Cancelled', 'The payment was not completed.');
      }

    } catch (error) {
      console.error('Payment flow error:', error);
      Alert.alert('Payment Failed', 'An error occurred while launching Checkout.');
    } finally {
      setIsProcessingPayment(false);
      setIsPaymentModalVisible(false);
      setSelectedBill(null);
    }
  };

  const getStatusConfig = (status: BillStatus) => {
    switch (status) {
      case 'paid':
        return {
          gradient: ['#D1FAE5', '#A7F3D0'],
          color: '#10B981',
          icon: 'checkmark-circle' as const,
          label: 'Paid'
        };
      case 'pending':
        return {
          gradient: ['#FEF3C7', '#FDE68A'],
          color: '#F59E0B',
          icon: 'time' as const,
          label: 'Pending'
        };
      case 'overdue':
        return {
          gradient: ['#FEE2E2', '#FECACA'],
          color: '#EF4444',
          icon: 'alert-circle' as const,
          label: 'Overdue'
        };
      default:
        return {
          gradient: ['#F3F4F6', '#E5E7EB'],
          color: '#6B7280',
          icon: 'help-circle' as const,
          label: 'Unknown'
        };
    }
  };

  const getTypeInfo = (type: string) => {
    const formattedType = type.replace('_', ' ').toUpperCase();
    let iconName = 'receipt-outline';

    if (type.includes('electricity')) iconName = 'flash';
    else if (type.includes('water')) iconName = 'water';
    else if (type.includes('maintenance')) iconName = 'construct';
    else if (type.includes('security')) iconName = 'shield-checkmark';

    return { label: formattedType, icon: iconName as any };
  };

  const formatCurrency = (amount: number) => `$${Number(amount).toFixed(2)}`;

  const formatDate = (dateValue?: any) => {
    if (!dateValue) return 'N/A';

    // Check if it's a Firestore Timestamp and has a toDate method
    let date = dateValue;
    if (typeof dateValue?.toDate === 'function') {
      date = dateValue.toDate();
    } else if (typeof dateValue === 'string' || typeof dateValue === 'number') {
      date = new Date(dateValue);
    }

    // Fallback if not a valid date object after conversions
    if (!(date instanceof Date) || isNaN(date.getTime())) {
      return 'N/A';
    }

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderBillCard = (bill: Bill, index: number) => {
    const statusInfo = getStatusConfig(bill.status);
    const typeInfo = getTypeInfo(bill.type);

    return (
      <Animated.View key={bill.id} entering={FadeInDown.delay(index * 80).duration(600)}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => {
            setSelectedBill(bill);
            setIsPaymentModalVisible(true);
          }}
          activeOpacity={0.7}
        >
          <LinearGradient
            colors={['#FFFFFF', '#F9FAFB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardGradient}
          >
            <View style={[styles.cardAccent, { backgroundColor: statusInfo.color }]} />

            <View style={styles.cardHeader}>
              <LinearGradient
                colors={[statusInfo.color + '25', statusInfo.color + '15']}
                style={styles.iconContainer}
              >
                <Ionicons name={typeInfo.icon} size={24} color={statusInfo.color} />
              </LinearGradient>
              <View style={styles.cardHeaderText}>
                <Text style={styles.cardCategory}>{typeInfo.label}</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusInfo.gradient[0], borderColor: statusInfo.color }]}>
                  <Ionicons name={statusInfo.icon} size={12} color={statusInfo.color} />
                  <Text style={[styles.statusText, { color: statusInfo.color }]}>
                    {statusInfo.label}
                  </Text>
                </View>
              </View>
              <View style={styles.amountContainer}>
                <Text style={styles.amountText}>{formatCurrency(bill.amount)}</Text>
              </View>
            </View>

            <Text style={styles.cardTitle} numberOfLines={1}>{bill.userName || 'Resident'} - {bill.houseNumber || 'N/A'}</Text>
            {!!bill.description && (
              <Text style={styles.cardDescription} numberOfLines={2}>{bill.description}</Text>
            )}

            <View style={styles.cardFooter}>
              <View style={styles.dateContainer}>
                <Ionicons name="calendar-outline" size={14} color={Colors.text.tertiary} />
                <Text style={styles.dateText}>Due: {formatDate(bill.dueDate)}</Text>
              </View>
              {bill.status === 'paid' && bill.paidAt && (
                <View style={styles.replyIndicator}>
                  <View style={[styles.replyDot, { backgroundColor: '#10B981' }]} />
                  <Text style={[styles.replyText, { color: '#059669' }]}>Paid {formatDate(bill.paidAt)}</Text>
                </View>
              )}
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <LinearGradient
        colors={['#F0F9FF', '#E0F2FE']}
        style={styles.emptyGradient}
      >
        <Ionicons name="receipt-outline" size={80} color="#3B82F6" />
      </LinearGradient>
      <Text style={styles.emptyTitle}>No Bills</Text>
      <Text style={styles.emptySubtitle}>You currently have no bills to pay.</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Enhanced Header */}
      <LinearGradient
        colors={['#059669', '#047857', '#065F46']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerCircle1} />
        <View style={styles.headerCircle2} />

        <SafeAreaView edges={['top']}>
          <Animated.View entering={FadeInUp.duration(600)} style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Bills & Payments</Text>
              <Text style={styles.headerSubtitle}>Manage and pay your society dues</Text>
            </View>
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>

      {/* Stats Summary */}
      <Animated.View entering={FadeInDown.duration(600)} style={styles.tabsContainer}>
        <LinearGradient
          colors={['#FFFFFF', '#F9FAFB']}
          style={styles.tabsGradient}
        >
          <View style={[styles.tab, styles.tabActive]}>
            <Ionicons name="list" size={18} color={Colors.text.secondary} style={styles.tabIcon} />
            <Text style={[styles.tabText, { color: Colors.text.primary }]}>Total Unpaid: {formatCurrency(bills.filter(b => b.status !== 'paid').reduce((acc, curr) => acc + curr.amount, 0))}</Text>
          </View>
          <View style={[styles.tab, styles.tabActive]}>
            <Ionicons
              name={paymentRisk === 'high' ? 'warning' : paymentRisk === 'medium' ? 'alert-circle' : 'checkmark-circle'}
              size={18}
              color={paymentRisk === 'high' ? '#EF4444' : paymentRisk === 'medium' ? '#F59E0B' : '#10B981'}
              style={styles.tabIcon}
            />
            <Text style={[styles.tabText, { color: Colors.text.primary }]}>
              Risk: {paymentRisk.toUpperCase()}
            </Text>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Content */}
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
        ) : bills.length > 0 ? (
          bills.map((bill, index) => renderBillCard(bill, index))
        ) : (
          renderEmpty()
        )}
      </ScrollView>

      {/* Payment Modal */}
      <Modal
        visible={isPaymentModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => !isProcessingPayment && setIsPaymentModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedBill && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Bill Details</Text>
                  {!isProcessingPayment && (
                    <TouchableOpacity onPress={() => setIsPaymentModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Ionicons name="close" size={24} color={Colors.text.secondary} />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Resident</Text>
                    <Text style={styles.modalValue}>{selectedBill.userName || 'N/A'}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>House</Text>
                    <Text style={styles.modalValue}>{selectedBill.houseNumber || 'N/A'}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Type</Text>
                    <Text style={styles.modalValue}>{getTypeInfo(selectedBill.type).label}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Due Date</Text>
                    <Text style={styles.modalValue}>{formatDate(selectedBill.dueDate)}</Text>
                  </View>
                  {selectedBill.description ? (
                    <View style={[styles.modalRow, { flexDirection: 'column', alignItems: 'flex-start' }]}>
                      <Text style={[styles.modalLabel, { marginBottom: 4 }]}>Details</Text>
                      <Text style={styles.modalValue}>{selectedBill.description}</Text>
                    </View>
                  ) : null}

                  <View style={styles.divider} />

                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabelTotal}>Total Amount</Text>
                    <Text style={styles.modalValueTotal}>{formatCurrency(selectedBill.amount)}</Text>
                  </View>
                </View>

                <View style={styles.modalFooter}>
                  {selectedBill.status === 'paid' ? (
                    <View style={styles.paidBadgeLarge}>
                      <Ionicons name="checkmark-circle" size={20} color={Colors.success.main} />
                      <Text style={styles.paidBadgeText}>This bill has been paid</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.payButton, isProcessingPayment && styles.payButtonDisabled]}
                      onPress={handleStripePayment}
                      disabled={isProcessingPayment}
                    >
                      {isProcessingPayment ? (
                        <ActivityIndicator color={Colors.text.inverse} />
                      ) : (
                        <>
                          <Ionicons name="card" size={20} color={Colors.text.inverse} style={{ marginRight: 8 }} />
                          <Text style={styles.payButtonText}>Pay {formatCurrency(selectedBill.amount)}</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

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
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    minHeight: 56,
    borderRadius: BorderRadius.md,
  },
  tabActive: {
    backgroundColor: '#FFFFFF',
  },
  tabIcon: {
    marginRight: 6,
  },
  tabText: {
    ...Typography.body2,
    fontWeight: '700',
    color: Colors.text.secondary,
    flexShrink: 1,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 40,
  },
  card: {
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.medium,
  },
  cardGradient: {
    padding: Spacing.md,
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
    alignItems: 'center',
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
  cardCategory: {
    ...Typography.body2,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
  },
  statusText: {
    ...Typography.caption,
    fontWeight: '700',
    fontSize: 11,
    marginLeft: 4,
  },
  amountContainer: {
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  amountText: {
    ...Typography.h3,
    fontWeight: '800',
    color: Colors.text.primary,
  },
  cardTitle: {
    ...Typography.body1,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  cardDescription: {
    ...Typography.body2,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    marginLeft: 4,
  },
  replyIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary[50],
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  replyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary[500],
    marginRight: 4,
  },
  replyText: {
    ...Typography.caption,
    color: Colors.primary[700],
    fontWeight: '700',
    fontSize: 11,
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
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background.primary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl,
    maxHeight: '80%',
    ...Shadows.large,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.h3,
    fontWeight: '800',
    color: Colors.text.primary,
  },
  modalBody: {
    marginBottom: Spacing.xl,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  modalLabel: {
    ...Typography.body2,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  modalValue: {
    ...Typography.body1,
    color: Colors.text.primary,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border.light,
    marginVertical: Spacing.md,
  },
  modalLabelTotal: {
    ...Typography.h4,
    color: Colors.text.primary,
    fontWeight: '800',
  },
  modalValueTotal: {
    ...Typography.h2,
    color: Colors.primary[600],
    fontWeight: '800',
  },
  modalFooter: {
    paddingTop: Spacing.md,
  },
  payButton: {
    backgroundColor: Colors.primary[500],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    ...Shadows.medium,
  },
  payButtonDisabled: {
    backgroundColor: Colors.neutral[400],
  },
  payButtonText: {
    ...Typography.h4,
    color: Colors.text.inverse,
    fontWeight: '700',
  },
  paidBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.success.light + '20',
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
  },
  paidBadgeText: {
    ...Typography.body1,
    color: Colors.success.dark,
    fontWeight: '700',
    marginLeft: 8,
  }
});