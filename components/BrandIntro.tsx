import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Pressable, Platform } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { appDimensions } from '../constants/layout';
import { Fonts, PALETTES, BRAND_SPLASH } from '../constants/theme';
import { useStyles, type Palette } from '../constants/themeContext';
import { useLang } from '../constants/i18n';
import { usePlus } from '../constants/entitlement';
import { ENFORCE_PLUS_GATE } from '../constants/config';
import { getDailyConcept } from '../constants/content';
import { getResume } from '../constants/resume';
import { bumpIntroStat, isNotificationLaunch } from '../constants/introStats';
import { useReduceMotion } from '../hooks/useReduceMotion';
import StoikosMark from './StoikosMark';

/**
 * Açılış — "Eşik" (30 Kasım 2026; Stoa Yönetim Merkezi önerisi, Süleyman onayı;
 * tasarım https://claude.ai/artifact/MPx1g62XRmj7i5KhgbtCHj).
 *
 * Her soğuk açılışta en çok 1,5 sn ("Bugün" satırı varken 2,5 sn; Hareketi Azalt'ta 0,5 / 1,5 sn): kemer, küre, Ω ve STOIKOS ilk karede hazır; küre bir nefeslik
 * genişler, son ~500 ms'de "Bugün seni bekleyen" satırı çıkar, sonra uygulamaya açılır.
 * - Zemin yerel splash ile aynı (`BRAND_SPLASH`): splash → açılış geçişinde renk sıçramaz. Bilerek temasız
 *   (klasik siyah-altın, `PALETTES.classic`); kapanırken saydamlaşır, altında temanın kendi zemini vardır.
 * - Dokununca ≤300 ms'de atlanır; `onFinish` her durumda yalnız bir kez çağrılır.
 * - Yalnız `opacity`/`transform` (native driver); çizgi çizimi yok.
 * - Hareketi Azalt: tek kare, ≤0,5 sn.
 * - Web'de aynı sekmede yenilemede tekrar oynamaz (sessionStorage).
 * - Satır: yalnız cihazdaki kayıtlardan (sunucuya istek yok); veri 1 sn içinde gelmezse çıkmaz; bildirimden
 *   açılışta çıkmaz (ReminderSync o ekranı açıyor). Plus kapısı açıkken ücretsiz kullanıcıya program günü değil
 *   günün kavramı gösterilir.
 * Önceki "Stoa kapısı" (21 Kasım 2026, ~4,5 sn): docs/acilis/BrandIntro-stoa-kapisi-21-kasim.tsx.txt
 */
const { width, height } = appDimensions();
const C0 = PALETTES.classic;
const MARK = 150;
const TOTAL = 1500;      // açılıştan kapanışın bitişine
const EXIT = 300;        // kapanış (saydamlaşma)
const LINE_AT = 1000;    // satırın belirdiği an (son ~500 ms)
const REDUCED = 500;     // Hareketi Azalt: tek kare süresi
const LINE_EXTRA = 1000; // satır varken okunup dokunulabilsin diye eşik bu kadar uzar (Süleyman, 30 Kasım 2026)
const SEEN_KEY = 'stoikos_intro_seen'; // web sessionStorage

const ARCH_R = Math.round(Math.min(width * 0.34, 136));
const ARCH_W = ARCH_R * 2;
const ARCH_H = Math.round(Math.min(height * 0.56, 470));
const PAD = 2;
const ARCH = `M${PAD} ${ARCH_H + PAD} V${ARCH_R + PAD} A${ARCH_R} ${ARCH_R} 0 0 1 ${ARCH_W + PAD} ${ARCH_R + PAD} V${ARCH_H + PAD}`;
const ARCH_TOP = Math.round(height / 2 - height * 0.03 - 136 - 74);

const webSeen = (): boolean => {
  if (Platform.OS !== 'web') return false;
  try { return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
};
const markWebSeen = () => {
  if (Platform.OS !== 'web') return;
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch {}
};

type Line = { text: string; go: () => void };

export function BrandIntro({ onFinish }: { onFinish: () => void }) {
  const styles = useStyles(makeStyles);
  const { t, lang, ready } = useLang();
  const { plus, loading: plusLoading } = usePlus();
  const reduce = useReduceMotion();

  const [skipAll] = useState(webSeen);
  const [line, setLine] = useState<Line | null>(null);
  const lineRef = useRef<Line | null>(null);
  const showLineAllowed = useRef(true);   // süre dolunca geç gelen veri satır çıkarmasın
  const hasLine = useRef(false);

  const arch = useRef(new Animated.Value(0)).current;
  const breath = useRef(new Animated.Value(1)).current;
  const lineOp = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    markWebSeen();
    onFinish();
  };
  const leave = (ms = EXIT) => {
    if (done.current) return;
    Animated.timing(fade, { toValue: 0, duration: ms, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => finish());
    // Animasyon bir nedenle bitmezse de akış kilitlenmesin.
    setTimeout(finish, ms + 150);
  };

  // Web: aynı sekmede ikinci açılışta hiç gösterme.
  useEffect(() => { if (skipAll) finish(); }, [skipAll]);

  // "Bugün seni bekleyen" satırı — yalnız cihazdaki kayıtlar.
  useEffect(() => {
    if (skipAll || !ready || plusLoading) return;
    let alive = true;
    (async () => {
      const r = await getResume(lang).catch(() => null);
      if (!alive) return;
      const programOk = plus || !ENFORCE_PLUS_GATE;
      let l: Line | null = null;
      if (programOk && r && r.started) {
        const n = r.next + 1;
        const id = r.program.id;
        l = r.waiting
          ? { text: t('intro.todayTomorrow', { n }), go: () => router.push({ pathname: '/programs', params: { open: id } }) }
          : { text: t('intro.todayDay', { title: r.program.title, n }), go: () => router.push({ pathname: '/programs', params: { open: id, day: String(r.next) } }) };
      } else {
        const c = getDailyConcept(lang);
        const para = c.desc.split('\n')[0];
        const first = (para.match(/^[^.!?]*[.!?]/) || [para])[0];
        l = { text: `${c.latin} · ${first}`, go: () => router.push('/practice') };
      }
      lineRef.current = l;
      if (showLineAllowed.current && !isNotificationLaunch()) { hasLine.current = true; setLine(l); }
    })();
    return () => { alive = false; };
  }, [skipAll, ready, plusLoading, plus, lang]);

  // Zaman çizelgesi
  useEffect(() => {
    if (skipAll) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));

    if (reduce) {
      arch.setValue(1);
      breath.setValue(1);
      lineOp.setValue(1);
      at(REDUCED - 150, () => {
        showLineAllowed.current = false;
        if (hasLine.current) at(LINE_EXTRA, () => leave(150)); else leave(150);
      });
      return () => timers.forEach(clearTimeout);
    }

    Animated.timing(arch, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    Animated.sequence([
      Animated.delay(150),
      Animated.timing(breath, { toValue: 1.06, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]).start();
    at(LINE_AT, () => {
      showLineAllowed.current = false;
      Animated.timing(lineOp, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
    at(TOTAL - EXIT, () => { if (hasLine.current) at(LINE_EXTRA, () => leave()); else leave(); });
    return () => timers.forEach(clearTimeout);
  }, [skipAll, reduce]);

  if (skipAll) return null;

  const tapLine = () => {
    const l = lineRef.current;
    if (!l || isNotificationLaunch()) { bumpIntroStat('skipped'); leave(200); return; }
    bumpIntroStat('resumeTapped');
    l.go();
    leave(200);
  };

  return (
    <Animated.View style={[styles.root, { opacity: fade }]} pointerEvents="box-none">
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => { bumpIntroStat('skipped'); leave(200); }}
        accessibilityRole="button"
        accessibilityLabel={t('intro.skip')}
      />
      <Animated.View style={[styles.arch, { opacity: arch }]} pointerEvents="none">
        <Svg width={ARCH_W + PAD * 2} height={ARCH_H + PAD * 2}>
          <Path d={ARCH} fill="none" stroke={C0.goldWarm} strokeOpacity={0.5} strokeWidth={1.2} />
        </Svg>
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View style={{ transform: [{ scale: breath }] }} pointerEvents="none">
          <StoikosMark size={MARK} />
        </Animated.View>
        <Text style={styles.word} pointerEvents="none">STOIKOS</Text>
        <View style={styles.lineSlot} pointerEvents="box-none">
          {line && (
            <Animated.View style={{ opacity: lineOp }}>
              <Pressable onPress={tapLine} style={styles.line} accessibilityRole="button" accessibilityLabel={line.text} hitSlop={8}>
                <Text style={styles.lineText} numberOfLines={2}>{line.text}</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

// Bilerek temasız: renkler klasik paletten (açılış her temada aynı, splash ile birebir).
const makeStyles = (_: Palette) => StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 999, backgroundColor: BRAND_SPLASH },
  arch: { position: 'absolute', top: ARCH_TOP, left: (width - ARCH_W) / 2 - PAD },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: height * 0.06 },
  word: { fontFamily: Fonts.cinzelBold, fontSize: 26, letterSpacing: 9, color: C0.sand3, marginTop: 16, marginLeft: 9 },
  lineSlot: { minHeight: 64, marginTop: 18, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 28 },
  line: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16, backgroundColor: C0.overlay(0.07), maxWidth: Math.min(width - 56, 340) },
  lineText: { fontFamily: Fonts.jost, fontSize: 14, lineHeight: 19, color: C0.text2, textAlign: 'center' },
});
