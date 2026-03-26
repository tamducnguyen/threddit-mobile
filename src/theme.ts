import { Platform } from 'react-native';

export type Screen =
  | 'splash'
  | 'login'
  | 'signup'
  | 'verify-email'
  | 'request-reset-password'
  | 'reset-password'
  | 'home'
  | 'reel'
  | 'story-viewer'
  | 'create-content'
  | 'edit-content'
  | 'edit-profile'
  | 'friend-requests'
  | 'friend-list'
  | 'follower-list'
  | 'following-list'
  | 'blocked-users'
  | 'detail-post'
  | 'search'
  | 'notification'
  | 'profile';
export type AuthEntry = 'login' | 'signup';
export type Gender = 'Nam' | 'Nữ' | 'Khác';

export const COLORS = {
  page: '#071120',
  screen: '#0F1723',
  screenAlt: '#0B121E',
  header: 'rgba(10, 18, 30, 0.82)',
  panel: '#131F31',
  panelAlt: '#182334',
  border: '#243041',
  borderSoft: 'rgba(51, 65, 85, 0.55)',
  text: '#FFFFFF',
  muted: '#94A3B8',
  subtle: '#64748B',
  faint: '#475569',
  primary: '#3B82F6',
  primarySoft: 'rgba(59, 130, 246, 0.16)',
  cyan: '#00F2FF',
  success: '#22C55E',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const LOGO_FONT = 'Satisfy_400Regular';
export const TITLE_FONT = 'Pacifico_400Regular';
export const CONTENT_FONT = 'S'

export const ANDROID_TOP_INSET = Platform.OS === 'android' ? 16 : 0;
