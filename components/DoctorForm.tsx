import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const palette = {
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

export type DoctorFormValues = {
  fullName: string;
  email: string;
  contactNumber: string;
  qualification: string;
  experience: string;
  specialization: string;
  department: string;
  licenseNo: string;
  hospital: string;
  consultationFee: string;
  photoUri: string;
};

type DoctorFormProps = {
  initialValues?: Partial<DoctorFormValues>;
  loading: boolean;
  requirePassword?: boolean;
  submitLabel: string;
  submittingLabel: string;
  subtitle: string;
  title: string;
  onSubmit: (values: DoctorFormValues & { password: string }) => Promise<void> | void;
};

const defaultValues: DoctorFormValues = {
  fullName: '',
  email: '',
  contactNumber: '',
  qualification: '',
  experience: '',
  specialization: '',
  department: '',
  licenseNo: '',
  hospital: '',
  consultationFee: '',
  photoUri: '',
};

function sanitizePhoneNumber(value: string) {
  return value.replace(/\D/g, '');
}

function sanitizeEmail(value: string) {
  return value.replace(/\s/g, '');
}

export default function DoctorForm({
  initialValues,
  loading,
  requirePassword = true,
  submitLabel,
  submittingLabel,
  subtitle,
  title,
  onSubmit,
}: DoctorFormProps) {
  const resolvedInitialValues = { ...defaultValues, ...initialValues };
  const [name, setName] = useState(resolvedInitialValues.fullName);
  const [email, setEmail] = useState(resolvedInitialValues.email);
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [specialization, setSpecialization] = useState(resolvedInitialValues.specialization);
  const [experience, setExperience] = useState(resolvedInitialValues.experience);
  const [department, setDepartment] = useState(resolvedInitialValues.department);
  const [qualification, setQualification] = useState(resolvedInitialValues.qualification);
  const [licenseNo, setLicenseNo] = useState(resolvedInitialValues.licenseNo);
  const [hospital, setHospital] = useState(resolvedInitialValues.hospital);
  const [contactNumber, setContactNumber] = useState(resolvedInitialValues.contactNumber);
  const [contactNumberInput, setContactNumberInput] = useState(resolvedInitialValues.contactNumber);
  const [consultationFee, setConsultationFee] = useState(resolvedInitialValues.consultationFee);
  const [photoUri, setPhotoUri] = useState(resolvedInitialValues.photoUri);

  useEffect(() => {
    // Re-seed local form state when a new doctor record is loaded for editing.
    setName(resolvedInitialValues.fullName);
    setEmail(resolvedInitialValues.email);
    setSpecialization(resolvedInitialValues.specialization);
    setExperience(resolvedInitialValues.experience);
    setDepartment(resolvedInitialValues.department);
    setQualification(resolvedInitialValues.qualification);
    setLicenseNo(resolvedInitialValues.licenseNo);
    setHospital(resolvedInitialValues.hospital);
    setContactNumber(resolvedInitialValues.contactNumber);
    setContactNumberInput(resolvedInitialValues.contactNumber);
    setConsultationFee(resolvedInitialValues.consultationFee);
    setPhotoUri(resolvedInitialValues.photoUri);
    setEmailTouched(false);
    setPassword('');
    setShowPassword(false);
  }, [
    resolvedInitialValues.consultationFee,
    resolvedInitialValues.contactNumber,
    resolvedInitialValues.department,
    resolvedInitialValues.email,
    resolvedInitialValues.experience,
    resolvedInitialValues.fullName,
    resolvedInitialValues.hospital,
    resolvedInitialValues.licenseNo,
    resolvedInitialValues.photoUri,
    resolvedInitialValues.qualification,
    resolvedInitialValues.specialization,
  ]);

  const trimmedName = name.trim();
  const hasNumberInName = /\d/.test(name);
  const isNameValid = trimmedName.length > 0 && !hasNumberInName;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isPhoneValid = contactNumber.trim().length > 0;
  const hasAlphabetInContactNumber = /[A-Za-z]/.test(contactNumberInput);

  const canSubmit = useMemo(() => {
    // Keep validation centralized so add/edit screens only need to provide submit behavior and labels.
    return (
      isNameValid &&
      isEmailValid &&
      (!requirePassword || password.length > 0) &&
      specialization.trim().length > 0 &&
      experience.trim().length > 0 &&
      department.trim().length > 0 &&
      qualification.trim().length > 0 &&
      licenseNo.trim().length > 0 &&
      hospital.trim().length > 0 &&
      isPhoneValid &&
      consultationFee.trim().length > 0 &&
      photoUri.length > 0 &&
      !loading
    );
  }, [
    consultationFee,
    department,
    experience,
    hospital,
    isEmailValid,
    isNameValid,
    isPhoneValid,
    licenseNo,
    loading,
    password,
    photoUri,
    qualification,
    requirePassword,
    specialization,
  ]);

  const onUploadPicture = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          'Please allow photo library access so you can upload a doctor picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
      });

      if (!result.canceled && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to open the image library right now.';
      Alert.alert('Upload failed', message);
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    await onSubmit({
      fullName: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      specialization: specialization.trim(),
      experience: experience.trim(),
      department: department.trim(),
      qualification: qualification.trim(),
      licenseNo: licenseNo.trim(),
      hospital: hospital.trim(),
      contactNumber: contactNumber.trim(),
      consultationFee: consultationFee.trim(),
      photoUri,
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Doctor name"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
            {name.length > 0 && hasNumberInName ? (
              <Text style={styles.inlineErrorText}>Please enter only letters</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={(value) => setEmail(sanitizeEmail(value))}
              onBlur={() => setEmailTouched(true)}
              placeholder="doctor@example.com"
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
            <Text style={styles.label}>Contact Number</Text>
            <TextInput
              value={contactNumberInput}
              onChangeText={(value) => {
                setContactNumberInput(value);
                setContactNumber(sanitizePhoneNumber(value));
              }}
              placeholder="e.g. +1 234 567 890"
              keyboardType="phone-pad"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
            {contactNumberInput.length > 0 && hasAlphabetInContactNumber ? (
              <Text style={styles.inlineErrorText}>Only numbers are allowed.</Text>
            ) : null}
          </View>

          {requirePassword ? (
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Create password"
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
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Qualification</Text>
            <TextInput
              value={qualification}
              onChangeText={setQualification}
              placeholder="e.g. MBBS, MD"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Experience</Text>
            <TextInput
              value={experience}
              onChangeText={setExperience}
              placeholder="5 years"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Specialization</Text>
            <TextInput
              value={specialization}
              onChangeText={setSpecialization}
              placeholder="Cardiology"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Department</Text>
            <TextInput
              value={department}
              onChangeText={setDepartment}
              placeholder="e.g. Surgery"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>License No</Text>
            <TextInput
              value={licenseNo}
              onChangeText={setLicenseNo}
              placeholder="e.g. MED-12345"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Hospital</Text>
            <TextInput
              value={hospital}
              onChangeText={setHospital}
              placeholder="e.g. City General Hospital"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Consultation Fee</Text>
            <TextInput
              value={consultationFee}
              onChangeText={setConsultationFee}
              placeholder="e.g. $100"
              keyboardType="numeric"
              placeholderTextColor={palette.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Upload Picture</Text>
            <View style={styles.uploadCard}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.previewImage} contentFit="cover" />
              ) : (
                <View style={styles.previewPlaceholder}>
                  <Text style={styles.previewPlaceholderText}>No doctor photo selected</Text>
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
            onPress={() => void handleSubmit()}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.primaryButton,
              { opacity: pressed && canSubmit ? 0.92 : canSubmit ? 1 : 0.55 },
            ]}>
            <Text style={styles.primaryButtonText}>
              {loading ? submittingLabel : submitLabel}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingTop: 0,
    gap: 14,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: -2,
  },
  field: {
    gap: 6,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  inlineErrorText: {
    color: '#B91C1C',
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: palette.text,
    backgroundColor: '#FFFFFF',
  },
  inputWrap: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 10,
    backgroundColor: '#FFFFFF',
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
  uploadCard: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 12,
    backgroundColor: '#F8FCF9',
    gap: 12,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
  },
  previewPlaceholder: {
    height: 180,
    borderRadius: 14,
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
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  uploadButton: {
    backgroundColor: '#DDF3E6',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadPressed: {
    opacity: 0.88,
  },
  uploadButtonText: {
    color: palette.greenDeep,
    fontSize: 15,
    fontWeight: '800',
  },
  primaryButton: {
    marginTop: 6,
    backgroundColor: palette.green,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
