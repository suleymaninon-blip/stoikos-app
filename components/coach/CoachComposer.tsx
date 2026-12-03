import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Platform, ActivityIndicator, Animated } from 'react-native';
import { router } from 'expo-router';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import type { CoachQuota } from '../../constants/api';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { CalmPressable } from '../CalmPressable';
import StoikosMark from '../StoikosMark';
import { coachShadow } from './shadow';

const INPUT_MAX_H = 180; // ~7 satır; daha uzunu alan içinde kayar

/**
 * Koç ekranının alt kısmı. Üç durum:
 * - haftalık ücretsiz hak bitti → ne zaman açılacağını söyleyen kart (+ beklerken yapılacaklar),
 * - diğer hak bitişleri → Plus düğmesi,
 * - normal → yazma alanı + gönder.
 */
export function CoachComposer({
  input, onChangeText, onSend, loading, quota, exhausted, weekly, resetDay, onPaywall, tipRef,
}: {
  input: string;
  onChangeText: (s: string) => void;
  onSend: () => void;
  loading: boolean;
  quota: CoachQuota | null;
  exhausted: boolean;
  weekly: boolean;
  resetDay: string;
  onPaywall: () => void;
  /** FirstTip hedefi (yazma alanı). */
  tipRef: React.RefObject<View | null>;
}) {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { t } = useLang();
  const [inputFocused, setInputFocused] = useState(false);
  // Web'de çok satırlı yazı alanı kendiliğinden büyümüyor (react-native-web sabit yükseklik);
  // Kontrol Eleği'nden gelen taslak dar alanda kesik görünüyordu (21 Kasım 2026). Native zaten büyür.
  const [webInputH, setWebInputH] = useState(0);
  useEffect(() => { if (!input) setWebInputH(0); }, [input]);

  // Gönder düğmesinin metin girilince canlanması
  const sendReady = input.trim().length > 0 && !loading;
  const sendScale = useRef(new Animated.Value(sendReady ? 1 : 0.92)).current;
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (reduceMotion) { sendScale.setValue(1); return; }
    Animated.spring(sendScale, { toValue: sendReady ? 1 : 0.92, speed: 24, bounciness: 6, useNativeDriver: true }).start();
  }, [sendReady, sendScale, reduceMotion]);

  if (exhausted && weekly) {
    return (
      <View style={[styles.weekCard, styles.cardShadow]}>
        <Text style={styles.weekTitle}>{t('coach.weekEndedTitle', { n: quota?.limit ?? 3 })}</Text>
        <Text style={styles.weekBody}>{t('coach.weekEndedBody', { day: resetDay })}</Text>
        <CalmPressable style={styles.weekPlus} onPress={onPaywall}>
          <Text style={styles.weekPlusText}>{t('coach.plusCta')}</Text>
        </CalmPressable>
        <Text style={styles.weekWaitLabel}>{t('coach.whileWaiting')}</Text>
        <View style={styles.weekRow}>
          <CalmPressable style={[styles.weekAlt, styles.weekAltMoon]} onPress={() => router.push('/practice')}>
            <Text style={[styles.weekAltText, { color: Colors.moon }]}>{t('coach.writeReflection')}</Text>
          </CalmPressable>
          <CalmPressable style={styles.weekAlt} onPress={() => router.push('/programs')}>
            <Text style={styles.weekAltText}>{t('coach.continueProgram')}</Text>
          </CalmPressable>
        </View>
      </View>
    );
  }

  if (exhausted) {
    return (
      <View style={styles.inputArea}>
        <CalmPressable style={styles.unlockBtn} onPress={onPaywall}>
          <StoikosMark size={20} variant="line" color={Colors.stone} />
          <Text style={styles.unlockText}>{t('paywall.title')}</Text>
        </CalmPressable>
      </View>
    );
  }

  return (
    <View ref={tipRef} collapsable={false} style={styles.inputArea}>
      {weekly && quota?.remaining === 1 && !quota.subscribed && quota.resetsAt ? (
        <Text style={styles.lastWarning}>{t('coach.lastWarning', { day: resetDay })}</Text>
      ) : null}
      <Text style={styles.inputLabel}>{t('coach.inputLabel')}</Text>
      <View style={styles.inputRow}>
        <TextInput
          keyboardAppearance={Colors.isDark ? 'dark' : 'light'}
          style={[styles.input, inputFocused && styles.inputFocused, Platform.OS === 'web' && webInputH > 0 && { height: Math.min(INPUT_MAX_H, Math.max(48, webInputH)) }]}
          onContentSizeChange={Platform.OS === 'web' ? (e) => setWebInputH(Math.ceil(e.nativeEvent.contentSize.height)) : undefined}
          placeholder={t('coach.placeholder')}
          placeholderTextColor={Colors.muted}
          value={input}
          onChangeText={onChangeText}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          multiline
          maxLength={500}
        />
        <Animated.View style={{ transform: [{ scale: sendScale }] }}>
          <CalmPressable
            style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnDisabled]}
            onPress={onSend}
            disabled={!input.trim() || loading}
            pressScale={0.94}
            accessibilityLabel={t('coach.inputLabel')}
          >
            {loading ? (
              <ActivityIndicator size="small" color={Colors.stone} />
            ) : (
              <Text style={styles.sendIcon}>➤</Text>
            )}
          </CalmPressable>
        </Animated.View>
      </View>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    cardShadow: coachShadow(Colors),
    unlockBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: Colors.accent,
      borderRadius: 18,
      paddingVertical: 15,
    },
    unlockText: { fontFamily: Fonts.cinzel, fontSize: 13, color: Colors.stone, letterSpacing: 1 },

    lastWarning: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.sand2, marginBottom: 8 },
    weekCard: {
      margin: 16,
      marginTop: 8,
      padding: 20,
      gap: 12,
      borderRadius: 24,
      backgroundColor: Colors.stone2,
      borderWidth: 1,
      borderColor: Colors.tint(0.28),
    },
    weekTitle: { fontFamily: Fonts.cormorant, fontSize: 22, color: Colors.text },
    weekBody: { fontFamily: Fonts.jost, fontSize: 15, lineHeight: 22, color: Colors.text2, marginTop: -6 },
    weekPlus: {
      minHeight: 50,
      borderRadius: 16,
      backgroundColor: Colors.sand,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    weekPlusText: { fontFamily: Fonts.jostMedium, fontSize: 15, color: Colors.bg, textAlign: 'center' },
    weekWaitLabel: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 2, color: Colors.muted, marginTop: 2 },
    weekRow: { flexDirection: 'row', gap: 8 },
    weekAlt: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: Colors.tint(0.3),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    weekAltMoon: { borderColor: Colors.moonA(0.3) },
    weekAltText: { fontFamily: Fonts.jost, fontSize: 14, color: Colors.sand2, textAlign: 'center' },

    inputArea: {
      padding: 16,
      paddingBottom: 10,
      borderTopWidth: 1,
      borderTopColor: Colors.overlay(0.06),
    },
    inputLabel: { fontFamily: Fonts.jostMedium, fontSize: 11, letterSpacing: 2, color: Colors.muted, marginBottom: 8, paddingLeft: 4 },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
    input: {
      flex: 1,
      backgroundColor: Colors.stone2,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontFamily: Fonts.jost,
      fontSize: 16,
      color: Colors.text,
      borderWidth: 1,
      borderColor: Colors.overlay(0.08),
      maxHeight: INPUT_MAX_H,
      lineHeight: 22,
    },
    inputFocused: { borderColor: Colors.tint(0.42) },
    sendBtn: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: Colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.38 },
    sendIcon: { fontSize: 16, color: Colors.stone },
  });
