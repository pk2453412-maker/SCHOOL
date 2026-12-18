export const spacingScale = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radiusScale = {
  xs: 4,
  sm: 8,
  md: 10,
  lg: 12,
  sheet: 24,
  pill: 999,
} as const;

export const touchTargetScale = {
  androidMinDp: 48,
  iosMinPt: 44,
  controlHeight: 48,
  compactControlHeight: 44,
  listRowMinHeight: 54,
  iconButtonSize: 44,
  tabBarHeight: 60,
} as const;

export const layoutConstraints = {
  screenHorizontalPadding: 16,
  tabletMaxContentWidth: 680,
  authMaxContentWidth: 440,
} as const;
