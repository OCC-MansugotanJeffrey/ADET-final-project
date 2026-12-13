import React, { useState } from 'react';
import { Tabs, router } from 'expo-router';
import { TouchableOpacity, Text, View, Alert, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../api';
import { COLORS } from '../../theme';
import { BrandMark } from '../../components/UI';

export default function AdminLayout() {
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
      if (window.confirm('Log out of your instructor account?')) {
        void executeLogout();
      }
      return;
    }
    Alert.alert('Log out?', 'You will need to sign in again to access the dojo dashboard.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void executeLogout() },
    ]);
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.cinnabar,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarStyle: {
          backgroundColor: COLORS.floor,
          borderTopColor: COLORS.line,
          borderTopWidth: 1,
        },
        headerStyle: {
          backgroundColor: COLORS.floor,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.line,
        },
        headerShadowVisible: false,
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
      <Tabs.Screen
        name="students"
        options={{
          title: 'Students',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkmark-circle-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="belts"
        options={{
          title: 'Belts',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="ribbon-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="tests"
        options={{
          title: 'Tests',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trophy-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="users"
        options={{
          title: 'Accounts',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="key-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontWeight: '900',
    fontSize: 15.5,
    color: COLORS.ink,
    letterSpacing: 0.2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginRight: 14,
    backgroundColor: COLORS.cinnabarTint,
    borderWidth: 1,
    borderColor: '#e3c1ba',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.cinnabar,
  },
});
