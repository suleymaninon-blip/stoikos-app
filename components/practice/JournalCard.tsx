import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Pressable, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang, localeOf } from '../../constants/i18n';
import { JOURNAL_KEY, journalKeyFor } from '../../constants/journal';
import { getTodaysReflectionPrompt } from '../../constants/content';
import { getCoachConsent, setCoachConsent } from '../../constants/coachConsent';
import { addReflectionToMemory } from '../../constants/api';
import { onDataReset } from '../../constants/dataReset';
import { reportPulse } from '../../constants/stoa';
import { PaperBg } from '../PaperBg';
import { practiceCard, practiceShadow } from './cardStyle';

type Status = 'idle' | 'writing' | 'saved';
type Send = 'idle' | 'sending' | 'sent' | 'failed';

/**
 * Günlük yansıma kartı (3 Aralık 2026 sadeleşmesi, tasarım https://claude.ai/artifact/QjmdbSkqd4CzvRU1A7kxeX).
 * - Otomatik kayıt (25 Ekim 2026): 0,8 sn duraksamada, sekmeden çıkarken ve arka plana geçerken cihaza yazılır.
 *   "Kaydet" düğmesi yok; yerine "✓ Cihazına kaydedildi · 18:46".
 * - Koç izni ilk yazışta kartın içinde bir kez sorulur (cevap Ayarlar → Verilerin'de değişir).
 *   İzin açıkken bile not yalnız "Koça ilet"e dokununca gider (KVKK: açık rıza + açık eylem).
 * - Ekran açık kalırken başka ekranlar aynı güne yazar (program kapanışı, yedekten geri yükleme):
 *   odaklanınca depodan yeniden okunur; gece yarısı geçince yeni güne geçilir.
 */
export function JournalCard() {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { t, lang } = useLang();

  const dayRef = useRef(new Date().toDateString());
  const draftRef = useRef<string | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hadEntry = useRef(false);   // bugün depoda yazı var mı (nabız günde bir kez)
  const mounted = useRef(true);

  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [consent, setConsent] = useState<boolean | null>(false); // yüklenene kadar soru çıkmasın
  const [send, setSend] = useState<Send>('idle');
  const [yesterday, setYesterday] = useState<string | null>(null);

  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async () => {
    const today = new Date().toDateString();
    dayRef.current = today;
    // Yazılmakta olan taslak varsa (henüz depoya inmemiş) ekrandaki metne dokunma.
    if (draftRef.current == null) {
      const raw = await AsyncStorage.getItem(JOURNAL_KEY + today);
      if (!mounted.current) return;
      hadEntry.current = !!raw?.trim();
      setText(raw || '');
      setStatus(raw?.trim() ? 'saved' : 'idle');
      setSavedAt(null);
      setSend('idle');
    }
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yRaw = (await AsyncStorage.getItem(journalKeyFor(y)))?.trim();
    const c = await getCoachConsent();
    if (!mounted.current) return;
    setYesterday(yRaw ? yRaw.replace(/\s+/g, ' ') : null);
    setConsent(c);
  }, []);

  const persist = useCallback(async () => {
    if (draftTimer.current) { clearTimeout(draftTimer.current); draftTimer.current = null; }
    const txt = draftRef.current;
    if (txt == null) return;
    draftRef.current = null;
    if (txt.trim()) {
      await AsyncStorage.setItem(JOURNAL_KEY + dayRef.current, txt);
      // Stoa nabzı: günün ilk yazısı (eskiden "Kaydet"e her basışta).
      if (!hadEntry.current) { hadEntry.current = true; reportPulse('journal'); }
    } else {
      await AsyncStorage.removeItem(JOURNAL_KEY + dayRef.current);
      hadEntry.current = false;
    }
    if (!mounted.current) return;
    setSavedAt(new Date());
    setStatus(txt.trim() ? 'saved' : 'idle');
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    return () => { persist(); };
  }, [load, persist]));

  useEffect(() => onDataReset(() => {
    if (draftTimer.current) { clearTimeout(draftTimer.current); draftTimer.current = null; }
    draftRef.current = null;
    load();
  }), [load]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') persist();
      // Uygulama gece boyunca arka planda kaldıysa yeni güne geç.
      else if (new Date().toDateString() !== dayRef.current) persist().then(load);
    });
    return () => { sub.remove(); persist(); };
  }, [load, persist]);

  function onChange(txt: string) {
    setText(txt);
    setStatus('writing');
    setSend('idle');
    draftRef.current = txt;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => { persist(); }, 800);
  }

  async function answer(on: boolean) {
    setConsent(on);
    await setCoachConsent(on);
  }

  async function sendToCoach() {
    if (consent !== true || send === 'sending') return;
    const txt = text.trim();
    if (txt.length < 2) return;
    await persist();
    setSend('sending');
    const ok = await addReflectionToMemory(lang, txt);
    if (mounted.current) setSend(ok ? 'sent' : 'failed');
  }

  const hasText = !!text.trim();
  const statusText =
    status === 'writing' ? t('practice.writing')
    : `✓ ${t('practice.savedDevice')}${savedAt ? ` · ${savedAt.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' })}` : ''}`;

  return (
    <View style={[styles.card, styles.shadow]}>
      <PaperBg radius={24} />
      <View style={styles.header}>
        <Text style={styles.tag}>{t('practice.journalTag')}</Text>
        <TouchableOpacity onPress={() => router.push('/journal')} hitSlop={8} activeOpacity={0.7}>
          <Text style={styles.historyLink}>{t('practice.journalHistory')}</Text>
        </TouchableOpacity>
      </View>

      {yesterday && (
        <TouchableOpacity
          style={styles.yesterdayBox}
          onPress={() => router.push('/journal')}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`${t('practice.yesterdayTag')}: ${yesterday}`}
        >
          <Text style={styles.yesterdayTag}>{t('practice.yesterdayTag')}</Text>
          <Text style={styles.yesterdayText} numberOfLines={3}>“{yesterday}”</Text>
          <Text style={styles.yesterdayAsk}>{t('practice.yesterdayAsk')}</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.hint}>{getTodaysReflectionPrompt(lang)}</Text>
      <TextInput
        keyboardAppearance={Colors.isDark ? 'dark' : 'light'}
        style={styles.input}
        placeholder={t('practice.journalPlaceholder')}
        placeholderTextColor={Colors.muted}
        value={text}
        onChangeText={onChange}
        multiline
        textAlignVertical="top"
      />

      {hasText && (
        <View style={styles.statusRow}>
          <Text style={[styles.status, status === 'saved' && styles.statusOk]} accessibilityLiveRegion="polite">
            {statusText}
          </Text>
          {consent === true && status === 'saved' && (
            send === 'sent' ? (
              <Text style={[styles.status, styles.statusOk]} accessibilityLiveRegion="polite">✓ {t('practice.sentCoach')}</Text>
            ) : (
              <Pressable
                onPress={sendToCoach}
                disabled={send === 'sending'}
                style={({ pressed }) => [styles.coachBtn, (pressed || send === 'sending') && styles.coachBtnDim]}
                accessibilityRole="button"
                hitSlop={4}
              >
                <Text style={styles.coachBtnText}>{t(send === 'failed' ? 'practice.sendRetry' : 'practice.sendCoach')}</Text>
              </Pressable>
            )
          )}
        </View>
      )}

      {consent === null && hasText && status === 'saved' && (
        <View style={styles.ask}>
          <Text style={styles.askText}>{t('practice.consentAsk')}</Text>
          <View style={styles.askBtns}>
            <Pressable onPress={() => answer(true)} style={[styles.askBtn, styles.askYes]} accessibilityRole="button">
              <Text style={[styles.askBtnText, styles.askYesText]}>{t('practice.consentYes')}</Text>
            </Pressable>
            <Pressable onPress={() => answer(false)} style={[styles.askBtn, styles.askNo]} accessibilityRole="button">
              <Text style={styles.askBtnText}>{t('practice.consentNo')}</Text>
            </Pressable>
          </View>
          <Text style={styles.askNote}>{t('practice.consentOnce')} {t('practice.journalConsentNote')}</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  card: { ...practiceCard(Colors), borderColor: Colors.moonA(0.16) },
  shadow: practiceShadow(Colors),
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tag: { fontFamily: Fonts.jostMedium, fontSize: 11, letterSpacing: 2.5, color: Colors.moonA(0.8) },
  historyLink: { fontFamily: Fonts.jostMedium, fontSize: 12, color: Colors.moonA(0.95), letterSpacing: 0.3 },
  hint: { fontFamily: Fonts.jost, fontSize: 16, color: Colors.text2, lineHeight: 24, marginBottom: 14 },
  yesterdayBox: {
    borderLeftWidth: 2, borderLeftColor: Colors.moonA(0.45), paddingLeft: 12, paddingVertical: 4,
    marginTop: 6, marginBottom: 14,
  },
  yesterdayTag: { fontFamily: Fonts.jostMedium, fontSize: 11, letterSpacing: 1.5, color: Colors.moonA(0.75), marginBottom: 4 },
  yesterdayText: { fontFamily: Fonts.jost, fontSize: 16, color: Colors.text2, lineHeight: 24 },
  yesterdayAsk: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.muted, marginTop: 6 },
  input: {
    backgroundColor: Colors.stone3, borderRadius: 14, padding: 14,
    fontFamily: Fonts.jost, fontSize: 16, color: Colors.text, lineHeight: 24,
    minHeight: 108, borderWidth: 1, borderColor: Colors.overlay(0.06),
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10, minHeight: 36 },
  status: { flexShrink: 1, fontFamily: Fonts.jost, fontSize: 13, color: Colors.muted, lineHeight: 18 },
  statusOk: { color: Colors.sand2 },
  coachBtn: {
    minHeight: 36, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.moonA(0.6),
  },
  coachBtnDim: { opacity: 0.6 },
  coachBtnText: { fontFamily: Fonts.jostMedium, fontSize: 13, color: Colors.moon, letterSpacing: 0.3 },
  ask: { marginTop: 12, borderRadius: 14, padding: 14, backgroundColor: Colors.stone3 },
  askText: { fontFamily: Fonts.jost, fontSize: 16, lineHeight: 23, color: Colors.text, marginBottom: 10 },
  askBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  askBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  askYes: { backgroundColor: Colors.accent },
  askNo: { backgroundColor: Colors.isDark ? Colors.stone2 : Colors.stone, borderWidth: 1, borderColor: Colors.overlay(0.1) },
  askBtnText: { fontFamily: Fonts.jostMedium, fontSize: 14, color: Colors.text },
  askYesText: { color: Colors.onAccent },
  askNote: { fontFamily: Fonts.jost, fontSize: 12, lineHeight: 17, color: Colors.muted, marginTop: 10 },
});
