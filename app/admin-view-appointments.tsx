import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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

export default function AdminViewAppointmentsScreen() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, UserRecord>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const appointmentsQuery = collection(db, 'appointments');
    const unsubscribeAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      const apps = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as Appointment[];
      apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAppointments(apps);
      setLoading(false);
    });

    const usersQuery = collection(db, 'users');
    const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
      const uMap: Record<string, UserRecord> = {};
      snapshot.forEach((docSnap) => {
        uMap[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as UserRecord;
      });
      setUsersMap(uMap);
    });

    return () => {
      unsubscribeAppointments();
      unsubscribeUsers();
    };
  }, []);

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
        <AdminTopBar />

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>All Appointments</Text>
          <Text style={styles.description}>
            Manage and update the status of all platform bookings.
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1F6E45" />
          </View>
        ) : appointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Appointments</Text>
            <Text style={styles.emptyText}>There are currently no bookings on the platform.</Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {appointments.map((app) => {
              const patient = usersMap[app.patientId];
              const doctor = usersMap[app.doctorId];
              const isVirtual = app.mode === 'virtual';
              const statusColors = getStatusColor(app.status);

              return (
                <View key={app.id} style={styles.appointmentCard}>
                  <View style={styles.cardHeader}>
                    <View style={[styles.statusBadge, { backgroundColor: statusColors.bg, borderColor: statusColors.border }]}>
                      <Text style={[styles.statusText, { color: statusColors.text }]}>
                        {app.status.toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.modeBadge}>
                      <Ionicons name={isVirtual ? "videocam" : "location-sharp"} size={14} color="#1F6E45" />
                      <Text style={styles.modeText}>{isVirtual ? 'Virtual' : 'In-Clinic'}</Text>
                    </View>
                  </View>

                  <View style={styles.peopleContainer}>
                    <View style={styles.personRow}>
                      <View style={styles.avatarPlaceholder}>
                        <Ionicons name="person" size={20} color="#94A3B8" />
                      </View>
                      <View style={styles.personDetails}>
                        <Text style={styles.personLabel}>Patient</Text>
                        <Text style={styles.personName}>
                          {patient?.fullName || app.patientEmail || 'Unknown Patient'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.personRow}>
                      {doctor?.photoUri ? (
                        <Image source={{ uri: doctor.photoUri }} style={styles.avatarImage} contentFit="cover" />
                      ) : (
                        <View style={styles.avatarPlaceholder}>
                          <Ionicons name="medkit" size={20} color="#94A3B8" />
                        </View>
                      )}
                      <View style={styles.personDetails}>
                        <Text style={styles.personLabel}>Doctor</Text>
                        <Text style={styles.personName}>
                          {doctor?.fullName || app.doctorEmail || 'Unknown Doctor'}
                        </Text>
                        {doctor?.specialization ? (
                          <Text style={styles.specializationText}>{doctor.specialization}</Text>
                        ) : null}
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
                    {['pending', 'approved', 'completed', 'cancelled'].map((st) => {
                      const isActive = app.status === st || (st === 'pending' && app.status === 'upcoming');
                      const stColor = getStatusColor(st);
                      const isDisabled = st === 'completed' || st === 'cancelled';
                      return (
                        <TouchableOpacity
                          key={st}
                          disabled={isDisabled}
                          style={[
                            styles.actionBtn,
                            isActive && { backgroundColor: stColor.bg, borderColor: stColor.border },
                            isDisabled && !isActive && { opacity: 0.5 }
                          ]}
                          onPress={() => updateStatus(app.id, st)}
                        >
                          <Text style={[
                            styles.actionBtnText,
                            isActive && { color: stColor.text, fontWeight: '700' }
                          ]}>
                            {st.charAt(0).toUpperCase() + st.slice(1)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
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
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: palette.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#D7E9DE',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 22,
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
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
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
  specializationText: {
    fontSize: 13,
    color: palette.greenDeep,
    fontWeight: '500',
    marginTop: 2,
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
    backgroundColor: '#F8FAFC',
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
    rowGap: 8,
  },
  actionBtn: {
    width: '48%',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.muted,
    textAlign: 'center',
  },
});
