import { Platform } from 'react-native';

export const API_URL =
  Platform.OS === 'web'
    ? '/api'
    : 'http://sinturontanaw.atwebpages.com/sinturon_mobile_api';
