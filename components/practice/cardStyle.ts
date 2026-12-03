import { Platform, type ViewStyle } from 'react-native';
import type { Palette } from '../../constants/themeContext';

// Pratik kartlarının ortak zemini: açık temada krem "kâğıt" + doku (PaperBg), koyuda yüzey rengi.
// Doku `PaperBg radius` ile kırpılır; karta overflow:hidden verme (iOS'ta gölgeyi siler).
export const practiceCard = (Colors: Palette): ViewStyle => ({
  backgroundColor: Colors.isDark ? Colors.stone2 : Colors.stone,
  borderRadius: 24,
  padding: 20,
  marginBottom: 18,
  borderWidth: 1,
  borderColor: Colors.overlay(0.06),
});

export const practiceShadow = (Colors: Palette): ViewStyle =>
  !Colors.isDark
    ? (Platform.select({
        ios: { shadowColor: Colors.text, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12 },
        android: { elevation: 2 },
        default: {},
      }) as ViewStyle)
    : {};
