import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { addDoc, collection, doc, onSnapshot, query, where, getDocs } from 'firebase/firestore';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
} from 'react-native';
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
  greenSoft: '#ECF8F1',
} as const;

const ACTIVE_APPOINTMENT_STATUSES = ['upcoming', 'pending', 'approved'] as const;

const buildAppointmentDateTime = (
  year: number,
  month: number,
  date: number,
  time: string,
  period: 'AM' | 'PM'
) => {
  const [hourValue, minuteValue] = time.split(':').map(Number);
  const hour24 = (hourValue % 12) + (period === 'PM' ? 12 : 0);

  return new Date(year, month, date, hour24, minuteValue, 0, 0);
};

const isAvailableAppointmentSlot = (
  year: number,
  month: number,
  date: number,
  time: string,
  period: 'AM' | 'PM',
  now: Date
) => buildAppointmentDateTime(year, month, date, time, period).getTime() >= now.getTime();

type DoctorRecord = {
  id: string;
  email?: string;
  experience?: string;
  fullName?: string;
  photoUri?: string;
  specialization?: string;
  department?: string;
  qualification?: string;
  licenseNo?: string;
  hospital?: string;
  contactNumber?: string;
  consultationFee?: string;
};

type SwipeBookOptionProps = {
  icon: 'location-sharp' | 'videocam' | 'chevron-forward';
  isBooked: boolean;
  label: string;
  onBook: () => void;
  onUnbook?: () => void;
  variant?: 'active' | 'default';
  resetTrigger?: number;
};

function SwipeBookOption({
  icon,
  isBooked,
  label,
  onBook,
  onUnbook,
  variant = 'default',
  resetTrigger,
}: SwipeBookOptionProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useState(() => new Animated.Value(0))[0];
  const knobSize = 36;
  const maxOffset = Math.max(0, trackWidth - knobSize - 10);

  useEffect(() => {
    // Snap the draggable knob to the selected side whenever booking state changes from UI or alert reset.
    Animated.spring(translateX, {
      toValue: isBooked ? maxOffset : 0,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  }, [isBooked, maxOffset, translateX, resetTrigger]);

  const onLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 4,
    onPanResponderMove: (_, gestureState) => {
      const startValue = isBooked ? maxOffset : 0;
      const nextValue = Math.min(Math.max(startValue + gestureState.dx, 0), maxOffset);
      translateX.setValue(nextValue);
    },
    onPanResponderRelease: (_, gestureState) => {
      const startValue = isBooked ? maxOffset : 0;
      const finalValue = startValue + gestureState.dx;
      const shouldBook = finalValue > maxOffset * 0.55;

      Animated.spring(translateX, {
        toValue: shouldBook ? maxOffset : 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();

      if (shouldBook && !isBooked) {
        onBook();
      } else if (!shouldBook && isBooked && onUnbook) {
        onUnbook();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(translateX, {
        toValue: isBooked ? maxOffset : 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    },
  });

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.modeOption,
        variant === 'active' ? styles.modeOptionActive : null,
        isBooked ? styles.modeOptionBooked : null,
      ]}>
      <View style={styles.modeContent}>
        <Text style={styles.modeHint}>{isBooked ? 'Appointment Booked' : ''}</Text>
        {!isBooked ? <Text style={styles.modeLabel}>{label}</Text> : null}
      </View>

      <View pointerEvents="box-none" style={styles.modeKnobRail}>
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.modeKnob,
            variant === 'active' ? styles.modeKnobActive : styles.modeKnobMuted,
            { transform: [{ translateX }] },
          ]}>
          <Ionicons name={icon} size={21} color={variant === 'active' ? '#1F6E45' : '#426B57'} />
        </Animated.View>
      </View>
    </View>
  );
}

function SwipeToBookSlider({
  isBooked,
  onSwipe,
  resetTrigger,
}: {
  isBooked: boolean;
  onSwipe: () => void;
  resetTrigger: number;
}) {
  const pan = useRef(new Animated.ValueXY()).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const thumbWidth = 52;
  const maxTranslateX = Math.max(0, trackWidth - thumbWidth - 8);

  useEffect(() => {
    if (isBooked) {
      Animated.spring(pan, {
        toValue: { x: maxTranslateX, y: 0 },
        useNativeDriver: false,
      }).start();
    } else {
      Animated.spring(pan, {
        toValue: { x: 0, y: 0 },
        useNativeDriver: false,
      }).start();
    }
  }, [isBooked, maxTranslateX, pan, resetTrigger]);

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => !isBooked,
    onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 4,
    onPanResponderMove: (e, gestureState) => {
      if (isBooked) return;
      if (gestureState.dx > 0 && gestureState.dx < maxTranslateX) {
        pan.setValue({ x: gestureState.dx, y: 0 });
      }
    },
    onPanResponderRelease: (e, gestureState) => {
      if (isBooked) return;
      if (gestureState.dx > maxTranslateX * 0.65) {
        Animated.timing(pan, {
          toValue: { x: maxTranslateX, y: 0 },
          duration: 200,
          useNativeDriver: false,
        }).start(() => {
          onSwipe();
        });
      } else {
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
        }).start();
      }
    },
  });

  return (
    <View style={styles.actionSwipeTrack} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
      <Text style={styles.actionSwipeText}>{isBooked ? 'Appointment Booked' : 'Swipe to Book Appointment'}</Text>
      <Animated.View
        style={[
          styles.actionSwipeThumb,
          { transform: [{ translateX: pan.x }] },
          isBooked && { backgroundColor: '#1F6E45' },
        ]}
        {...panResponder.panHandlers}>
        {isBooked ? (
          <Ionicons name="checkmark" size={26} color="#FFF" />
        ) : (
          <Ionicons name="chevron-forward" size={26} color="#1F6E45" />
        )}
      </Animated.View>
    </View>
  );
}

type DaysListProps = {
  daysArray: { dayStr: string; dateNum: number; month: number; year: number }[];
  selectedDate: number;
  selectedMonth: number;
  selectedYear: number;
  onSelectDate: (day: { dateNum: number; month: number; year: number }) => void;
};

function DaysList({ daysArray, selectedDate, selectedMonth, selectedYear, onSelectDate }: DaysListProps) {
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ x: 0, animated: true });
    }, 100);
  }, [daysArray]);

  return (
    <ScrollView
      ref={scrollViewRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.daysContainer}
      style={styles.daysScroll}>
      {daysArray.map((day) => {
        const isSelected = selectedDate === day.dateNum && selectedMonth === day.month && selectedYear === day.year;
        return (
          <TouchableOpacity
            key={`${day.year}-${day.month}-${day.dateNum}`}
            style={[styles.dayCard, isSelected && styles.dayCardActive]}
            onPress={() => onSelectDate(day)}>
            <Text style={[styles.dayStr, isSelected && styles.dayStrActive]}>{day.dayStr}</Text>
            <Text style={[styles.dateNum, isSelected && styles.dateNumActive]}>{day.dateNum}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export default function PatientBookAppointmentsScreen() {
  const router = useRouter();
  const timeScrollRef = useRef<ScrollView>(null);
  const [patientName, setPatientName] = useState('Patient');
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [currentDoctorIndex, setCurrentDoctorIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<Record<string, 'inClinic' | 'virtual' | null>>({});
  const [confirmedBookings, setConfirmedBookings] = useState<Record<string, boolean>>({});
  const formattedPatientName = patientName.trim().replace(/\s+/, '\n');
  const [now, setNow] = useState(() => new Date());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<number>(now.getDate());
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>('AM');
  const [selectedTime, setSelectedTime] = useState<string>('09:00');
  const [alertState, setAlertState] = useState<{visible: boolean; type: 'success' | 'error'; title: string; message: string}>({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });
  const [resetSwipeCounter, setResetSwipeCounter] = useState(0);

  const showAlert = (type: 'success' | 'error', title: string, message: string) => {
    setAlertState({ visible: true, type, title, message });
  };

  const hideAlert = () => {
    setAlertState((prev) => ({ ...prev, visible: false }));
    // Bump this counter so the swipe controls visually reset after an error/success modal is dismissed.
    setResetSwipeCounter((prev) => prev + 1);
  };

  const generateTimeSlots = (year: number, month: number, date: number, period: 'AM' | 'PM') => {
    const slots: string[] = [];
    for (let i = 0; i < 12; i++) {
      const hour = i === 0 ? 12 : i;
      const hourStr = hour < 10 ? `0${hour}` : `${hour}`;
      const hourSlots = [`${hourStr}:00`, `${hourStr}:30`];
      slots.push(
        ...hourSlots.filter((time) =>
          isAvailableAppointmentSlot(year, month, date, time, period, now)
        )
      );
    }
    return slots;
  };

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayDate = now.getDate();
  const todayHasAvailableSlots = isAvailableAppointmentSlot(currentYear, currentMonth, todayDate, '11:30', 'PM', now);
  const firstAvailableDay = useMemo(
    () => new Date(currentYear, currentMonth, todayDate + (todayHasAvailableSlots ? 0 : 1)),
    [currentMonth, currentYear, todayDate, todayHasAvailableSlots]
  );
  const amTimeSlots = generateTimeSlots(selectedYear, selectedMonth, selectedDate, 'AM');
  const pmTimeSlots = generateTimeSlots(selectedYear, selectedMonth, selectedDate, 'PM');
  const timeSlots = selectedPeriod === 'AM' ? amTimeSlots : pmTimeSlots;
  const selectedMonthStart = useMemo(
    () => new Date(selectedYear, selectedMonth, 1),
    [selectedMonth, selectedYear]
  );
  const currentMonthStart = useMemo(
    () => new Date(firstAvailableDay.getFullYear(), firstAvailableDay.getMonth(), 1),
    [firstAvailableDay]
  );
  const firstVisibleDay =
    selectedMonthStart.getTime() <= currentMonthStart.getTime() ? firstAvailableDay : selectedMonthStart;
  const canGoPreviousMonth = selectedMonthStart.getTime() > currentMonthStart.getTime();
  const canGoNextMonth = true;
  const daysArray = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(
      firstVisibleDay.getFullYear(),
      firstVisibleDay.getMonth(),
      firstVisibleDay.getDate() + i
    );
    return {
      dayStr: weekDays[date.getDay()],
      dateNum: date.getDate(),
      month: date.getMonth(),
      year: date.getFullYear(),
    };
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const selectedDateTime = new Date(selectedYear, selectedMonth, selectedDate).getTime();
    const firstAvailableTime = new Date(
      firstAvailableDay.getFullYear(),
      firstAvailableDay.getMonth(),
      firstAvailableDay.getDate()
    ).getTime();
    const selectedIsVisible = daysArray.some(
      (day) => selectedYear === day.year && selectedMonth === day.month && selectedDate === day.dateNum
    );

    if (selectedDateTime < firstAvailableTime || !selectedIsVisible) {
      const firstDay = daysArray[0];
      setSelectedYear(firstDay.year);
      setSelectedMonth(firstDay.month);
      setSelectedDate(firstDay.dateNum);
    }
  }, [daysArray, firstAvailableDay, selectedDate, selectedMonth, selectedYear]);

  useEffect(() => {
    if (timeSlots.length > 0 && !timeSlots.includes(selectedTime)) {
      setSelectedTime(timeSlots[0]);
      return;
    }

    if (timeSlots.length === 0 && selectedPeriod === 'AM' && pmTimeSlots.length > 0) {
      setSelectedPeriod('PM');
      setSelectedTime(pmTimeSlots[0]);
    }
  }, [pmTimeSlots, selectedPeriod, selectedTime, timeSlots]);

  useEffect(() => {
    requestAnimationFrame(() => {
      timeScrollRef.current?.scrollTo({ x: 0, animated: false });
    });
  }, [selectedDate, selectedMonth, selectedYear, selectedPeriod]);

  const selectAppointmentDay = (day: { dateNum: number; month: number; year: number }) => {
    const nextAmSlots = generateTimeSlots(day.year, day.month, day.dateNum, 'AM');
    const nextPmSlots = generateTimeSlots(day.year, day.month, day.dateNum, 'PM');
    const nextPeriod = nextAmSlots.length > 0 ? 'AM' : 'PM';
    const nextSlots = nextPeriod === 'AM' ? nextAmSlots : nextPmSlots;

    setSelectedYear(day.year);
    setSelectedMonth(day.month);
    setSelectedDate(day.dateNum);
    setSelectedPeriod(nextPeriod);

    if (nextSlots.length > 0) {
      setSelectedTime(nextSlots[0]);
    }
  };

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

    const doctorsQuery = query(collection(db, 'users'), where('role', '==', 'doctor'));

    const unsubscribeDoctors = onSnapshot(doctorsQuery, (snapshot) => {
      // Doctor cards update live so new doctors or profile edits appear without a manual refresh.
      const nextDoctors = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<DoctorRecord, 'id'>),
      }));

      setDoctors(nextDoctors);
      setLoading(false);
    });

    return () => {
      unsubscribePatient();
      unsubscribeDoctors();
    };
  }, [router]);

  const goToPreviousMonth = () => {
    if (!canGoPreviousMonth) return;

    const previousMonthDate = new Date(selectedYear, selectedMonth - 1, 1);
    const previousMonthStart = new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth(), 1);
    const firstDay =
      previousMonthStart.getTime() <= currentMonthStart.getTime()
        ? firstAvailableDay
        : previousMonthDate;

    selectAppointmentDay({
      year: firstDay.getFullYear(),
      month: firstDay.getMonth(),
      dateNum: firstDay.getDate(),
    });
  };

  const goToNextMonth = () => {
    if (!canGoNextMonth) return;

    const nextMonthDate = new Date(selectedYear, selectedMonth + 1, 1);

    selectAppointmentDay({
      year: nextMonthDate.getFullYear(),
      month: nextMonthDate.getMonth(),
      dateNum: 1,
    });
  };

  const setDoctorBooking = (doctorId: string, mode: 'inClinic' | 'virtual' | null) => {
    setBookings((current) => ({ ...current, [doctorId]: mode }));
  };

  const setDoctorConfirmed = (doctorId: string, confirmed: boolean) => {
    setConfirmedBookings((current) => ({ ...current, [doctorId]: confirmed }));
  };

  const handleNextDoctor = () => {
    if (currentDoctorIndex < doctors.length - 1) {
      setCurrentDoctorIndex(currentDoctorIndex + 1);
    }
  };

  const handlePrevDoctor = () => {
    if (currentDoctorIndex > 0) {
      setCurrentDoctorIndex(currentDoctorIndex - 1);
    }
  };

  const onBookAppointment = async (doctor: DoctorRecord) => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const mode = bookings[doctor.id];
    if (!mode) {
      showAlert('error', 'Selection Required', 'Please select a booking mode (In-Clinic or Virtual) before booking.');
      return;
    }

    try {
      const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(selectedDate).padStart(2, '0')}`;
      const timeStr = `${selectedTime} ${selectedPeriod}`;

      if (!isAvailableAppointmentSlot(selectedYear, selectedMonth, selectedDate, selectedTime, selectedPeriod, new Date())) {
        showAlert('error', 'Time Slot Expired', 'Please select the next available date and time.');
        return;
      }

      // A patient can only hold one active appointment with the same doctor at a time.
      const existingQuery = query(
        collection(db, 'appointments'),
        where('patientId', '==', currentUser.uid),
        where('doctorId', '==', doctor.id)
      );
      const existingDocs = await getDocs(existingQuery);
      const hasUpcoming = existingDocs.docs.some((d) => ACTIVE_APPOINTMENT_STATUSES.includes(d.data().status));

      if (hasUpcoming) {
        setDoctorConfirmed(doctor.id, true);
        showAlert('error', 'Appointment booked already', 'You have already booked an appointment with this doctor.');
        return;
      }

      // Block double-booking if another active appointment already exists for the chosen doctor/date/time slot.
      const timeConflictQuery = query(
        collection(db, 'appointments'),
        where('doctorId', '==', doctor.id),
        where('date', '==', dateStr),
        where('time', '==', timeStr)
      );
      const timeConflictDocs = await getDocs(timeConflictQuery);
      const hasTimeConflict = timeConflictDocs.docs.some((d) => ACTIVE_APPOINTMENT_STATUSES.includes(d.data().status));

      if (hasTimeConflict) {
        showAlert(
          'error',
          'Time Slot Unavailable',
          'Doctor already had an appointment at this particular time. Select another time please.'
        );
        return;
      }

      await addDoc(collection(db, 'appointments'), {
        patientId: currentUser.uid,
        patientEmail: currentUser.email || '',
        doctorId: doctor.id,
        doctorEmail: doctor.email || '',
        date: dateStr,
        time: timeStr,
        mode: mode,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });

      setDoctorConfirmed(doctor.id, true);
      showAlert('success', 'Success', 'Your appointment has been successfully booked!');
    } catch (error) {
      console.error('Error booking appointment: ', error);
      showAlert('error', 'Error', 'Failed to book appointment. Please try again later.');
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <AdminTopBar badgeText="" rightLabel={formattedPatientName} />

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Loading doctors...</Text>
            <Text style={styles.emptyText}>Doctor profiles are being fetched from Firestore.</Text>
          </View>
        ) : doctors.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No doctors available yet</Text>
            <Text style={styles.emptyText}>
              When the admin adds doctors to Firestore, they will appear here in real time.
            </Text>
          </View>
        ) : (
          (() => {
            const doctor = doctors[currentDoctorIndex];
            return (
              <View key={doctor.id} style={styles.doctorBlock}>
                <View style={styles.card}>
                  <View style={styles.photoPanel}>
                    {doctor.photoUri ? (
                      <Image
                        source={{ uri: doctor.photoUri }}
                        style={styles.photo}
                        contentFit="cover"
                        contentPosition="top"
                      />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <Text style={styles.photoPlaceholderText}>No Photo</Text>
                      </View>
                    )}
                    <View style={styles.photoOverlay} />
                    <View style={styles.photoBadge}>
                      <Text style={styles.photoBadgeTitle}>{doctor.fullName || 'Unnamed Doctor'}</Text>
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <View style={styles.highlightRow}>
                      <View style={styles.highlightChip}>
                        <Text style={styles.highlightLabel}>Department</Text>
                        <Text style={styles.highlightValue}>{doctor.department || 'Not provided'}</Text>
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
                          <Text style={styles.infoLabel}>Qualification</Text>
                          <Text style={styles.infoValue}>{doctor.qualification || 'Not provided'}</Text>
                        </View>
                      </View>

                      <View style={styles.infoItem}>
                        <View style={styles.infoAccent} />
                        <View style={styles.infoCopy}>
                          <Text style={styles.infoLabel}>Consultation Fee</Text>
                          <Text style={styles.infoValue}>
                            {doctor.consultationFee
                              ? doctor.consultationFee.toString().includes('$')
                                ? doctor.consultationFee
                                : `$${doctor.consultationFee}`
                              : 'Not provided'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.paginationRow}>
                  <TouchableOpacity
                    style={[styles.pageButton, currentDoctorIndex === 0 && styles.pageButtonDisabled]}
                    onPress={handlePrevDoctor}
                    disabled={currentDoctorIndex === 0}>
                    <Ionicons name="chevron-back" size={18} color={currentDoctorIndex === 0 ? '#94A3B8' : '#1F6E45'} />
                    <Text style={[styles.pageButtonText, currentDoctorIndex === 0 && styles.pageButtonTextDisabled]}>
                      Previous
                    </Text>
                  </TouchableOpacity>

                  <Text style={styles.pageIndicator}>
                    {currentDoctorIndex + 1} of {doctors.length}
                  </Text>

                  <TouchableOpacity
                    style={[styles.pageButton, currentDoctorIndex === doctors.length - 1 && styles.pageButtonDisabled]}
                    onPress={handleNextDoctor}
                    disabled={currentDoctorIndex === doctors.length - 1}>
                    <Text style={[styles.pageButtonText, currentDoctorIndex === doctors.length - 1 && styles.pageButtonTextDisabled]}>
                      Next
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={currentDoctorIndex === doctors.length - 1 ? '#94A3B8' : '#1F6E45'} />
                  </TouchableOpacity>
                </View>

              <View style={styles.availabilityRow}>
                <View>
                  <Text style={styles.availabilityEyebrow}>Today&apos;s</Text>
                  <Text style={styles.availabilityTitle}>Availability</Text>
                </View>

                <View style={styles.monthSwitcher}>
                  <Text
                    onPress={canGoPreviousMonth ? goToPreviousMonth : undefined}
                    style={[styles.monthArrow, !canGoPreviousMonth && styles.monthArrowDisabled]}>
                    {'<'}
                  </Text>
                  <Text style={styles.monthText}>{monthNames[selectedMonth]}</Text>
                  <Text
                    onPress={canGoNextMonth ? goToNextMonth : undefined}
                    style={[styles.monthArrow, !canGoNextMonth && styles.monthArrowDisabled]}>
                    {'>'}
                  </Text>
                </View>
              </View>

              <View style={styles.modeRow}>
                <SwipeBookOption
                  icon="location-sharp"
                  isBooked={bookings[doctor.id] === 'inClinic'}
                  label="In-Clinic"
                  onBook={() => setDoctorBooking(doctor.id, 'inClinic')}
                  onUnbook={() => setDoctorBooking(doctor.id, null)}
                  variant="active"
                />
                <SwipeBookOption
                  icon="videocam"
                  isBooked={bookings[doctor.id] === 'virtual'}
                  label="Virtual"
                  onBook={() => setDoctorBooking(doctor.id, 'virtual')}
                  onUnbook={() => setDoctorBooking(doctor.id, null)}
                />
              </View>

              <DaysList
                daysArray={daysArray}
                selectedDate={selectedDate}
                selectedMonth={selectedMonth}
                selectedYear={selectedYear}
                onSelectDate={selectAppointmentDay}
              />

              <View style={styles.scheduleRow}>
                <Text style={styles.scheduleTitle}>Schedule</Text>
                
                <View style={styles.amPmToggle}>
                  <TouchableOpacity 
                    style={[styles.amPmOption, selectedPeriod === 'AM' && styles.amPmOptionActive]}
                    onPress={() => setSelectedPeriod('AM')}
                    disabled={amTimeSlots.length === 0}
                  >
                    <Text
                      style={[
                        styles.amPmText,
                        selectedPeriod === 'AM' && styles.amPmTextActive,
                        amTimeSlots.length === 0 && styles.amPmTextDisabled,
                      ]}>
                      AM
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.amPmOption, selectedPeriod === 'PM' && styles.amPmOptionActive]}
                    onPress={() => setSelectedPeriod('PM')}
                    disabled={pmTimeSlots.length === 0}
                  >
                    <Text
                      style={[
                        styles.amPmText,
                        selectedPeriod === 'PM' && styles.amPmTextActive,
                        pmTimeSlots.length === 0 && styles.amPmTextDisabled,
                      ]}>
                      PM
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView
                ref={timeScrollRef}
                key={`${selectedYear}-${selectedMonth}-${selectedDate}-${selectedPeriod}`}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.timeContainer}
                style={styles.timeScroll}>
                {timeSlots.map((time) => {
                  const isSelected = selectedTime === time;
                  return (
                    <TouchableOpacity
                      key={time}
                      style={[styles.timeCard, isSelected && styles.timeCardActive]}
                      onPress={() => setSelectedTime(time)}>
                      <Text style={[styles.timeText, isSelected && styles.timeTextActive]}>{time}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.bookActionRow}>
                <SwipeToBookSlider
                  isBooked={confirmedBookings[doctor.id] === true}
                  onSwipe={() => onBookAppointment(doctor)}
                  resetTrigger={resetSwipeCounter}
                />
              </View>
            </View>
            );
          })()
        )}
      </ScrollView>

      <Modal
        animationType="fade"
        transparent={true}
        visible={alertState.visible}
        onRequestClose={hideAlert}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[styles.modalIconBox, alertState.type === 'success' ? styles.modalIconSuccess : styles.modalIconError]}>
              <Ionicons 
                name={alertState.type === 'success' ? 'checkmark-circle' : 'alert-circle'} 
                size={40} 
                color={alertState.type === 'success' ? '#1F6E45' : '#E11D48'} 
              />
            </View>
            <Text style={styles.modalTitle}>{alertState.title}</Text>
            <Text style={styles.modalMessage}>{alertState.message}</Text>
            
            <TouchableOpacity 
              style={[styles.modalButton, alertState.type === 'success' ? styles.modalButtonSuccess : styles.modalButtonError]} 
              onPress={hideAlert}
            >
              <Text style={styles.modalButtonText}>Okay</Text>
            </TouchableOpacity>
          </View>
        </View>
        </Modal>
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
  doctorBlock: {
    gap: 12,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    marginTop: 2,
    marginBottom: 8,
  },
  pageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E1F3E8',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 4,
  },
  pageButtonDisabled: {
    backgroundColor: '#F1F5F9',
  },
  pageButtonText: {
    color: '#1F6E45',
    fontWeight: '700',
    fontSize: 14,
  },
  pageButtonTextDisabled: {
    color: '#94A3B8',
  },
  pageIndicator: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
    shadowColor: '#7FB698',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  availabilityRow: {
    paddingHorizontal: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  availabilityEyebrow: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  availabilityTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '600',
  },
  monthSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4FBF7',
    borderWidth: 1,
    borderColor: '#D6ECDD',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  monthArrow: {
    color: palette.greenDeep,
    fontSize: 16,
    fontWeight: '800',
    paddingHorizontal: 4,
  },
  monthArrowDisabled: {
    color: '#A7B7AE',
  },
  monthText: {
    color: palette.greenDeep,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 48,
    textAlign: 'center',
  },
  daysScroll: {
    marginHorizontal: -20,
  },
  daysContainer: {
    paddingHorizontal: 26,
    gap: 10,
    paddingBottom: 4,
  },
  dayCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F4FBF7',
    borderWidth: 1,
    borderColor: '#D7E9DE',
    minWidth: 56,
  },
  dayCardActive: {
    backgroundColor: '#E1F3E8',
    borderColor: '#BFDCCB',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  dayStr: {
    fontSize: 13,
    color: '#7A8F86',
    fontWeight: '600',
    marginBottom: 6,
  },
  dayStrActive: {
    color: '#1F6E45',
  },
  dateNum: {
    fontSize: 18,
    color: '#426B57',
    fontWeight: '700',
  },
  dateNumActive: {
    color: '#1F6E45',
    fontWeight: '800',
  },
  modeRow: {
    paddingHorizontal: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  modeOption: {
    flex: 1,
    minWidth: 140,
    minHeight: 52,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D7E9DE',
    backgroundColor: '#F4FBF7',
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  modeOptionActive: {
    backgroundColor: '#E1F3E8',
    borderColor: '#BFDCCB',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  modeOptionBooked: {
    borderColor: '#95C9AB',
    backgroundColor: '#DFF1E6',
  },
  modeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeHint: {
    color: '#7A8F86',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 14,
  },
  modeLabel: {
    color: '#426B57',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  modeKnob: {
    position: 'absolute',
    left: 5,
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  modeKnobRail: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
  },
  modeKnobActive: {
    backgroundColor: '#FFFFFF',
  },
  modeKnobMuted: {
    backgroundColor: '#FFFFFF',
  },
  scheduleRow: {
    paddingHorizontal: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  scheduleTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
  },
  amPmToggle: {
    flexDirection: 'row',
    backgroundColor: '#F4FBF7',
    borderWidth: 1,
    borderColor: '#D6ECDD',
    borderRadius: 999,
  },
  amPmOption: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  amPmOptionActive: {
    backgroundColor: '#E1F3E8',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  amPmText: {
    fontSize: 13,
    color: '#7A8F86',
    fontWeight: '700',
  },
  amPmTextActive: {
    color: '#1F6E45',
  },
  amPmTextDisabled: {
    color: '#B7C6BE',
  },
  timeScroll: {
    marginHorizontal: -20,
    marginTop: 8,
  },
  timeContainer: {
    paddingHorizontal: 26,
    gap: 10,
    paddingBottom: 4,
  },
  timeCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F4FBF7',
    borderWidth: 1,
    borderColor: '#D7E9DE',
  },
  timeCardActive: {
    backgroundColor: '#E1F3E8',
    borderColor: '#BFDCCB',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  timeText: {
    fontSize: 15,
    color: '#7A8F86',
    fontWeight: '700',
  },
  timeTextActive: {
    color: '#1F6E45',
    fontWeight: '800',
  },
  bookActionRow: {
    paddingHorizontal: 6,
    marginTop: 16,
    marginBottom: 4,
  },
  photoPanel: {
    position: 'relative',
    backgroundColor: '#D9EDE3',
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: 180,
    backgroundColor: '#E2E8F0',
  },
  photoPlaceholder: {
    width: '100%',
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4EC',
  },
  photoPlaceholderText: {
    color: palette.greenDeep,
    fontSize: 16,
    fontWeight: '800',
  },
  photoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.12)',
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
  cardBody: {
    padding: 16,
    gap: 14,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalIconSuccess: {
    backgroundColor: '#E1F3E8',
  },
  modalIconError: {
    backgroundColor: '#FFE4E6',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  modalButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 999,
    width: '100%',
  },
  modalButtonSuccess: {
    backgroundColor: '#1F6E45',
  },
  modalButtonError: {
    backgroundColor: '#E11D48',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  actionSwipeTrack: {
    width: '100%',
    height: 60,
    backgroundColor: '#E8F4EC',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    borderWidth: 1,
    borderColor: '#D9EDE2',
  },
  actionSwipeText: {
    color: '#1F6E45',
    fontSize: 15,
    fontWeight: '700',
    position: 'absolute',
    paddingHorizontal: 58,
    textAlign: 'center',
  },
  actionSwipeThumb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    position: 'absolute',
    left: 4,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2E8B57',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
});
