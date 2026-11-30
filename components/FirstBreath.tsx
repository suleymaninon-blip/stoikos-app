import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Pressable, AccessibilityInfo, Platform } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useAppDimensions } from '../constants/layout';
import { Fonts, PALETTES, BRAND_SPLASH } from '../constants/theme';
import { useStyles, type Palette } from '../constants/themeContext';
import { useLang } from '../constants/i18n';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { CalmPressable } from './CalmPressable';
import { MARK_CENTER, MARK_PATH, MARK_PATH_LEN, MARK_VIEWBOX } from './StoikosMark';

/**
 * İlk nefes (30 Kasım 2026; yalnız ilk kurulumda, tanıtımdan önce; tasarım
 * https://claude.ai/artifact/MPx1g62XRmj7i5KhgbtCHj). Kullanıcı logoyu kendi nefesiyle kurar:
 * basılı tutarken (~4 sn) altı yaprak yükselip açılır; bırakınca uzun nefes verirken (~6 sn) dönerek
 * küreye toplanır ve Ω çizilir. Ardından tek soru (yazara atfedilmez), sonra tanıtım.
 * - "Şimdilik geç" hep görünür. 3 sn dokunulmazsa ipucu, 7 sn'de bir kez kendiliğinden ("Birlikte yapalım").
 * - Ekran okuyucu açıkken tek dokunuş (ya da erişilebilirlik eylemi) nefesi baştan sona kendiliğinden yürütür.
 * - Hareketi Azalt: yapraklar yok, küre yerinde; ilerleme soluklaşma ve metinle.
 * - Ses ve titreşim yok. Yeni paket yok (onPressIn/onPressOut). Yaprak hareketi native driver; Ω çizimi
 *   (strokeDashoffset) JS sürücüsünde, yalnız 0,9 sn ve bir kez.
 * - Bilerek temasız: Eşik ile aynı zemin ve klasik altın.
 */
const C0 = PALETTES.classic;
const IN = 4000;
const OUT = 6000;
const MIN_HOLD = 0.35;     // bundan kısa basış nefes sayılmaz
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Mode = 'idle' | 'inhale' | 'sink' | 'exhale' | 'omega' | 'done';

export function FirstBreath({ onDone }: { onDone: (r: 'done' | 'skipped') => void }) {
  const styles = useStyles(makeStyles);
  const { t } = useLang();
  const reduce = useReduceMotion();
  const { width, height } = useAppDimensions();

  const D = Math.min(width * 0.72, 300);   // nefes dairesi
  const P = D * 0.28;                      // yaprak çapı
  const SPREAD = D * 0.2;
  const RISE = Math.round(height * 0.2);
  const MARK = D * 0.62;                   // küre + Ω; küre çapı MARK × 0,4

  const [stage, setStage] = useState<'breath' | 'question'>('breath');
  const [text, setText] = useState(t('fb.hold'));
  const [hint, setHint] = useState('');
  const [sr, setSr] = useState(false);

  const phase = useRef(new Animated.Value(0)).current;   // 0 → 1 nefes al, 1 → 2 nefes ver
  const omega = useRef(new Animated.Value(0)).current;   // Ω çizimi (JS)
  const fade = useRef(new Animated.Value(1)).current;
  const qIn = useRef(new Animated.Value(0)).current;
  const cur = useRef(0);
  const mode = useRef<Mode>('idle');
  const holding = useRef(false);
  const autoUsed = useRef(false);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ended = useRef(false);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const later = (ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); };

  useEffect(() => {
    const id = phase.addListener(({ value }) => { cur.current = value; });
    // Web'de ekran okuyucu algılanamıyor (react-native-web hep `true` döner): orada basılı tutma kullanılır.
    const sub = Platform.OS === 'web' ? null : AccessibilityInfo.addEventListener('screenReaderChanged', setSr);
    if (Platform.OS !== 'web') AccessibilityInfo.isScreenReaderEnabled().then(setSr).catch(() => {});
    armIdle();
    return () => { phase.removeListener(id); sub?.remove?.(); clearTimers(); anim.current?.stop(); };
  }, []);

  function armIdle() {
    clearTimers();
    later(3000, () => { if (mode.current === 'idle') setHint(t('fb.idle')); });
    later(7000, () => { if (mode.current === 'idle' && !autoUsed.current) together(); });
  }

  function run(a: Animated.CompositeAnimation, then?: () => void) {
    anim.current?.stop();
    anim.current = a;
    a.start(({ finished }) => { if (finished && then) then(); });
  }

  function inhale(auto: boolean) {
    mode.current = 'inhale';
    clearTimers();
    setHint('');
    setText(t(auto ? 'fb.together' : 'fb.inhale'));
    run(
      Animated.timing(phase, { toValue: 1, duration: IN * (1 - Math.min(1, cur.current)), easing: Easing.linear, useNativeDriver: true }),
      () => { if (auto || !holding.current) exhale(); else setText(t('fb.release')); },
    );
  }

  function together() {
    autoUsed.current = true;
    holding.current = false;
    inhale(true);
  }

  function exhale() {
    mode.current = 'exhale';
    setText(t('fb.exhale'));
    run(
      Animated.timing(phase, { toValue: 2, duration: OUT, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      drawOmega,
    );
  }

  function drawOmega() {
    mode.current = 'omega';
    if (reduce) { omega.setValue(1); later(700, toQuestion); return; }
    run(Animated.timing(omega, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }), () => later(500, toQuestion));
  }

  function toQuestion() {
    mode.current = 'done';
    Animated.timing(fade, { toValue: 0, duration: reduce ? 150 : 350, useNativeDriver: true }).start(() => {
      setStage('question');
      Animated.timing(qIn, { toValue: 1, duration: reduce ? 150 : 450, useNativeDriver: true }).start();
    });
  }

  const pressIn = () => {
    if (sr) return;                     // ekran okuyucuda tek dokunuş (onPress) yürütür
    if (mode.current !== 'idle' && mode.current !== 'sink') return;
    holding.current = true;
    inhale(false);
  };
  const pressOut = () => {
    if (sr || !holding.current) return;
    holding.current = false;
    if (mode.current !== 'inhale') return;
    anim.current?.stop();
    // Native sürücüde değer JS'e gecikmeli gelebilir: kesin değeri durdururken al.
    phase.stopAnimation((v) => { cur.current = v; decide(); });
  };
  const decide = () => {
    if (cur.current < MIN_HOLD) {
      mode.current = 'sink';
      setText(t('fb.hold'));
      setHint(t('fb.short'));
      run(Animated.timing(phase, { toValue: 0, duration: 450, useNativeDriver: true }), () => { mode.current = 'idle'; armIdle(); });
      return;
    }
    exhale();
  };
  const tap = () => { if (sr && mode.current === 'idle') together(); };

  const finish = (r: 'done' | 'skipped') => {
    if (ended.current) return;
    ended.current = true;
    clearTimers();
    anim.current?.stop();
    onDone(r);
  };

  // Yaprak konumları: 0 → aşağıda küçük, 1 → çember üzerinde açık, 2 → merkezde (küre).
  const ring = phase.interpolate({ inputRange: [0, 1, 2], outputRange: ['0deg', '0deg', '200deg'] });
  const petals = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return {
      tx: phase.interpolate({ inputRange: [0, 1, 2], outputRange: [Math.cos(a) * 8, Math.cos(a) * SPREAD, 0] }),
      ty: phase.interpolate({ inputRange: [0, 1, 2], outputRange: [RISE + Math.sin(a) * 8, Math.sin(a) * SPREAD, 0] }),
      sc: phase.interpolate({ inputRange: [0, 1, 2], outputRange: [0.45, 1, 0.5] }),
      op: phase.interpolate({ inputRange: [0, 0.15, 1, 1.75, 2], outputRange: [0.35, 0.7, 0.9, 0.5, 0] }),
    };
  });
  const orbOp = reduce
    ? phase.interpolate({ inputRange: [0, 1, 2], outputRange: [0.35, 1, 0.9] })
    : phase.interpolate({ inputRange: [0, 1.4, 2], outputRange: [0, 0, 1] });
  const dash = omega.interpolate({ inputRange: [0, 1], outputRange: [MARK_PATH_LEN, 0] });

  if (stage === 'question') {
    return (
      <View style={styles.root}>
        <Animated.View style={[styles.qWrap, { opacity: qIn }]}>
          <Text style={styles.q} accessibilityRole="header">{t('fb.question')}</Text>
          <Text style={styles.qSub}>{t('fb.questionSub')}</Text>
          <View style={styles.row}>
            <CalmPressable style={styles.go} onPress={() => finish('done')}>
              <Text style={styles.goText}>{t('fb.continue')}</Text>
            </CalmPressable>
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <View style={styles.top}>
          <Text style={styles.prompt} accessibilityLiveRegion="polite">{text}</Text>
          <Text style={styles.hint}>{hint}</Text>
        </View>

        <View style={styles.stageWrap}>
          <Pressable
            onPressIn={pressIn}
            onPressOut={pressOut}
            onPress={tap}
            accessibilityRole="button"
            accessibilityLabel={t('fb.a11y')}
            accessibilityHint={t('fb.a11yHint')}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'activate' && mode.current === 'idle') together(); }}
            style={[styles.target, { width: D, height: D, borderRadius: D / 2 }]}
          >
            {!reduce && (
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { transform: [{ rotate: ring }] }]}>
                {petals.map((p, i) => (
                  <Animated.View
                    key={i}
                    style={[styles.petal, { width: P, height: P, borderRadius: P / 2, opacity: p.op, transform: [{ translateX: p.tx }, { translateY: p.ty }, { scale: p.sc }] }]}
                  />
                ))}
              </Animated.View>
            )}
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { opacity: orbOp }]}>
              <Svg width={MARK} height={MARK} viewBox={MARK_VIEWBOX}>
                <Defs>
                  <RadialGradient id="fbOrb" cx="42%" cy="36%" r="70%">
                    <Stop offset="0" stopColor={C0.sand3} />
                    <Stop offset="0.45" stopColor={C0.goldWarm} />
                    <Stop offset="1" stopColor={C0.stone4} />
                  </RadialGradient>
                </Defs>
                <Circle cx={MARK_CENTER.x} cy={MARK_CENTER.y} r={128} fill="url(#fbOrb)" />
              </Svg>
            </Animated.View>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
              <Svg width={MARK} height={MARK} viewBox={MARK_VIEWBOX}>
                <Defs>
                  <LinearGradient id="fbGold" x1="0" y1="250" x2="0" y2="760" gradientUnits="userSpaceOnUse">
                    <Stop offset="0" stopColor={C0.sand3} />
                    <Stop offset="0.5" stopColor={C0.goldWarm} />
                    <Stop offset="1" stopColor={C0.sand} />
                  </LinearGradient>
                </Defs>
                <AnimatedPath
                  d={MARK_PATH}
                  fill="none"
                  stroke="url(#fbGold)"
                  strokeWidth={34}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={`${MARK_PATH_LEN}`}
                  strokeDashoffset={dash}
                />
              </Svg>
            </View>
          </Pressable>
        </View>

        <View style={styles.bottom}>
          <Pressable onPress={() => finish('skipped')} hitSlop={12} accessibilityRole="button" style={styles.skip}>
            <Text style={styles.skipText}>{t('fb.skip')}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

// Bilerek temasız (Eşik ile aynı zemin ve klasik altın).
const makeStyles = (_: Palette) => StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 998, backgroundColor: BRAND_SPLASH },
  top: { position: 'absolute', top: '14%', left: 24, right: 24, alignItems: 'center', gap: 10 },
  prompt: { fontFamily: Fonts.cormorant, fontSize: 28, lineHeight: 34, color: C0.sand3, textAlign: 'center' },
  hint: { fontFamily: Fonts.jost, fontSize: 15, lineHeight: 22, color: C0.muted, textAlign: 'center', minHeight: 22 },
  stageWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  target: { borderWidth: 1, borderColor: C0.tint(0.28), alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  center: { alignItems: 'center', justifyContent: 'center' },
  petal: { position: 'absolute', backgroundColor: C0.petal(0.55) },
  bottom: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
  skip: { paddingVertical: 12, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' },
  skipText: { fontFamily: Fonts.jost, fontSize: 15, color: C0.text2 },
  qWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  q: { fontFamily: Fonts.cormorant, fontSize: 30, lineHeight: 38, color: C0.sand3, textAlign: 'center' },
  qSub: { fontFamily: Fonts.jost, fontSize: 16, lineHeight: 24, color: C0.text2, textAlign: 'center', marginTop: 14 },
  row: { flexDirection: 'row', marginTop: 32 },
  go: { backgroundColor: C0.accent, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 34 },
  goText: { fontFamily: Fonts.jostMedium, fontSize: 16, color: C0.onAccent },
});
