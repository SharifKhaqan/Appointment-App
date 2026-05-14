import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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

type Appointment = {
  id: string;
  patientId: string;
  patientEmail: string;
  doctorId: string;
  doctorEmail: string;
  date: string;
  time: string;
  mode: 'inClinic' | 'virtual';
  status: string;
  createdAt: string;
};

type UserRecord = {
  id: string;
  fullName?: string;
  email?: string;
  role?: string;
  photoUri?: string;
  specialization?: string;
};

export default function DoctorDashboardScreen() {
  const router = useRouter();
  const [doctorName, setDoctorName] = useState('Doctor');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, UserRecord>>({});
  const [loading, setLoading] = useState(true);

  const formattedDoctorName = doctorName.trim().replace(/\s+/, '\n');

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      router.replace('/login');
      return;
    }

    const unsubscribeDoctor = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      const data = snapshot.data();
      setDoctorName(data?.fullName?.trim() || currentUser.displayName || 'Doctor');
    });

    const appointmentsQuery = query(
      collection(db, 'appointments'),
      where('doctorId', '==', currentUser.uid)
    );

    const unsubscribeAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      let apps = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as Appointment[];
      // Doctors only act on finalized queue items here, so pending/upcoming stay out of this list.
      apps = apps.filter(app => app.status !== 'pending' && app.status !== 'upcoming');
      apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAppointments(apps);
      setLoading(false);
    });

    const usersQuery = collection(db, 'users');
    const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
      // Cache related user records locally so each appointment card can show patient details without extra reads.
      const uMap: Record<string, UserRecord> = {};
      snapshot.forEach((docSnap) => {
        uMap[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as UserRecord;
      });
      setUsersMap(uMap);
    });

    return () => {
      unsubscribeDoctor();
      unsubscribeAppointments();
      unsubscribeUsers();
    };
  }, [router]);

  const updateStatus = async (appId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'appointments', appId), { status: newStatus });
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to update status.');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
      case 'upcoming': return { bg: '#FEF3C7', text: '#D97706', border: '#FDE68A' };
      case 'approved': return { bg: '#E0F2FE', text: '#0284C7', border: '#BAE6FD' };
      case 'completed': return { bg: '#DCFCE7', text: '#15803D', border: '#BBF7D0' };
      case 'cancelled': return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
      default: return { bg: '#F1F5F9', text: '#475569', border: '#E2E8F0' };
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar badgeText="" rightLabel={formattedDoctorName} />

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.dashboardBadge}>DOCTOR DASHBOARD</Text>
          <Text style={styles.title}>Welcome to Your Portal</Text>
          <Text style={styles.description}>
            Manage your daily consultations and update their status.
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1F6E45" />
          </View>
        ) : appointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-clear-outline" size={48} color="#94A3B8" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>No Appointments Yet</Text>
            <Text style={styles.emptyText}>You currently have no assigned appointments. Enjoy your day!</Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {appointments.map((app, index) => {
              const patient = usersMap[app.patientId];
              const isVirtual = app.mode === 'virtual';
              const statusColors = getStatusColor(app.status);
              const appointmentNumber = appointments.length - index;

              return (
                <View key={app.id} style={styles.appointmentCard}>
                  <View style={styles.cardHeader}>
                    <View style={styles.appointmentNumberBadge}>
                      <Text style={styles.appointmentNumberText}>
                        Appointment {appointmentNumber}
                      </Text>
                    </View>
                    <View style={styles.modeBadge}>
                      <Ionicons name={isVirtual ? "videocam" : "location-sharp"} size={14} color="#1F6E45" />
                      <Text style={styles.modeText}>{isVirtual ? 'Virtual' : 'In-Clinic'}</Text>
                    </View>
                  </View>

                  <View style={styles.peopleContainer}>
                    <View style={styles.personRow}>
                      {patient?.photoUri ? (
                        <Image source={{ uri: patient.photoUri }} style={styles.avatarImage} contentFit="cover" />
                      ) : (
                        <View style={styles.avatarPlaceholder}>
                          <Ionicons name="person" size={20} color="#94A3B8" />
                        </View>
                      )}
                      <View style={styles.personDetails}>
                        <Text style={styles.personLabel}>Patient</Text>
                        <Text style={styles.personName}>
                          {patient?.fullName || app.patientEmail || 'Unknown Patient'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.dateTimeRow}>
                    <View style={styles.dateTimeBox}>
                      <Ionicons name="calendar-outline" size={16} color="#64748B" />
                      <Text style={styles.dateTimeText}>{app.date}</Text>
                    </View>
                    <View style={styles.dateTimeBox}>
                      <Ionicons name="time-outline" size={16} color="#64748B" />
                      <Text style={styles.dateTimeText}>{app.time}</Text>
                    </View>
                  </View>

                  <View style={styles.actionsDivider} />

                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        app.status === 'completed' ? { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' } : {}
                      ]}
                      onPress={() => updateStatus(app.id, 'completed')}
                    >
                      <Ionicons name="checkmark-circle-outline" size={18} color={app.status === 'completed' ? '#15803D' : palette.muted} style={{ marginRight: 6 }} />
                      <Text style={[
                        styles.actionBtnText,
                        app.status === 'completed' && { color: '#15803D', fontWeight: '700' }
                      ]}>
                        Completed
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        app.status === 'cancelled' ? { backgroundColor: '#FEE2E2', borderColor: '#FECACA' } : {}
                      ]}
                      onPress={() => updateStatus(app.id, 'cancelled')}
                    >
                      <Ionicons name="close-circle-outline" size={18} color={app.status === 'cancelled' ? '#B91C1C' : palette.muted} style={{ marginRight: 6 }} />
                      <Text style={[
                        styles.actionBtnText,
                        app.status === 'cancelled' && { color: '#B91C1C', fontWeight: '700' }
                      ]}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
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
    gap: 16,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 8,
    marginTop: 10,
  },
  dashboardBadge: {
    color: '#1F6E45',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  description: {
    color: palette.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
    backgroundColor: palette.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#D7E9DE',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
  },
  listContainer: {
    gap: 16,
  },
  appointmentCard: {
    backgroundColor: palette.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 20,
    shadowColor: '#1F6E45',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
  },
  appointmentNumberBadge: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  appointmentNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.3,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3FBF6',
    borderWidth: 1,
    borderColor: '#D6ECDD',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeText: {
    color: '#1F6E45',
    fontSize: 12,
    fontWeight: '700',
  },
  peopleContainer: {
    gap: 14,
    marginBottom: 18,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
  },
  personDetails: {
    flex: 1,
  },
  personLabel: {
    fontSize: 12,
    color: palette.muted,
    fontWeight: '600',
    marginBottom: 2,
  },
  personName: {
    fontSize: 15,
    fontWeight: '700',
    color: palette.text,
  },
  dateTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  dateTimeBox: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    padding: 12,
    borderRadius: 12,
  },
  dateTimeText: {
    fontSize: 14,
    fontWeight: '600',
    color: palette.text,
  },
  actionsDivider: {
    height: 1,
    backgroundColor: '#CBD5E1',
    marginBottom: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    minWidth: 128,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: palette.muted,
    textAlign: 'center',
  },
});
