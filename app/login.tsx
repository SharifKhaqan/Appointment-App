import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useIsFocused } from '@react-navigation/native';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, limit, onSnapshot, query, where } from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';

import { auth, db } from '../lib/firebase';

type UserRole = 'patient' | 'doctor' | 'admin';
type LoginUserRecord = {
  authEmail?: string;
  role?: UserRole;
};

const roleRoutes: Record<UserRole, '/patient' | '/doctor' | '/admin'> = {
  patient: '/patient',
  doctor: '/doctor',
  admin: '/admin',
};

async function getRoleFromEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const snapshot = await getDocs(
    query(collection(db, 'users'), where('email', '==', normalizedEmail), limit(1))
  );

  if (snapshot.empty) {
    return null;
  }

  return (snapshot.docs[0].data()?.role as UserRole | undefined) ?? 'patient';
}

async function getUserByDisplayEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const snapshot = await getDocs(
    query(collection(db, 'users'), where('email', '==', normalizedEmail), limit(1))
  );

  if (snapshot.empty) {
    return null;
  }

  return snapshot.docs[0].data() as LoginUserRecord;
}

const palette = {
  bg: '#F3FBF6',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2F8F5B',
  greenSoft: '#E7F6EE',
  greenDeep: '#1F6E45',
} as const;

export default function Login() {
  const router = useRouter();
  const isFocused = useIsFocused();
  useColorScheme(); // keep theme hook available for later dark-mode support

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const canSubmit = useMemo(() => {
    return email.trim().length > 0 && password.length > 0 && !loading;
  }, [email, password, loading]);

  useEffect(() => {
    if (errorMsg || successMsg) {
      const timer = setTimeout(() => {
        setErrorMsg('');
        setSuccessMsg('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [errorMsg, successMsg]);

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    let unsubscribeProfile: (() => void) | undefined;

    // Keep login as a routing gate: when auth/profile changes, send the user straight to the right dashboard.
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubscribeProfile?.();

      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);

      unsubscribeProfile = onSnapshot(
        doc(db, 'users', user.uid),
        async (userDoc) => {
          if (!userDoc.exists()) {
            if (user.email) {
              try {
                const roleFromEmail = await getRoleFromEmail(user.email);

                if (roleFromEmail) {
                  router.replace(roleRoutes[roleFromEmail] ?? '/patient');
                  return;
                }
              } catch (error) {
                const message =
                  error instanceof Error
                    ? error.message
                    : 'Unable to verify your account profile right now.';
                setLoading(false);
                setErrorMsg(message);
                return;
              }
            }

            setLoading(false);
            setErrorMsg('Your account profile was not found in the database.');
            return;
          }

          const role = (userDoc.data()?.role as UserRole | undefined) ?? 'patient';

          router.replace(roleRoutes[role] ?? '/patient');
        },
        (error) => {
          const message =
            error instanceof Error ? error.message : 'Unable to sync your profile right now.';
          setLoading(false);
          setErrorMsg(message);
        }
      );
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribeAuth();
    };
  }, [isFocused, router]);

  const onLogin = async () => {
    if (!canSubmit) return;

    setErrorMsg('');
    setSuccessMsg('');
    try {
      setLoading(true);
      const normalizedEmail = email.trim().toLowerCase();

      try {
        await signInWithEmailAndPassword(auth, normalizedEmail, password);
      } catch (directError) {
        // Doctors/admins may log in with a display email while Firebase Auth still uses the original authEmail.
        const userRecord = await getUserByDisplayEmail(normalizedEmail);
        const fallbackAuthEmail = userRecord?.authEmail?.trim().toLowerCase();

        if (!fallbackAuthEmail || fallbackAuthEmail === normalizedEmail) {
          throw directError;
        }

        await signInWithEmailAndPassword(auth, fallbackAuthEmail, password);
      }

      setSuccessMsg('Login successfully! Redirecting...');
    } catch {
      setErrorMsg('Invalid credentials please check your email or password');
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: palette.bg }]}>
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.shell}>
            <View style={styles.logoContainer}>
              <Image source={require('../assets/images/Logo.png')} style={styles.logo} contentFit="contain" contentPosition="center" />
            </View>

            <ScrollView
              style={styles.content}
              contentContainerStyle={styles.contentContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
            {!!errorMsg && (
              <View style={styles.globalErrorBox}>
                <Ionicons name="alert-circle-outline" size={20} color="#B91C1C" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {!!successMsg && (
              <View style={styles.globalSuccessBox}>
                <Ionicons name="checkmark-circle-outline" size={20} color="#15803D" />
                <Text style={styles.successText}>{successMsg}</Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>Sign in to continue</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Email *</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@example.com"
                  placeholderTextColor={palette.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Password *</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Your password"
                    placeholderTextColor={palette.muted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    style={styles.inputField}
                  />
                  <Pressable
                    hitSlop={8}
                    onPress={() => setShowPassword((value) => !value)}
                    style={styles.eyeButton}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={palette.muted}
                    />
                  </Pressable>
                </View>
              </View>

              <Pressable
                onPress={onLogin}
                disabled={!canSubmit}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: canSubmit ? palette.greenDeep : palette.border,
                    opacity: pressed && canSubmit ? 0.92 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: canSubmit ? '#fff' : palette.muted },
                  ]}>
                  {loading ? 'Signing in...' : 'Login'}
                </Text>
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or login with</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.socialRow}>
                <Pressable style={styles.socialBtn}>
                  <Ionicons name="logo-google" size={24} color="#DB4437" />
                </Pressable>
                <Pressable style={styles.socialBtn}>
                  <Ionicons name="logo-facebook" size={24} color="#4267B2" />
                </Pressable>
              </View>

              <View style={styles.footerRow}>
                <Text style={styles.footerText}>New here?</Text>
                <Pressable hitSlop={8} onPress={() => router.push('/register')}>
                  <Text style={styles.link}>Create an account</Text>
                </Pressable>
              </View>
            </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  safe: { flex: 1 },
  bottomSafe: {
    backgroundColor: '#FFFFFF',
  },
  shell: {
    flex: 1,
    gap: 12,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 0,
    paddingHorizontal: 20,
  },
  logo: {
    width: '100%',
    maxWidth: 440,
    height: 180,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 0,
    paddingBottom: 32,
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  card: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 18,
    padding: 18,
    gap: 12,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  title: { color: palette.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: palette.muted, fontSize: 15, marginTop: -8, textAlign: 'center' },
  globalErrorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#B91C1C',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  globalSuccessBox: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#15803D',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  successText: {
    color: '#15803D',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  field: { gap: 6, marginTop: 4 },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: palette.text,
    backgroundColor: '#fff',
  },
  inputWrap: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 10,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputField: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: palette.text,
  },
  eyeButton: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtn: {
    marginTop: 6,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 16, fontWeight: '800' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: palette.border,
  },
  dividerText: {
    paddingHorizontal: 10,
    color: palette.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 6,
  },
  socialBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: palette.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  footerText: { color: palette.muted, fontSize: 14 },
  link: { color: palette.greenDeep, fontSize: 14, fontWeight: '800' },
});
