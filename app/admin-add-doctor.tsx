import { useRouter } from 'expo-router';
import { useState } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  initializeAuth,
  signOut,
  updateProfile,
  type Persistence,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FirebaseAuth from 'firebase/auth';

import AdminTopBar from '../components/AdminTopBar';
import DoctorForm from '../components/DoctorForm';
import { db, firebaseConfig } from '../lib/firebase';
import { uploadImageFromUri } from '../lib/imageUpload';

const palette = {
  bg: '#F3FBF6',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

const secondaryAppName = 'doctor-creator';
const { getReactNativePersistence } = FirebaseAuth as typeof FirebaseAuth & {
  getReactNativePersistence: (storage: unknown) => Persistence;
};
let secondaryAuthInstance: ReturnType<typeof initializeAuth> | null = null;

function getSecondaryAuth() {
  if (secondaryAuthInstance) {
    return secondaryAuthInstance;
  }

  const secondaryApp =
    getApps().find((item) => item.name === secondaryAppName) ??
    initializeApp(firebaseConfig, secondaryAppName);

  try {
    secondaryAuthInstance = initializeAuth(secondaryApp, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error) {
    const code =
      typeof error === 'object' && error && 'code' in error ? String(error.code) : '';

    if (code !== 'auth/already-initialized') {
      throw error;
    }

    secondaryAuthInstance = getAuth(secondaryApp);
  }

  return secondaryAuthInstance;
}

function getAuthErrorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'code' in error) {
    const code = String(error.code);

    if (code === 'auth/email-already-in-use') {
      return 'This email is already being used by another account.';
    }

    if (code === 'auth/invalid-email') {
      return 'Please enter a valid doctor email address.';
    }

    if (code === 'auth/weak-password') {
      return 'Password should be at least 6 characters long.';
    }
  }

  return error instanceof Error ? error.message : 'Unable to add doctor right now.';
}

export default function AdminAddDoctorScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const onAddDoctor = async ({
    consultationFee,
    contactNumber,
    department,
    email,
    experience,
    fullName,
    hospital,
    licenseNo,
    password,
    photoUri,
    qualification,
    specialization,
  }: {
    consultationFee: string;
    contactNumber: string;
    department: string;
    email: string;
    experience: string;
    fullName: string;
    hospital: string;
    licenseNo: string;
    password: string;
    photoUri: string;
    qualification: string;
    specialization: string;
  }) => {
    const secondaryAuth = getSecondaryAuth();

    try {
      setLoading(true);

      const userCredential = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        password
      );
      const uploadedPhotoUrl = await uploadImageFromUri(
        photoUri,
        'doctor-photos',
        userCredential.user.uid
      );

      await updateProfile(userCredential.user, { displayName: fullName });

      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        fullName,
        email,
        authEmail: email,
        role: 'doctor',
        specialization,
        experience,
        department,
        qualification,
        licenseNo,
        hospital,
        contactNumber,
        consultationFee,
        photoUri: uploadedPhotoUrl,
        createdAt: serverTimestamp(),
      });

      await signOut(secondaryAuth);

      Alert.alert('Doctor added', 'Doctor account has been created and saved successfully.', [
        {
          text: 'OK',
          onPress: () => router.replace('/admin-view-doctors'),
        },
      ]);
    } catch (error) {
      if (secondaryAuth.currentUser) {
        try {
          await deleteUser(secondaryAuth.currentUser);
        } catch {
          // If rollback fails, keep the original error as the user-facing message.
        }
      }

      const message = getAuthErrorMessage(error);
      Alert.alert('Add doctor failed', message);
    } finally {
      try {
        await signOut(secondaryAuth);
      } catch {
        // Ignore cleanup sign-out errors.
      }

      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar />

        <SafeAreaView style={styles.contentWrap}>
          <DoctorForm
            loading={loading}
            onSubmit={onAddDoctor}
            submitLabel="Add Doctor"
            submittingLabel="Adding Doctor..."
            subtitle="Create a doctor account profile from the admin panel."
            title="Add Doctor"
          />
        </SafeAreaView>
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
});
