import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Fonts } from '../../constants/theme';
import { useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import type { CoachQuota } from '../../constants/api';
import { useReduceMotion } from '../../hooks/useReduceMotion';

/** Koç başlığı: başlık, kalan soru rozeti (ücretsiz) ya da "Yanında" (abone), Sıfırla. */
export function CoachHeader({
  quota, exhausted, weekly, resetDay, onPaywall, onClear,
}: {
  quota: CoachQuota | null;
  exhausted: boolean;
  weekly: boolean;
  resetDay: string;
  onPaywall: () => void;
  onClear: () => void;
}) {
  const styles = useStyles(makeStyles);
  const { t } = useLang();
  const badgeText = !quota
    ? ''
    : weekly
    ? exhausted
      ? t('coach.resetsOn', { day: resetDay })
      : quota.remaining === 1
      ? t('coach.weekLast')
      : t('coach.weekLeft', { n: quota.remaining ?? 0 })
    : exhausted
    ? t('coach.quotaEnded')
    : t('coach.remaining', { n: quota.remaining ?? 0 });

  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t('coach.title')}</Text>
        <View style={styles.headActions}>
          {quota && !quota.subscribed ? (
            <TouchableOpacity
              style={[styles.quotaBadge, exhausted && styles.quotaBadgeEnded]}
              onPress={onPaywall}
              activeOpacity={0.7}
            >
              <Text style={[styles.quotaText, exhausted && styles.quotaTextEnded]}>{badgeText}</Text>
            </TouchableOpacity>
          ) : quota?.subscribed ? (
            <View style={styles.statusBadge}>
              <PulseDot />
              <Text style={styles.statusText}>{t('coach.active')}</Text>
            </View>
          ) : null /* kota bilinmiyorsa (ağ hatası) yeşil "Yanında" gösterme: yanıltıcıydı */}
          <TouchableOpacity onPress={onClear} style={styles.clearBtn} activeOpacity={0.75}>
            <Text style={styles.clearBtnText}>{t('coach.reset')}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.subtitle}>{t('coach.subtitle')}</Text>
    </View>
  );
}

// Nabız atan "Yanında" noktası
function PulseDot() {
  const styles = useStyles(makeStyles);
  const pulse = useRef(new Animated.Value(0.5)).current;
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) { pulse.setValue(1); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);
  return <Animated.View style={[styles.statusDot, { opacity: pulse }]} />;
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: Colors.overlay(0.06),
    },
    // Uzun dillerde (RU/DE) rozet iki satıra iner; Sıfırla düğmesi taşmaz.
    headActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
    title: { flexShrink: 1, fontFamily: Fonts.cinzel, fontSize: 20, letterSpacing: 0.8, color: Colors.text },
    subtitle: { fontFamily: Fonts.jost, fontSize: 12, color: Colors.muted, letterSpacing: 0.3 },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(76,175,110,0.1)',
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: 'rgba(76,175,110,0.22)',
    },
    statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.success },
    statusText: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 0.4, color: Colors.success },
    quotaBadge: {
      flexShrink: 1,
      backgroundColor: Colors.tint(0.1),
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: Colors.tint(0.25),
    },
    quotaBadgeEnded: { backgroundColor: Colors.tint(0.2), borderColor: Colors.tint(0.45) },
    quotaText: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 0.4, color: Colors.sand2, textAlign: 'center' },
    quotaTextEnded: { color: Colors.sand3 },
    clearBtn: {
      backgroundColor: Colors.stone3,
      borderRadius: 14,
      paddingHorizontal: 14,
      minHeight: 44,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: Colors.overlay(0.07),
    },
    clearBtnText: { fontFamily: Fonts.jost, fontSize: 14, color: Colors.text2 },
  });
