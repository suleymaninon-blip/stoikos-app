import { Platform, type ViewStyle } from 'react-native';
import type { Palette } from '../../constants/themeContext';

// Koç ekranındaki balon/çip/kartların hafif gölgesi (yalnız açık tema).
export const coachShadow = (Colors: Palette): ViewStyle =>
  !Colors.isDark
    ? (Platform.select({
        ios: { shadowColor: '#1D2A2F', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10 },
        android: { elevation: 2 },
        default: {},
      }) as ViewStyle)
    : {};
