import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { API_URL } from './config';

async function request(path: string, options: RequestInit = {}) {
  const token = await AsyncStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

    const res = await fetch(`${API_URL}/${path}`, {
    cache: 'no-store',
    ...options,
    headers,
  });


  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error('Server returned an invalid response.');
  }

  if (res.status === 401 && !path.startsWith('mobile_login.php')) {
    await AsyncStorage.multiRemove(['token', 'user']);
    router.replace('/?expired=1');
    throw new Error('Session expired. Please sign in again.');
  }

  if (!res.ok) {
    if (Array.isArray(data?.reasons) && data.reasons.length > 0) {
      throw new Error(`${data.error}:\n• ${data.reasons.join('\n• ')}`);
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

export const api = {
  get: (path: string) => request(path, { method: 'GET' }),
  post: (path: string, body?: any) =>
    request(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: (path: string, body?: any) =>
    request(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  del: (path: string) => request(path, { method: 'DELETE' }),
  list: (path: string, params: Record<string, any> = {}) => {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== '' && v !== undefined && v !== null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    return request(qs ? `${path}?${qs}` : path, { method: 'GET' });
  },
};
