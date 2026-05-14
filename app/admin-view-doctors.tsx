import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { httpsCallable } from 'firebase/functions';
import { collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AdminTopBar from '../components/AdminTopBar';
import { db, functions } from '../lib/firebase';
import { uploadImageFromUri } from '../lib/imageUpload';

const palette = {
  bg: '#F3FBF6',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
  greenSoft: '#DDF3E6',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
} as const;

type DoctorRecord = {
  id: string;
  consultationFee?: string;
  contactNumber?: string;
  department?: string;
  email?: string;
  experience?: string;
  fullName?: string;
  hospital?: string;
  licenseNo?: string;
  photoUri?: string;
  qualification?: string;
  specialization?: string;
};

function isTemporaryDeviceUri(uri: string) {
  return uri.startsWith('file://');
}

function getErrorCode(error: unknown) {
  if (typeof error === 'object' && error && 'code' in error) {
    return String(error.code);
  }

  return '';
}

export default function AdminViewDoctorsScreen() {
  const router = useRouter();
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const attemptedMigrationsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const doctorsQuery = query(collection(db, 'users'), where('role', '==', 'doctor'));

    const unsubscribe = onSnapshot(doctorsQuery, (snapshot) => {
      const nextDoctors = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<DoctorRecord, 'id'>),
      }));

      setDoctors(nextDoctors);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    // Older records may still point to device-local file URIs; migrate them once when the doctor list loads.
    doctors.forEach((doctor) => {
      const doctorPhotoUri = doctor.photoUri ?? '';

      if (!doctorPhotoUri || !isTemporaryDeviceUri(doctorPhotoUri)) {
        return;
      }

      if (attemptedMigrationsRef.current.has(doctor.id)) {
        return;
      }

      attemptedMigrationsRef.current.add(doctor.id);

      void (async () => {
        try {
          const uploadedPhotoUrl = await uploadImageFromUri(
            doctorPhotoUri,
            'doctor-photos',
            doctor.id
          );

          await updateDoc(doc(db, 'users', doctor.id), {
            photoUri: uploadedPhotoUrl,
          });
        } catch (error) {
          console.warn(
            `Unable to migrate doctor photo for ${doctor.fullName ?? doctor.id}:`,
            error
          );
        }
      })();
    });
  }, [doctors]);

  const confirmDeleteDoctor = (doctor: DoctorRecord) => {
    Alert.alert(
      'Delete doctor',
      `Are you sure you want to delete ${doctor.fullName ?? 'this doctor'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void onDeleteDoctor(doctor.id),
        },
      ]
    );
  };

  const onDeleteDoctor = async (doctorId: string) => {
    try {
      setDeletingId(doctorId);
      const deleteDoctorAccount = httpsCallable<
        { doctorId: string },
        { success: boolean }
      >(functions, 'deleteDoctorAccount');

      await deleteDoctorAccount({ doctorId });
    } catch (error) {
      // If the callable is missing in a local/dev environment, still remove the Firestore record as a fallback.
      if (getErrorCode(error) === 'functions/not-found') {
        try {
          await deleteDoc(doc(db, 'users', doctorId));
          return;
        } catch (fallbackError) {
          const fallbackMessage =
            fallbackError instanceof Error
              ? fallbackError.message
              : 'Unable to delete this doctor right now.';
          Alert.alert('Delete failed', fallbackMessage);
          return;
        }
      }

      const message =
        error instanceof Error ? error.message : 'Unable to delete this doctor right now.';
      Alert.alert('Delete failed', message);
    } finally {
      setDeletingId(null);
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
        <View style={styles.headerBlock}>
          <Text style={styles.title}>View Doctors</Text>
          <Text style={styles.description}>
            Browse registered doctors, review their details, and manage their accounts from here.
          </Text>
        </View>

        {loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Loading doctors...</Text>
            <Text style={styles.emptyText}>Doctor profiles are being fetched from Firestore.</Text>
          </View>
        ) : doctors.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No doctors found</Text>
            <Text style={styles.emptyText}>
              Add a doctor from the admin dashboard and the profile will appear here automatically.
            </Text>
          </View>
        ) : (
          doctors.map((doctor) => (
            <View key={doctor.id} style={styles.doctorBlock}>
              <View style={styles.card}>
                <View style={styles.photoPanel}>
                  {doctor.photoUri ? (
                    <Image source={{ uri: doctor.photoUri }} style={styles.photo} contentFit="cover" />
                  ) : (
                    <View style={styles.photoPlaceholder}>
                      <Text style={styles.photoPlaceholderText}>No Photo</Text>
                    </View>
                  )}
                  <View style={styles.photoOverlay} />
                  <View style={styles.photoBadge}>
                    <Text style={styles.photoBadgeTitle}>
                      {doctor.fullName || 'Unnamed Doctor'}
                    </Text>
                    <Text style={styles.photoBadgeSubtitle}>
                      {doctor.email || 'No email added'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.highlightRow}>
                    <View style={styles.highlightChip}>
                      <Text style={styles.highlightLabel}>Specialization</Text>
                      <Text style={styles.highlightValue}>{doctor.specialization || 'Not provided'}</Text>
                    </View>
                    <View style={styles.highlightChip}>
                      <Text style={styles.highlightLabel}>Experience</Text>
                      <Text style={styles.highlightValue}>{doctor.experience || 'Not provided'}</Text>
                    </View>
                  </View>

                  <View style={styles.infoGrid}>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Specialization</Text>
                        <Text style={styles.infoValue}>{doctor.specialization || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Experience</Text>
                        <Text style={styles.infoValue}>{doctor.experience || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Department</Text>
                        <Text style={styles.infoValue}>{doctor.department || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Qualification</Text>
                        <Text style={styles.infoValue}>{doctor.qualification || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>License No</Text>
                        <Text style={styles.infoValue}>{doctor.licenseNo || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Hospital</Text>
                        <Text style={styles.infoValue}>{doctor.hospital || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Contact</Text>
                        <Text style={styles.infoValue}>{doctor.contactNumber || 'Not provided'}</Text>
                      </View>
                    </View>
                    <View style={styles.infoItem}>
                      <View style={styles.infoAccent} />
                      <View style={styles.infoCopy}>
                        <Text style={styles.infoLabel}>Consultation Fee</Text>
                        <Text style={styles.infoValue}>
                          {doctor.consultationFee || 'Not provided'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/admin-edit-doctor',
                          params: { doctorId: doctor.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.updateButton,
                        styles.actionButton,
                        pressed && styles.actionPressed,
                      ]}>
                      <Text style={styles.updateText}>Update</Text>
                    </Pressable>

                    <Pressable
                      disabled={deletingId === doctor.id}
                      onPress={() => confirmDeleteDoctor(doctor)}
                      style={({ pressed }) => [
                        styles.deleteButton,
                        styles.actionButton,
                        pressed && deletingId !== doctor.id && styles.actionPressed,
                      ]}>
                      <Text style={styles.deleteText}>
                        {deletingId === doctor.id ? 'Deleting...' : 'Delete'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          ))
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
    gap: 14,
  },
  headerBlock: {
    gap: 6,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
  },
  description: {
    color: palette.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  emptyCard: {
    backgroundColor: palette.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 8,
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyText: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 22,
    padding: 0,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
    shadowColor: '#7FB698',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  doctorBlock: {
    gap: 12,
  },
  photoPanel: {
    position: 'relative',
    margin: 0,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#D9EDE3',
  },
  photoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.12)',
  },
  photo: {
    width: '100%',
    height: 220,
    backgroundColor: '#E2E8F0',
  },
  photoPlaceholder: {
    width: '100%',
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4EC',
  },
  photoPlaceholderText: {
    color: palette.greenDeep,
    fontSize: 16,
    fontWeight: '800',
  },
  photoBadge: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 2,
  },
  photoBadgeTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  photoBadgeSubtitle: {
    color: 'rgba(255, 255, 255, 0.86)',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  cardBody: {
    padding: 16,
    gap: 14,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minWidth: 120,
    alignItems: 'center',
  },
  updateButton: {
    backgroundColor: palette.greenSoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deleteButton: {
    backgroundColor: palette.redSoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionPressed: {
    opacity: 0.84,
  },
  updateText: {
    color: palette.greenDeep,
    fontSize: 13,
    fontWeight: '800',
  },
  deleteText: {
    color: palette.red,
    fontSize: 13,
    fontWeight: '800',
  },
  highlightRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  highlightChip: {
    flex: 1,
    minWidth: 140,
    backgroundColor: '#F4FBF7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D8ECDD',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 4,
  },
  highlightLabel: {
    color: '#5E7B6B',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  highlightValue: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  infoGrid: {
    gap: 10,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FBFEFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8F0EB',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  infoAccent: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 999,
    backgroundColor: '#A8D5BC',
  },
  infoCopy: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    color: '#426B57',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  infoValue: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
});
