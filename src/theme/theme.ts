export const colors = {
  forest: '#123D32',
  forestDark: '#0C2B23',
  fresh: '#21865E',
  freshHover: '#196B4A',
  mint: '#E8F3EC',
  sage: '#DCEBE4',
  lime: '#B6D957',
  amber: '#D9A441',
  amberBg: '#FBF4E4',
  amberText: '#7C500A',
  amberBorder: '#EBD09B',
  bg: '#F6F8F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F6F4',
  border: '#DCEBE4',
  text: '#12241D',
  textMuted: '#52685F',
  danger: '#B42318',
  dangerBg: '#FEF3F2',
  dangerBorder: '#FECDCA',
  warn: '#9A6712',
  warnBg: '#FBF4E4',
  success: '#166534',
  successBg: '#E8F3EC',
  info: '#175CD3',
  infoBg: '#EFF8FF',
  infoBorder: '#B2DDFF',
  white: '#FFFFFF',
} as const;

export const categoryColors: Record<string, string> = {
  electricity: '#123D32',
  petrol: '#21865E',
  diesel: '#D9A441',
  public_transport: '#175CD3',
};

export const radii = {
  sm: 8,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const shadows = {
  card: {
    shadowColor: '#123D32',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  modal: {
    shadowColor: '#123D32',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;
