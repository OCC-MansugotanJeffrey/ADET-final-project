import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '../api';
import { COLORS } from '../theme';
import { Loading } from '../components/UI';

export default function LoginScreen() {
  const { expired } = useLocalSearchParams<{ expired?: string }>();
  const passwordRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focusedField, setFocusedField] = useState<'user' | 'pass' | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          setChecking(false);
          return;
        }
        const me = await api.get('mobile_login.php?action=me');
        await AsyncStorage.setItem('user', JSON.stringify(me));
        if (me.role === 'head_instructor') {
          router.replace('/(admin)/students');
        } else {
          router.replace('/(student)');
        }
      } catch {
        await AsyncStorage.multiRemove(['token', 'user']);
        setChecking(false);
      }
    })();
  }, []);

  async function handleLogin() {
    if (busy) return;
    if (!username.trim() || !password) {
      setErr('Please enter your username and password.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await api.post('mobile_login.php', {
        username: username.trim(),
        password,
      });
      await AsyncStorage.setItem('token', res.token);
      await AsyncStorage.setItem('user', JSON.stringify(res.user));

      if (res.user.role === 'head_instructor') {
        router.replace('/(admin)/students');
      } else {
        router.replace('/(student)');
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (checking) return <Loading />;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, Platform.OS === 'web' && styles.webCard]}>
          <View style={styles.topAccent} />

          <View style={styles.emblemWrap}>
            <View style={styles.emblem}>
              <Text style={styles.emblemKanji}>帯</Text>
            </View>
            <Text style={styles.brand}>帯SINTURON-TANAW</Text>
            <Text style={styles.subtitle}>Martial Arts Belts Promotion</Text>
          </View>

          {expired === '1' && !err ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                Your session expired. Please sign in again.
              </Text>
            </View>
          ) : null}

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={[
              styles.input,
              Platform.OS === 'web' && (styles.webInputReset as any),
              focusedField === 'user' && styles.inputFocused,
            ]}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            placeholder="Enter your username"
            placeholderTextColor={COLORS.muted}
            value={username}
            onFocus={() => setFocusedField('user')}
            onBlur={() => setFocusedField(null)}
            onChangeText={setUsername}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <Text style={styles.label}>Password</Text>
          <View
            style={[
              styles.passWrap,
              focusedField === 'pass' && styles.inputFocused,
            ]}
          >
            <TextInput
              ref={passwordRef}
              style={[
                styles.passInput,
                Platform.OS === 'web' && (styles.webInputReset as any),
              ]}
              secureTextEntry={!showPass}
              returnKeyType="go"
              placeholder="Enter your password"
              placeholderTextColor={COLORS.muted}
              value={password}
              onFocus={() => setFocusedField('pass')}
              onBlur={() => setFocusedField(null)}
              onChangeText={setPassword}
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPass((p) => !p)}
            >
              <Text style={styles.eyeText}>{showPass ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>

          {err ? (
            <View style={styles.errBox}>
              <Text style={styles.errText}>{err}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.btn, busy && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={busy}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>
              {busy ? 'Signing in...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.footerNote}>
            Instructors & Students · Authorized Dojo Access
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.mat,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.floor,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  webCard: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    padding: 32,
  },
  webInputReset: {
    outlineWidth: 0,
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: COLORS.cinnabar,
  },
  emblemWrap: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  emblem: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: COLORS.cinnabar,
  },
  emblemKanji: {
    fontSize: 26,
    fontWeight: '900',
    color: '#fff',
  },
  brand: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.8,
    color: COLORS.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 14,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: COLORS.mat,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.ink,
    fontSize: 15,
  },
  passWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.mat,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    borderRadius: 10,
  },
  passInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.ink,
    fontSize: 15,
  },
  inputFocused: {
    borderColor: COLORS.ink,
    backgroundColor: COLORS.floor,
  },
  eyeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  eyeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.muted,
  },
  warnBox: {
    backgroundColor: '#fef6e7',
    borderWidth: 1,
    borderColor: '#f5d799',
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  warnText: {
    color: '#8a5a00',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  errBox: {
    backgroundColor: '#fdf2f2',
    borderWidth: 1,
    borderColor: '#f5c2c2',
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
  },
  errText: {
    color: COLORS.cinnabar,
    fontSize: 13,
    fontWeight: '600',
  },
  btn: {
    backgroundColor: COLORS.ink,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 22,
  },
  btnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.4,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 18,
  },
});
