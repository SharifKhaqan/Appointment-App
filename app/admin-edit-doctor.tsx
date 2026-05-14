import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AdminTopBar from '../components/AdminTopBar';
import DoctorForm, { type DoctorFormValues } from '../components/DoctorForm';
import { db } from '../lib/firebase';
import { uploadImageFromUri } from '../lib/imageUpload';

const palette = {
  bg: '#F3FBF6',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

type DoctorRecord = DoctorFormValues & {
  authEmail?: string;
  id: string;
};

function shouldUploadNewPhoto(nextUri: string, currentUri: string) {
  return nextUri.length > 0 && nextUri !== currentUri && nextUri.startsWith('file://');
}

export default function AdminEditDoctorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ doctorId?: string }>();
  const doctorId = Array.isArray(params.doctorId) ? params.doctorId[0] : params.doctorId;
  const [doctor, setDoctor] = useState<DoctorRecord | null>(null);
  const [loadingDoctor, setLoadingDoctor] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!doctorId) {
      setLoadingDoctor(false);
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, 'users', doctorId),
      (snapshot) => {
        if (!snapshot.exists()) {
          setDoctor(null);
          setLoadingDoctor(false);
          return;
        }

        const data = snapshot.data();
        setDoctor({
          id: snapshot.id,
          authEmail: typeof data.authEmail === 'string' ? data.authEmail : undefined,
          fullName: typeof data.fullName === 'string' ? data.fullName : '',
          email: typeof data.email === 'string' ? data.email : '',
          contactNumber: typeof data.contactNumber === 'string' ? data.contactNumber : '',
          qualification: typeof data.qualification === 'string' ? data.qualification : '',
          experience: typeof data.experience === 'string' ? data.experience : '',
          specialization: typeof data.specialization === 'string' ? data.specialization : '',
          department: typeof data.department === 'string' ? data.department : '',
          licenseNo: typeof data.licenseNo === 'string' ? data.licenseNo : '',
          hospital: typeof data.hospital === 'string' ? data.hospital : '',
          consultationFee:
            typeof data.consultationFee === 'string' ? data.consultationFee : '',
          photoUri: typeof data.photoUri === 'string' ? data.photoUri : '',
        });
        setLoadingDoctor(false);
      },
      () => {
        setLoadingDoctor(false);
      }
    );

    return unsubscribe;
  }, [doctorId]);

  const initialValues = useMemo(() => {
    if (!doctor) {
      return undefined;
    }

    return {
      fullName: doctor.fullName,
      email: doctor.email,
      contactNumber: doctor.contactNumber,
      qualification: doctor.qualification,
      experience: doctor.experience,
      specialization: doctor.specialization,
      department: doctor.department,
      licenseNo: doctor.licenseNo,
      hospital: doctor.hospital,
      consultationFee: doctor.consultationFee,
      photoUri: doctor.photoUri,
    };
  }, [doctor]);

  const onUpdateDoctor = async ({
    consultationFee,
    contactNumber,
    department,
    email,
    experience,
    fullName,
    hospital,
    licenseNo,
    photoUri,
    qualification,
    specialization,
  }: DoctorFormValues & { password: string }) => {
    if (!doctorId || !doctor) {
      Alert.alert('Doctor not found', 'This doctor record is no longer available.');
      return;
    }

    try {
      setSaving(true);

      const nextPhotoUri = shouldUploadNewPhoto(photoUri, doctor.photoUri)
        ? await uploadImageFromUri(photoUri, 'doctor-photos', doctorId)
        : photoUri;

      await updateDoc(doc(db, 'users', doctorId), {
        authEmail: doctor.authEmail ?? doctor.email,
        consultationFee,
        contactNumber,
        department,
        email,
        experience,
        fullName,
        hospital,
        licenseNo,
        photoUri: nextPhotoUri,
        qualification,
        specialization,
      });

      Alert.alert('Doctor updated', 'Doctor information has been updated successfully.', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to update this doctor right now.';
      Alert.alert('Update failed', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar />

        <View style={styles.contentWrap}>
          <Pressable hitSlop={8} onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backText}>Back to Doctors</Text>
          </Pressable>

          {!doctorId ? (
            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>Doctor not selected</Text>
              <Text style={styles.infoText}>
                Open this screen from the View Doctors list to update a doctor profile.
              </Text>
            </View>
          ) : loadingDoctor ? (
            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>Loading doctor...</Text>
              <Text style={styles.infoText}>Doctor details are being fetched from Firestore.</Text>
            </View>
          ) : !doctor ? (
            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>Doctor not found</Text>
              <Text style={styles.infoText}>
                This doctor may have been deleted, or the record is no longer available.
              </Text>
            </View>
          ) : (
            <DoctorForm
              initialValues={initialValues}
              loading={saving}
              onSubmit={onUpdateDoctor}
              requirePassword={false}
              submitLabel="Update Doctor"
              submittingLabel="Updating Doctor..."
              subtitle="Update the selected doctor profile."
              title="Update Doctor"
            />
          )}
        </View>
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
  contentWrap: {
    flex: 1,
    backgroundColor: palette.bg,
    padding: 20,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingBottom: 12,
    paddingVertical: 6,
  },
  backText: {
    color: palette.greenDeep,
    fontSize: 14,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: palette.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 8,
  },
  infoTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  infoText: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
});
