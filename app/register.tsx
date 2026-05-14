import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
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
import { createUserWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';

import { auth, db } from '../lib/firebase';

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

function sanitizeEmail(value: string) {
  return value.replace(/\s/g, '');
}

export default function Register() {
  const router = useRouter();
  useColorScheme(); // keep theme hook available for later dark-mode support

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const trimmedName = fullName.trim();
  const hasNumberInName = /\d/.test(fullName);
  const isNameValid = trimmedName.length > 0 && !hasNumberInName;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordsMatch = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;

  const canSubmit = useMemo(() => {
    return (
      isNameValid &&
      isEmailValid &&
      password.length > 0 &&
      passwordsMatch &&
      !loading
    );
  }, [isNameValid, isEmailValid, password, passwordsMatch, loading]);

  useEffect(() => {
    if (errorMsg || successMsg) {
      const timer = setTimeout(() => {
        setErrorMsg('');
        setSuccessMsg('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [errorMsg, successMsg]);

  const onUploadPicture = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setErrorMsg('Please allow photo library access so you can upload a picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });

      if (!result.canceled && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to open the image library right now.';
      setErrorMsg(message);
    }
  };

  const onRegister = async () => {
    if (!canSubmit) return;

    setErrorMsg('');
    setSuccessMsg('');
    
    try {
      setLoading(true);
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      
      if (trimmedName) {
        await updateProfile(userCredential.user, { displayName: trimmedName });
      }
      
      // Every screen reads profile details from the users collection, so registration creates that record immediately.
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        fullName: trimmedName,
        email: email.trim().toLowerCase(),
        authEmail: email.trim().toLowerCase(),
        role: 'patient',
        photoUri, // Save optional photo
        createdAt: serverTimestamp(),
      });
      
      await signOut(auth);
      setSuccessMsg('Your account has been created successfully! Redirecting...');
      
      // Leave a short pause so the success message is visible before redirecting to login.
      setTimeout(() => {
        router.replace('/login');
      }, 1500);
      
    } catch {
      setErrorMsg('Unable to register. Please check your details and try again.');
    } finally {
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
              <Text style={styles.title}>Create account</Text>
              <Text style={styles.subtitle}>It only takes a minute</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Full name *</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your name"
                  placeholderTextColor={palette.muted}
                  style={styles.input}
                />
                {fullName.length > 0 && hasNumberInName ? (
                  <Text style={styles.inlineErrorText}>Please enter only letters</Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Email *</Text>
                <TextInput
                  value={email}
                  onChangeText={(value) => setEmail(sanitizeEmail(value))}
                  onBlur={() => setEmailTouched(true)}
                  placeholder="name@example.com"
                  placeholderTextColor={palette.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
                {emailTouched && email.length > 0 && !isEmailValid ? (
                  <Text style={styles.inlineErrorText}>Please enter a valid email address.</Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Password *</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Create a password"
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

              <View style={styles.field}>
                <Text style={styles.label}>Confirm password *</Text>
                <View
                  style={[
                    styles.inputWrap,
                    confirmPassword.length === 0
                      ? null
                      : passwordsMatch
                        ? styles.inputOk
                        : styles.inputBad,
                  ]}>
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Re-enter password"
                    placeholderTextColor={palette.muted}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    style={styles.inputField}
                  />
                  <Pressable
                    hitSlop={8}
                    onPress={() => setShowConfirmPassword((value) => !value)}
                    style={styles.eyeButton}>
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={palette.muted}
                    />
                  </Pressable>
                </View>
                {confirmPassword.length > 0 && !passwordsMatch ? (
                  <Text style={styles.inlineErrorText}>Passwords do not match.</Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Profile Picture (Optional)</Text>
                <View style={styles.uploadCard}>
                  {photoUri ? (
                    <Image source={{ uri: photoUri }} style={styles.previewImage} contentFit="cover" />
                  ) : (
                    <View style={styles.previewPlaceholder}>
                      <Text style={styles.previewPlaceholderText}>No photo selected</Text>
                    </View>
                  )}

                  <Pressable
                    onPress={onUploadPicture}
                    disabled={loading}
                    style={({ pressed }) => [styles.uploadButton, pressed && styles.uploadPressed]}>
                    <Text style={styles.uploadButtonText}>
                      {photoUri ? 'Change Picture' : 'Upload Picture'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <Pressable
                onPress={onRegister}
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
                  {loading ? 'Creating account...' : 'Register'}
                </Text>
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or Register with</Text>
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
                <Text style={styles.footerText}>Already have an account?</Text>
                <Pressable hitSlop={8} onPress={() => router.replace('/login')}>
                  <Text style={styles.link}>Login</Text>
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
    paddingBottom: 20,
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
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
    maxWidth: 560,
    alignSelf: 'center',
    width: '100%',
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
    maxWidth: 560,
    alignSelf: 'center',
    width: '100%',
  },
  successText: {
    color: '#15803D',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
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
  inputOk: {
    borderColor: '#86EFAC',
  },
  inputBad: {
    borderColor: '#FCA5A5',
  },
  inlineErrorText: {
    color: '#B91C1C',
    fontSize: 12.5,
    fontWeight: '600',
  },
  uploadCard: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#F8FCF9',
    gap: 10,
  },
  previewImage: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  previewPlaceholder: {
    height: 120,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B7DEC8',
    backgroundColor: '#ECF8F1',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  previewPlaceholderText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  uploadButton: {
    backgroundColor: '#DDF3E6',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadPressed: {
    opacity: 0.88,
  },
  uploadButtonText: {
    color: palette.greenDeep,
    fontSize: 14,
    fontWeight: '700',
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
    marginTop: 6,
  },
  footerText: { color: palette.muted, fontSize: 14 },
  link: { color: palette.greenDeep, fontSize: 14, fontWeight: '800' },
});
