import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, Pressable, Animated, Easing, StyleSheet, Platform } from 'react-native';
import Svg, { Circle, Ellipse, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Fonts } from '../constants/theme';
import { useTheme, useStyles, type Palette } from '../constants/themeContext';
import { useLang } from '../constants/i18n';
import { useAppDimensions } from '../constants/layout';
import { useReduceMotion } from '../hooks/useReduceMotion';

/**
 * Duygu çiçeği — "Bugün aklında ne var?" (5 Aralık 2026, tasarım D
 * https://claude.ai/artifact/JUV1yTFszqiuKWiKvvx2fy#artboard-D-Kure; Süleyman: "açılan modal hissi güzel,
 * daha profesyonel ve rahatsız etmeyecek şekilde").
 *
 * Kartta tek küre (`MoodOrb`): seçili duygunun renginde, yavaşça nefes alır, arada hafif bir halka yayar.
 * Dokununca katman açılır: zemin kararır, ortada büyük küre, ince bir yörünge (elips) ve dokuz duygu sade yazı
 * olarak sırayla yörüngeye yerleşir (renk yalnız üstteki küçük noktada). Seçince kelime kürenin altına kayar
 * ve rengini alır, ötekiler söner, küre o rengi alır; sonra katman kapanır, kartta söz belirir.
 * Kapatma: alttaki "Kapat", ortadaki küre ya da boşluk.
 *
 * Önceki sürüm (13–24 Kasım 2026): dokuz kâğıt madalyon dönerek açılıyordu (`PaperDisc`); "düğme menüsü"
 * gibi durduğu için bırakıldı. Ayrıntı docs/tarihce.md.
 *
 * Yalnız transform/opacity (native driver). Hareketi Azalt: küre durgun, katman kaymadan belirir/söner.
 */
const OPEN_MS = 760;
const CLOSE_MS = 560;
const PICK_MS = 650;
const EASE = Easing.bezier(0.22, 0.8, 0.26, 1);

/** Nefes alan küre. Kartta küçük (halkalı), katmanın ortasında büyük. */
export function MoodOrb({ size, color, breathe = true, halo = false }: { size: number; color: string; breathe?: boolean; halo?: boolean }) {
  const styles = useStyles(makeStyles);
  const { C: Colors } = useTheme();
  const reduce = useReduceMotion();
  const live = breathe && !reduce;
  const breath = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!live) { breath.setValue(0); ring.setValue(0); return; }
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 2250, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 2250, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    // Tek bir timing'i loop'a vermek web'de son karede donuyordu (halka hiç görünmüyordu, 5 Aralık 2026):
    // sıfırlamayı sıraya koy (anında 0'a dön) — her turda halka yeniden doğar.
    const h = Animated.loop(Animated.sequence([
      Animated.timing(ring, { toValue: 1, duration: 4500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    b.start();
    if (halo) h.start();
    return () => { b.stop(); h.stop(); };
  }, [live, halo, breath, ring]);

  const r = size / 2;
  // Ölçüler tasarımla birebir (D-Kure.dc.html): kartta 44 px, iç nokta 14/44, büyükte 26/96;
  // renk geçişi "circle at 35% 30%" → koyu zemin %70'te; kenar ve parıltı büyükte daha belirgin.
  const big = size > 60;
  const core = Math.round(size * (big ? 0.27 : 0.32));
  const tone = big ? 0.4 : 0.33;
  const id = `orb${size}`;
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {halo && live && (
        <Animated.View
          style={[styles.halo, {
            width: size, height: size, borderRadius: r, borderColor: color,
            opacity: ring.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.45, 0, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1.7, 1.7] }) }],
          }]}
        />
      )}
      <Animated.View
        style={[styles.orbBody, { width: size, height: size, borderRadius: r, shadowColor: color },
          Platform.OS === 'web' ? ({ boxShadow: `0 0 ${big ? 48 : Math.round(size * 0.5)}px ${color}${big ? '40' : '30'}` } as any) : null,
          { transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) }] }]}
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={size * 0.35} cy={size * 0.3} fx={size * 0.35} fy={size * 0.3} r={size * 0.67}>
              <Stop offset="0" stopColor={color} stopOpacity={tone} />
              <Stop offset="1" stopColor={Colors.stone3} stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r - 0.75} fill={`url(#${id})`} stroke={color} strokeOpacity={tone} strokeWidth={1} />
        </Svg>
        <View style={{ width: core, height: core, borderRadius: core / 2, backgroundColor: color }} />
      </Animated.View>
    </View>
  );
}

export type MoodOrigin = { x: number; y: number } | null;

export function MoodBloom({
  visible, origin, moods, selected, colorOf, onPick, onClose,
}: {
  visible: boolean;
  origin: MoodOrigin;
  moods: string[];
  selected: string | null;
  colorOf: (m: string) => string;
  onPick: (m: string) => void;
  onClose: () => void;
}) {
  const styles = useStyles(makeStyles);
  const { C: Colors } = useTheme();
  const { t } = useLang();
  const { width, height } = useAppDimensions();
  const reduce = useReduceMotion();
  const bloom = useRef(new Animated.Value(0)).current;
  const pickV = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!visible) return;
    busy.current = false;
    setPicked(null);
    pickV.setValue(0);
    setShown(true);
    bloom.setValue(reduce ? 1 : 0);
    if (!reduce) Animated.timing(bloom, { toValue: 1, duration: OPEN_MS + 300, easing: EASE, useNativeDriver: true }).start();
  }, [visible]);

  const close = (after?: () => void) => {
    busy.current = true;
    Animated.timing(bloom, { toValue: 0, duration: reduce ? 200 : CLOSE_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => {
      setShown(false);
      onClose();
    });
    after?.();
  };
  const dismiss = () => { if (!busy.current) close(); };

  const choose = (m: string) => {
    if (busy.current) return;
    busy.current = true;
    setPicked(m);
    if (reduce) { close(() => onPick(m)); return; }
    Animated.timing(pickV, { toValue: 1, duration: PICK_MS, easing: EASE, useNativeDriver: true }).start(() => close(() => onPick(m)));
  };

  if (!shown) return null;

  // Ölçüler: yörünge elips (dikeyde biraz uzun); kelime kutusu ekrandan taşmasın.
  const W = Math.min(width, 430);
  const RX = Math.round(W * 0.33);
  const RY = Math.round(Math.min(RX * 1.3, (height - 300) / 2));
  const BOXW = Math.round(W * 0.31), BOXH = 60;
  const ORB = Math.round(W * 0.25);
  const cx = width / 2, cy = height * 0.52;
  const n = moods.length;
  const orbColor = colorOf(picked ?? selected ?? '') || Colors.sand;
  const dx = origin ? origin.x - cx : 0, dy = origin ? origin.y - cy : 0;
  const fadeOthers = pickV.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.root} accessibilityViewIsModal>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: bloom.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.97, 0.985] }) }]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel={t('practice.close')} accessibilityRole="button" />

        <Animated.Text
          pointerEvents="none"
          style={[styles.title, {
            top: Math.max(70, cy - RY - 120),
            opacity: bloom.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, 1] }),
            transform: [{ translateY: bloom.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
          }]}
        >
          {t('mood.title')}
        </Animated.Text>

        {/* ince yörünge */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute', left: cx - RX, top: cy - RY, width: 2 * RX, height: 2 * RY,
            opacity: Animated.multiply(bloom.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] }), fadeOthers),
            transform: [{ scale: bloom.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
          }}
        >
          <Svg width={2 * RX} height={2 * RY}>
            <Ellipse cx={RX} cy={RY} rx={RX - 0.5} ry={RY - 0.5} fill="none" stroke={Colors.overlay(0.09)} strokeWidth={1} />
          </Svg>
        </Animated.View>

        {moods.map((m, i) => {
          const a = -Math.PI / 2 + (i / n) * Math.PI * 2; // ilki tepede, saat yönünde
          const x = Math.cos(a) * RX, y = Math.sin(a) * RY;
          const lo = Math.min(0.5, 0.12 + i * 0.045), hi = Math.min(1, lo + 0.5);
          const k = bloom.interpolate({ inputRange: [lo, hi], outputRange: [0, 1], extrapolate: 'clamp' });
          const chosen = picked === m;
          const c = colorOf(m);
          const label = t(`mood.${m}`);
          const tx = k.interpolate({ inputRange: [0, 1], outputRange: [x * 0.55, x] });
          const ty = k.interpolate({ inputRange: [0, 1], outputRange: [y * 0.55, y] });
          return (
            <Animated.View
              key={m}
              style={{
                position: 'absolute', left: cx - BOXW / 2, top: cy - BOXH / 2, width: BOXW, height: BOXH,
                opacity: chosen ? k : Animated.multiply(k, fadeOthers),
                transform: [
                  { translateX: chosen ? Animated.add(tx, pickV.interpolate({ inputRange: [0, 1], outputRange: [0, -x] })) : tx },
                  { translateY: chosen ? Animated.add(ty, pickV.interpolate({ inputRange: [0, 1], outputRange: [0, ORB / 2 + 34 - y] })) : ty },
                  { scale: chosen ? pickV.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) : k.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                ],
              }}
            >
              <Pressable
                onPress={() => choose(m)}
                style={({ pressed }) => [styles.word, pressed && styles.wordPressed]}
                accessibilityRole="button"
                accessibilityState={{ selected: selected === m }}
                accessibilityLabel={label}
              >
                <View style={[styles.wordDot, { backgroundColor: c, shadowColor: c }]} />
                <Text
                  style={[styles.wordText, label.length > 10 && styles.wordTextLong, chosen && { color: c }]}
                  numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
                >
                  {label}
                </Text>
              </Pressable>
            </Animated.View>
          );
        })}

        {/* ortadaki küre: karttaki küreden süzülüp büyür; dokununca kapatır */}
        <Animated.View
          style={{
            position: 'absolute', left: cx - ORB / 2, top: cy - ORB / 2,
            opacity: bloom.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [
              { translateX: bloom.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
              { translateY: bloom.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
              { scale: Animated.multiply(bloom.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }), pickV.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })) },
            ],
          }}
        >
          <Pressable onPress={dismiss} accessibilityRole="button" accessibilityLabel={t('practice.close')}>
            <MoodOrb size={ORB} color={orbColor} />
          </Pressable>
        </Animated.View>

        <Animated.View
          style={[styles.closeWrap, { opacity: Animated.multiply(bloom.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] }), fadeOthers) }]}
        >
          <Pressable onPress={dismiss} hitSlop={8} style={({ pressed }) => [styles.closeBtn, pressed && styles.wordPressed]} accessibilityRole="button">
            <Text style={styles.closeText}>{t('practice.close')}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  root: { flex: 1 },
  backdrop: { backgroundColor: Colors.bg },
  title: { position: 'absolute', left: 24, right: 24, textAlign: 'center', fontFamily: Fonts.cormorant, fontSize: 30, color: Colors.text },
  halo: { position: 'absolute', left: 0, top: 0, borderWidth: 1 },
  orbBody: {
    alignItems: 'center', justifyContent: 'center',
    ...Platform.select({
      ios: { shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.25, shadowRadius: 14 },
      android: { elevation: 0 },
      default: {},
    }),
  },
  word: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  wordPressed: { opacity: 0.7 },
  wordDot: {
    width: 6, height: 6, borderRadius: 3,
    ...Platform.select({ ios: { shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 5 }, default: {} }),
  },
  wordText: { fontFamily: Fonts.cormorant, fontSize: 23, color: Colors.text, textAlign: 'center' },
  // En uzun etiketler (RU "Благодарность", DE "Dankbarkeit") sığsın; web'de adjustsFontSizeToFit yok.
  wordTextLong: { fontSize: 19 },
  closeWrap: { position: 'absolute', left: 0, right: 0, bottom: 56, alignItems: 'center' },
  closeBtn: { minHeight: 44, minWidth: 120, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  closeText: { fontFamily: Fonts.jost, fontSize: 14, letterSpacing: 2, color: Colors.muted },
});
