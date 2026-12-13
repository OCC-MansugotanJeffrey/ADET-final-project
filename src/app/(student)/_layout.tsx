import React, { useState } from 'react';
import { Stack, router } from 'expo-router';
import { TouchableOpacity, Text, View, Alert, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../api';
import { COLORS } from '../../theme';
import { BrandMark } from '../../components/UI';

export default function StudentLayout() {
  const [loggingOut, setLoggingOut] = useState(false);

  async function executeLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await api.post('logout.php', {});
    } catch {}
    await AsyncStorage.multiRemove(['token', 'user']);
    router.replace('/login');
  }

  function confirmLogout() {
    if (loggingOut) return;
    if (Platform.OS === 'web') {
      if (window.confirm('Log out of your student account?')) {
        void executeLogout();
      }
      return;
    }
    Alert.alert('Log out?', 'You will need to sign in again to view your dojo record.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void executeLogout() },
    ]);
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.floor },
        headerShadowVisible: true,
        headerTitle: () => (
          <View style={styles.brandRow}>
            <BrandMark />
            <Text style={styles.brandText}>帯Sinturon Tanaw</Text>
          </View>
        ),
        headerRight: () => (
          <TouchableOpacity
            onPress={confirmLogout}
            disabled={loggingOut}
            activeOpacity={0.8}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={[styles.logoutBtn, loggingOut && { opacity: 0.55 }]}
          >
            <Ionicons name="log-out-outline" size={15} color={COLORS.cinnabar} />
            <Text style={styles.logoutText}>
              {loggingOut ? 'Logging out...' : 'Log out'}
            </Text>
          </TouchableOpacity>
        ),
      }}
    >
      <Stack.Screen name="index" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandText: {
    fontWeight: '900',
    fontSize: 20,
    color: COLORS.ink,
    letterSpacing: 0.2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cinnabarTint,
    borderWidth: 1,
    borderColor: '#e3c1ba',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.cinnabar,
  },
});
