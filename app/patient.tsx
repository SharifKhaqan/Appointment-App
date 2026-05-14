import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AdminTopBar from '../components/AdminTopBar';
import { auth, db } from '../lib/firebase';

const palette = {
  bg: '#F3FBF6',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

const patientActions = [
  {
    title: 'Book Appointments',
    description: 'Browse available doctors and schedule a new appointment.',
    route: '/patient-book-appointments' as const,
  },
  {
    title: 'Booking History',
    description: 'View your past and upcoming appointment details.',
    route: '/patient-booking-history' as const,
  },
] as const;

export default function PatientDashboardScreen() {
  const router = useRouter();
  const [patientName, setPatientName] = useState('Patient');
  const formattedPatientName = patientName.trim().replace(/\s+/, '\n');

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      router.replace('/login');
      return;
    }

    const unsubscribePatient = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      // Keep the header name in sync with the patient profile stored in Firestore.
      const data = snapshot.data();
      setPatientName(data?.fullName?.trim() || currentUser.displayName || 'Patient');
    });

    return () => {
      unsubscribePatient();
    };
  }, [router]);

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar badgeText="" rightLabel={formattedPatientName} />

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
          <View style={styles.headerBlock}>
            <Text style={styles.dashboardBadge}>PATIENT DASHBOARD</Text>
            <Text style={styles.headerTitle}>Welcome to Your Portal</Text>
            <Text style={styles.headerSubtitle}>
              Manage your appointments, view your booking history, and connect with top doctors for personalized care.
            </Text>
          </View>

          <View style={styles.actionsSection}>
            {patientActions.map((action) => (
              <Pressable
                key={action.title}
                onPress={() => router.push(action.route)}
                style={({ pressed }) => [styles.actionCard, pressed && styles.actionPressed]}>
                <View style={styles.actionTextWrap}>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                  <Text style={styles.actionDescription}>{action.description}</Text>
                </View>
                <Text style={styles.actionArrow}>{'>'}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
      <SafeAreaView edges={['bottom']} style={styles.bottomSafe} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  safe: {
    flex: 1,
    backgroundColor: palette.green,
  },
  bottomSafe: {
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 22,
    paddingBottom: 28,
  },
  headerBlock: {
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  dashboardBadge: {
    color: '#1F6E45',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 22,
  },
  actionsSection: {
    gap: 12,
  },
  actionCard: {
    backgroundColor: palette.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#7FB698',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  actionPressed: {
    opacity: 0.92,
  },
  actionTextWrap: {
    flex: 1,
    paddingRight: 12,
    gap: 4,
  },
  actionTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  actionDescription: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  actionArrow: {
    color: palette.greenDeep,
    fontSize: 26,
    fontWeight: '700',
  },
});
