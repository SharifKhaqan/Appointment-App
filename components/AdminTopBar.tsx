import { useRouter } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { signOut } from 'firebase/auth';

import { auth } from '../lib/firebase';
import { Image } from 'expo-image';

const palette = {
  green: '#2E8B57',
  greenDeep: '#1F6E45',
} as const;

type AdminTopBarProps = {
  badgeText?: string;
  rightLabel?: string;
};

export default function AdminTopBar({
  badgeText = 'Admin',
  rightLabel,
}: AdminTopBarProps) {
  const router = useRouter();

  const onLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to log out right now.';
      Alert.alert('Logout failed', message);
    }
  };

  return (
    <View style={styles.navbarFrame}>
      <View style={styles.navbar}>
        <View style={styles.logoContainer}>
          <Image source={require('../assets/images/Logo.png')} style={styles.logo} contentFit="contain" contentPosition="left" />
        </View>

        <View style={styles.navRight}>
          {badgeText ? (
            <View style={styles.rolePill}>
              <Text style={styles.roleText}>{badgeText}</Text>
            </View>
          ) : null}

          {rightLabel ? (
            <Text numberOfLines={2} style={styles.rightLabel}>
              {rightLabel}
            </Text>
          ) : null}

          <Pressable
            onPress={onLogout}
            style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutPressed]}>
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  navbarFrame: {
    backgroundColor: '#F3FBF6',
  },
  navbar: {
    minHeight: 92,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 10,
    backgroundColor: palette.green,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoContainer: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  logo: {
    width: 122,
    height: 122,
    marginTop: -20,
    marginBottom: -20,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
    justifyContent: 'flex-end',
  },
  rolePill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  roleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  rightLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    maxWidth: 96,
    textAlign: 'right',
  },
  logoutButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  logoutPressed: {
    opacity: 0.85,
  },
  logoutText: {
    color: palette.greenDeep,
    fontSize: 14,
    fontWeight: '800',
  },
});
