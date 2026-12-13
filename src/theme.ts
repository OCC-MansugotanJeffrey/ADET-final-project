export const COLORS = {
  mat: '#efece6',
  floor: '#faf9f5',
  ink: '#1a1a18',
  muted: '#6b6a62',
  line: '#dddac8',
  lineStrong: '#cfcdbf',
  cinnabar: '#b23a2e',
  cinnabarDeep: '#8c2b21',
  cinnabarTint: '#f6e9e6',
  forest: '#2e7d4f',
  forestTint: '#e8f0e8',
  gold: '#c96f1f',
  goldTint: '#f7efdc',
  indigo: '#35597f',
  indigoTint: '#e9edf3',
};

export const RADIUS = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  pill: 999,
};

export const SHADOWS = {
  soft: {
    shadowColor: '#1a1a18',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  card: {
    shadowColor: '#1a1a18',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
};

export const BELT_COLORS: Record<string, string> = {
  white: '#ffffff',
  yellow: '#e8b400',
  green: '#2e7d4f',
  blue: '#35597f',
  red: '#b23a2e',
  brown: '#5b3a21',
  black: '#1a1a18',
  orange: '#c96f1f',
  purple: '#6d3f7d',
};

export function getBeltColor(name?: string | null): string {
  if (!name) return '#d8d6cc';
  return BELT_COLORS[name.trim().toLowerCase()] || '#d8d6cc';
}

export function getContrastText(hex?: string | null): string {
  if (!hex) return COLORS.ink;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return COLORS.ink;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? COLORS.ink : '#ffffff';
}
