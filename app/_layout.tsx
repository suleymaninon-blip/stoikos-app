import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Cinzel_400Regular, Cinzel_600SemiBold } from '@expo-google-fonts/cinzel';
import { CormorantGaramond_400Regular, CormorantGaramond_400Regular_Italic } from '@expo-google-fonts/cormorant-garamond';
import { Jost_300Light, Jost_400Regular, Jost_500Medium } from '@expo-google-fonts/jost';
import * as SplashScreen from 'expo-splash-screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LanguageProvider } from '../constants/i18n';
import { ThemeProvider, useTheme } from '../constants/themeContext';
import { EntitlementProvider } from '../constants/entitlement';
import { BrandIntro } from '../components/BrandIntro';
import { markIntroDone } from '../constants/introSignal';
import { Onboarding } from '../components/Onboarding';
import { FirstBreath } from '../components/FirstBreath';
import { bumpIntroStat } from '../constants/introStats';
import { ReminderSync } from '../components/ReminderSync';
import { registerServiceWorker } from '../constants/registerSW';
import { installWebColumn } from '../constants/layout';
import { ONBOARDED_KEY, FIRST_BREATH_KEY, onReplayOnboarding, notifyOnboardingDone } from '../constants/onboarding';

SplashScreen.preventAutoHideAsync();
registerServiceWorker(); // web'de otomatik güncelleme; native'de no-op
installWebColumn();      // masaüstü tarayıcıda telefon genişliğinde sütun; native'de no-op

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Cinzel_400Regular, Cinzel_600SemiBold,
    CormorantGaramond_400Regular, CormorantGaramond_400Regular_Italic,
    Jost_300Light, Jost_400Regular, Jost_500Medium,
  });

  const [introDone, setIntroDone] = useState(false);
  const [onboarded, setOnboarded] = useState<boolean | null>(null); // null = yükleniyor
  // İlk nefes (30 Kasım 2026): yalnız ilk kurulumda, tanıtımdan önce. null = yükleniyor.
  const [firstBreath, setFirstBreath] = useState<boolean | null>(null);

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY)
      .then((v) => setOnboarded(v === '1'))
      .catch(() => setOnboarded(true)); // hata olursa gösterme
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(FIRST_BREATH_KEY)
      .then((v) => setFirstBreath(v === '1'))
      .catch(() => setFirstBreath(true));
  }, []);

  // "Tanıtımı tekrar göster" (İlerleme ekranı) tetiklenince onboarding'i yeniden aç.
  // Kullanıcı kararı (30 Kasım 2026): ilk nefes de yeniden gösterilir.
  useEffect(() => onReplayOnboarding(() => { setOnboarded(false); setFirstBreath(false); }), []);

  const finishFirstBreath = (r: 'done' | 'skipped') => {
    setFirstBreath(true);
    AsyncStorage.setItem(FIRST_BREATH_KEY, '1').catch(() => {});
    bumpIntroStat(r === 'done' ? 'firstBreathDone' : 'firstBreathSkipped');
  };

  const finishOnboarding = () => {
    setOnboarded(true);
    AsyncStorage.setItem(ONBOARDED_KEY, '1').catch(() => {}).finally(notifyOnboardingDone);
  };

  if (!fontsLoaded) return null;

  const showFirstBreath = introDone && onboarded === false && firstBreath === false;
  const showOnboarding = introDone && onboarded === false && firstBreath === true;

  return (
    <ThemeProvider>
      <LanguageProvider>
        <EntitlementProvider>
          <ThemedStack />
          <ReminderSync />
          {showFirstBreath && <FirstBreath onDone={finishFirstBreath} />}
          {showOnboarding && <Onboarding onDone={finishOnboarding} />}
          {!introDone && <BrandIntro onFinish={() => { setIntroDone(true); markIntroDone(); }} />}
        </EntitlementProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

/** Durum çubuğu ve ekran zemini seçili temaya uyar (açık temada koyu saat/pil simgeleri). */
function ThemedStack() {
  const { C } = useTheme();
  return (
    <>
      <StatusBar style={C.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="journal" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="help" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="sieve" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="programs" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="wallpaper" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="challenge" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="challenge-admin" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}
