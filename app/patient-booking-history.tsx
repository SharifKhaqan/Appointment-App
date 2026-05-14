import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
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

type DoctorRecord = {
  id: string;
  fullName?: string;
  photoUri?: string;
  specialization?: string;
};

export default function PatientBookingHistoryScreen() {
  const router = useRouter();
  const [patientName, setPatientName] = useState('Patient');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctorsMap, setDoctorsMap] = useState<Record<string, DoctorRecord>>({});
  const [loading, setLoading] = useState(true);

  const formattedPatientName = patientName.trim().replace(/\s+/, '\n');

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      router.replace('/login');
      return;
    }

    const unsubscribePatient = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      const data = snapshot.data();
      setPatientName(data?.fullName?.trim() || currentUser.displayName || 'Patient');
    });

    const appointmentsQuery = query(
      collection(db, 'appointments'),
      where('patientId', '==', currentUser.uid)
    );

    const unsubscribeAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      const apps = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      })) as Appointment[];
      
      apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      setAppointments(apps);
      setLoading(false);
    });

    const doctorsQuery = query(collection(db, 'users'), where('role', '==', 'doctor'));
    const unsubscribeDoctors = onSnapshot(doctorsQuery, (snapshot) => {
      const docs: Record<string, DoctorRecord> = {};
      snapshot.forEach((docSnap) => {
        docs[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as DoctorRecord;
      });
      setDoctorsMap(docs);
    });

    return () => {
      unsubscribePatient();
      unsubscribeAppointments();
      unsubscribeDoctors();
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
        
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1F6E45" />
          </View>
        ) : appointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No History</Text>
            <Text style={styles.emptyText}>You do not have any past or upcoming appointments yet.</Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {appointments.map((app) => {
              const doctor = doctorsMap[app.doctorId];
              const isVirtual = app.mode === 'virtual';
              return (
                <View key={app.id} style={styles.appointmentCard}>
                  <View style={styles.cardHeader}>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>{app.status.toUpperCase()}</Text>
                    </View>
                    <View style={styles.modeBadge}>
                      <Ionicons name={isVirtual ? "videocam" : "location-sharp"} size={14} color="#1F6E45" />
                      <Text style={styles.modeText}>{isVirtual ? 'Virtual' : 'In-Clinic'}</Text>
                    </View>
                  </View>

                  <View style={styles.doctorInfoRow}>
                    {doctor?.photoUri ? (
                      <Image source={{ uri: doctor.photoUri }} style={styles.doctorPhoto} contentFit="cover" />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <Ionicons name="person" size={24} color="#94A3B8" />
                      </View>
                    )}
                    <View style={styles.doctorDetails}>
                      <Text style={styles.doctorName}>{doctor?.fullName || app.doctorEmail || 'Unknown Doctor'}</Text>
                      {doctor?.specialization ? (
                        <Text style={styles.specialization}>{doctor.specialization}</Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.dateTimeRow}>
                    <View style={styles.dateTimeBox}>
                      <Ionicons name="calendar-outline" size={18} color="#64748B" />
                      <Text style={styles.dateTimeText}>{app.date}</Text>
                    </View>
                    <View style={styles.dateTimeBox}>
                      <Ionicons name="time-outline" size={18} color="#64748B" />
                      <Text style={styles.dateTimeText}>{app.time}</Text>
                    </View>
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
    paddingTop: 22,
    paddingBottom: 28,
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
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
    shadowColor: '#7FB698',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  statusBadge: {
    backgroundColor: '#E8F4EC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    color: '#1F6E45',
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
  doctorInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  doctorPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
  },
  photoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doctorDetails: {
    flex: 1,
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.text,
  },
  specialization: {
    fontSize: 14,
    color: palette.greenDeep,
    fontWeight: '500',
    marginTop: 2,
  },
  dateTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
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
});
