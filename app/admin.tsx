import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AdminTopBar from '../components/AdminTopBar';
import { db } from '../lib/firebase';

const palette = {
  bg: '#F3FBF6',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

const adminActions = [
  {
    title: 'Add Doctor',
    description: 'Create doctor accounts and complete their professional profile.',
    route: '/admin-add-doctor' as const,
  },
  {
    title: 'View Doctors',
    description: 'Review the list of doctors and manage their information.',
    route: '/admin-view-doctors' as const,
  },
  {
    title: 'View Appointments',
    description: 'Open the appointment management area for platform bookings.',
    route: '/admin-view-appointments' as const,
  },
] as const;

export default function AdminScreen() {
  const router = useRouter();
  const [doctorCount, setDoctorCount] = useState(0);
  const [patientCount, setPatientCount] = useState(0);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [todayBookings, setTodayBookings] = useState(0);

  useEffect(() => {
    // The admin home stays live by subscribing to users and appointments instead of fetching one-time counts.
    const doctorsQuery = query(collection(db, 'users'), where('role', '==', 'doctor'));
    const unsubscribeDoctors = onSnapshot(doctorsQuery, (snapshot) => {
      setDoctorCount(snapshot.size);
    });

    const patientsQuery = query(collection(db, 'users'), where('role', '==', 'patient'));
    const unsubscribePatients = onSnapshot(patientsQuery, (snapshot) => {
      setPatientCount(snapshot.size);
    });

    const appointmentsQuery = collection(db, 'appointments');
    const unsubscribeAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      setTotalAppointments(snapshot.size);

      // "Today's bookings" only counts active appointments so finished/cancelled entries do not inflate the metric.
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

      let todayCount = 0;
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isActive = ['pending', 'upcoming', 'approved'].includes(data.status);
        if (data.date === todayStr && isActive) {
          todayCount++;
        }
      });
      setTodayBookings(todayCount);
    });

    return () => {
      unsubscribeDoctors();
      unsubscribePatients();
      unsubscribeAppointments();
    };
  }, []);

  const metrics = [
    { label: 'Total Doctors', value: String(doctorCount) },
    { label: 'Total Patients', value: String(patientCount) },
    { label: 'Total Appointments', value: String(totalAppointments) },
    { label: "Today's Bookings", value: String(todayBookings) },
  ] as const;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar />

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
          <View style={styles.metricsRow}>
            {metrics.map((metric) => (
              <View key={metric.label} style={styles.metricCard}>
                <Text style={styles.metricValue}>{metric.value}</Text>
                <Text style={styles.metricLabel}>{metric.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actionsSection}>
            {adminActions.map((action) => (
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
    gap: 16,
  },
  metricsRow: {
    gap: 12,
  },
  metricCard: {
    backgroundColor: '#DDF3E6',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: '#B7DEC8',
    shadowColor: '#7FB698',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  metricValue: {
    color: palette.greenDeep,
    fontSize: 30,
    fontWeight: '800',
  },
  metricLabel: {
    marginTop: 8,
    color: '#426B57',
    fontSize: 14,
    fontWeight: '700',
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
