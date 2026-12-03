import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, SafeAreaView, Animated, KeyboardAvoidingView, Platform, Pressable, AppState,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { reportPulse } from '../../constants/stoa';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { onDataReset } from '../../constants/dataReset';
import PracticePrograms from '../../components/PracticePrograms';
import { getFocus, type Focus } from '../../constants/focus';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { FirstTip } from '../../components/FirstTip';
import type { DayPart } from '../../components/Icons';
import { useLang } from '../../constants/i18n';
import { getExercises, Exercise } from '../../constants/content';
import { StaggerSection } from '../../components/StaggerSection';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { ExerciseSection } from '../../components/practice/ExerciseSection';
import { ExerciseSheet, type OpenExercise } from '../../components/practice/ExerciseSheet';
import { JournalCard } from '../../components/practice/JournalCard';
import { FocusStepCard } from '../../components/practice/FocusStepCard';
import { ConceptOfDayCard } from '../../components/practice/ConceptOfDayCard';

const COMPLETED_KEY = 'stoikos_completed_';
// Açıklaması en az bir kez açılmış egzersizler. İlk kez işaretlenen egzersizde kutucuk
// doğrudan işaretlemez, önce açıklamayı açar (kullanıcı kararı, 29 Ekim 2026).
const SEEN_KEY = 'stoikos_ex_seen';
// Bu saatten sonra akşam bölümü üstte açık, sabah katlanır (3 Aralık 2026, Süleyman onayı).
const EVENING_FROM = 16;
const partNow = (): DayPart => (new Date().getHours() >= EVENING_FROM ? 'evening' : 'morning');

/**
 * Pratik — Bugün | Programlar.
 * Sadeleşme (3 Aralık 2026, tasarım https://claude.ai/artifact/QjmdbSkqd4CzvRU1A7kxeX):
 * "1/5" çubuğu yerine sakin cümle; saate göre sıra (o anki bölüm açık, günlük hemen altında, öteki katlı);
 * talimat cümlesi ve satır simgeleri yok. Kartlar `components/practice/` altında.
 */
export default function PracticeScreen() {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { t, lang } = useLang();
  const reduceMotion = useReduceMotion();
  // Ekranın gösterdiği gün. Sekmeler açık kaldığı için `today` her yazışta buradan okunur, gece yarısı
  // geçince ekran yeniden yüklenir (23 Kasım 2026 denetimi: dünkü işaretler bugüne kopyalanıyordu).
  const dayRef = useRef(new Date().toDateString());
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [focusStep, setFocusStep] = useState<Focus | null>(null);
  const [selected, setSelected] = useState<OpenExercise | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [part, setPart] = useState<DayPart>(partNow);
  const partRef = useRef(part);
  const [unfolded, setUnfolded] = useState(false);
  const [toast, setToast] = useState<{ id: string; name: string; done: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { focus, view: viewParam } = useLocalSearchParams<{ focus?: string; view?: string }>();
  // Bugün | Programlar (23 Kasım 2026; tasarım https://claude.ai/artifact/VVEhHjRXjEyhZyUJFBs8PW).
  // Programlar alt menüde yoktu; altıncı sekme yerine Pratik'in içinde. `?view=programs` ile doğrudan açılır.
  const [view, setView] = useState<'today' | 'programs'>('today');
  useEffect(() => { if (viewParam === 'programs') setView('programs'); }, [viewParam]);
  useEffect(() => { if (focus === 'journal') setView('today'); }, [focus]);
  const scrollRef = useRef<ScrollView>(null);
  const rootRef = useRef<View>(null);
  const firstRowRef = useRef<View>(null);
  const journalY = useRef<number | null>(null);
  const scrollToJournal = () => {
    if (journalY.current != null) scrollRef.current?.scrollTo({ y: Math.max(0, journalY.current - 16), animated: true });
  };
  useEffect(() => { if (focus === 'journal') setTimeout(scrollToJournal, 450); }, [focus]);

  const toastAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const { morning: MORNING_EXERCISES, evening: EVENING_EXERCISES } = getExercises(lang, t('unit.min'));

  // Sekmeye her dönüşte depodan yeniden oku (23 Kasım 2026 denetimi): Pratik açık kalırken başka ekranlar
  // aynı güne yazıyor (nefes seansı, Kontrol Eleği, yedekten geri yükleme). Günlük kartı kendi verisini kendisi okur.
  useFocusEffect(useCallback(() => { loadData(); }, []));
  useEffect(() => onDataReset(() => { loadData(); }), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      // Uygulama gece boyunca arka planda kaldıysa yeni güne geç; saat 16'yı geçtiyse sırayı yenile.
      if (s === 'active') loadData();
    });
    return () => sub.remove();
  }, []);

  async function loadData() {
    const today = new Date().toDateString();
    dayRef.current = today;
    const p = partNow();
    if (p !== partRef.current) { partRef.current = p; setPart(p); setUnfolded(false); }
    const raw = await AsyncStorage.getItem(COMPLETED_KEY + today);
    setCompleted(new Set(raw ? JSON.parse(raw) : []));
    setFocusStep(await getFocus());

    const seenRaw = await AsyncStorage.getItem(SEEN_KEY);
    if (seenRaw) setSeen(new Set(JSON.parse(seenRaw)));
    else {
      const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(COMPLETED_KEY));
      const ids = new Set<string>();
      for (const [, v] of await AsyncStorage.multiGet(keys)) for (const id of JSON.parse(v || '[]')) ids.add(id);
      setSeen(ids);
      AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...ids])).catch(() => {});
    }
  }

  function openExercise(ex: OpenExercise) {
    setSelected(ex);
    if (!seen.has(ex.id)) {
      const next = new Set(seen).add(ex.id);
      setSeen(next);
      AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...next])).catch(() => {});
    }
  }

  function tapCheckbox(ex: Exercise, p: DayPart) {
    const isDone = completed.has(ex.id);
    if (!isDone && !seen.has(ex.id)) openExercise({ ...ex, icon: p });
    else markExercise(ex, !isDone);
  }

  // Depodaki listeyi okuyup yalnız bu egzersizi ekler/çıkarır: aynı listeye ana ekrandaki nefes seansı da
  // ('breath') yazıyor; bellekteki kopyayı yazmak onu siliyordu (23 Kasım 2026 denetimi).
  async function setExerciseDone(id: string, done: boolean) {
    setCompleted((prev) => { const n = new Set(prev); if (done) n.add(id); else n.delete(id); return n; });
    if (done) reportPulse('practice');
    const key = COMPLETED_KEY + dayRef.current;
    const stored = new Set<string>(JSON.parse((await AsyncStorage.getItem(key)) || '[]'));
    if (done) stored.add(id); else stored.delete(id);
    await AsyncStorage.setItem(key, JSON.stringify([...stored]));
    setCompleted(new Set(stored));
  }

  function markExercise(ex: Exercise, done: boolean) {
    setExerciseDone(ex.id, done);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: ex.id, name: ex.name, done });
    toastAnim.stopAnimation();
    if (reduceMotion) toastAnim.setValue(1);
    else {
      toastAnim.setValue(0);
      Animated.spring(toastAnim, { toValue: 1, speed: 22, bounciness: 5, useNativeDriver: true }).start();
    }
    toastTimer.current = setTimeout(() => {
      if (reduceMotion) { setToast(null); return; }
      // Sönerken yeni bir işaret gelirse bu animasyon durur (finished=false) ve yeni şerit silinmez.
      Animated.timing(toastAnim, { toValue: 0, duration: 240, useNativeDriver: true })
        .start(({ finished }) => { if (finished) setToast(null); });
    }, 4000);
  }

  function undoToast() {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastAnim.stopAnimation();
    setExerciseDone(toast.id, !toast.done);
    setToast(null);
  }

  const allExercises = [...MORNING_EXERCISES, ...EVENING_EXERCISES];
  const doneCount = allExercises.filter((e) => completed.has(e.id)).length;
  const allDone = doneCount === allExercises.length && doneCount > 0;
  // Sakin cümle: "1/5" çubuğu yerine (yapılmamış maddeler "yapmadın" diye bakmasın).
  const calmLine = allDone
    ? t('practice.allDone')
    : `${doneCount > 0 ? `${t('practice.calmCount', { n: doneCount })} ` : ''}${t('practice.closeSub')}`;

  const toastTranslateY = toastAnim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });

  const other: DayPart = part === 'evening' ? 'morning' : 'evening';
  const listOf = (p: DayPart) => (p === 'evening' ? EVENING_EXERCISES : MORNING_EXERCISES);
  const sectionFor = (p: DayPart, folded: boolean) => (
    <ExerciseSection
      part={p}
      exercises={listOf(p)}
      completed={completed}
      folded={folded}
      onUnfold={() => setUnfolded(true)}
      onToggle={(ex) => tapCheckbox(ex, p)}
      onOpen={(ex) => openExercise({ ...ex, icon: p })}
      firstRowRef={p === part ? firstRowRef : undefined}
    />
  );

  return (
    <SafeAreaView ref={rootRef} style={styles.container}>
      <LinearGradient
        colors={[Colors.tint(Colors.isDark ? 0.08 : 0.09), 'transparent']}
        style={styles.grad}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

          {/* 1. Başlık + sakin cümle */}
          <StaggerSection delay={0}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {t(part === 'morning' ? 'practice.calmTitle' : 'practice.calmTitleEve')}
              </Text>
              <Text style={styles.intro} accessibilityLiveRegion="polite">
                {view === 'programs' ? t('practice.programsIntro') : calmLine}
              </Text>
            </View>

            <View style={styles.seg} accessibilityRole="tablist">
              {(['today', 'programs'] as const).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => { setView(v); scrollRef.current?.scrollTo({ y: 0, animated: false }); }}
                  style={[styles.segBtn, view === v && styles.segBtnOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: view === v }}
                >
                  <Text style={[styles.segText, view === v && styles.segTextOn]}>{t(v === 'today' ? 'practice.segToday' : 'practice.segPrograms')}</Text>
                </Pressable>
              ))}
            </View>
          </StaggerSection>

          {view === 'programs' ? <PracticePrograms /> : <>

          {focusStep && (
            <StaggerSection delay={45}>
              <FocusStepCard focus={focusStep} onChange={setFocusStep} />
            </StaggerSection>
          )}

          {/* 2. Günün o anki bölümü (açık) */}
          <StaggerSection delay={90}>{sectionFor(part, false)}</StaggerSection>

          {/* 3. Günlük — o anki bölümün hemen altında.
              onLayout dıştaki bölümde: iç kartın y'si bölüme göre (0) olur, kaydırma yanlış yere giderdi. */}
          <StaggerSection
            delay={180}
            onLayout={(e) => {
              journalY.current = e.nativeEvent.layout.y;
              if (focus === 'journal') scrollToJournal();
            }}
          >
            <JournalCard />
          </StaggerSection>

          {/* 4. Öteki bölüm (katlı; dokununca açılır) */}
          <StaggerSection delay={270}>{sectionFor(other, !unfolded)}</StaggerSection>

          {/* 5. Günün kavramı */}
          <StaggerSection delay={360}>
            <ConceptOfDayCard />
          </StaggerSection>
          </>}

        </ScrollView>
      </KeyboardAvoidingView>

      <ExerciseSheet
        exercise={selected}
        completed={selected ? completed.has(selected.id) : false}
        onComplete={() => { if (selected) { markExercise(selected, true); setSelected(null); } }}
        onUnmark={() => { if (selected) { markExercise(selected, false); setSelected(null); } }}
        onClose={() => setSelected(null)}
        labels={{
          complete: t('practice.complete'),
          doneToday: t('practice.doneToday'),
          unmark: t('practice.unmark'),
          close: t('practice.close'),
        }}
      />

      {toast && (
        <Animated.View
          style={[styles.toast, { opacity: toastAnim, transform: [{ translateY: toastTranslateY }] }]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Text style={styles.toastText} numberOfLines={2}>
            {t(toast.done ? 'practice.toastDone' : 'practice.toastUndone', { name: toast.name })}
          </Text>
          <TouchableOpacity onPress={undoToast} style={styles.toastBtn} accessibilityRole="button">
            <Text style={styles.toastBtnText}>{t('practice.undoShort')}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
      <FirstTip
        id="practice"
        text={t('tip.practice')}
        target={firstRowRef}
        container={rootRef}
        enabled={listOf(part).length > 0 && view === 'today'}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────
const makeStyles = (Colors: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  grad: { position: 'absolute', top: 0, left: 0, right: 0, height: 280 },
  scroll: { padding: 24, paddingBottom: 48 },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, backgroundColor: Colors.isDark ? Colors.stone2 : Colors.stone3, marginBottom: 22 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: Colors.isDark
    ? { backgroundColor: Colors.stone4 }
    : { backgroundColor: Colors.stone2, ...(Platform.select({ ios: { shadowColor: '#1D2A2F', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3 }, android: { elevation: 1 }, default: {} }) ?? {}) },
  segText: { fontFamily: Fonts.jostMedium, fontSize: 15, color: Colors.muted },
  segTextOn: { color: Colors.text },

  header: { marginBottom: 20, marginTop: 8 },
  title: { fontFamily: Fonts.cormorantItalic, fontSize: 30, color: Colors.text, letterSpacing: 0.3, marginBottom: 8, lineHeight: 36 },
  intro: { fontFamily: Fonts.jost, fontSize: 15, color: Colors.text2, lineHeight: 23 },

  // Toast
  toast: {
    position: 'absolute', left: 16, right: 16, bottom: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.stone3, borderRadius: 18, paddingLeft: 16, paddingRight: 6, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.tint(0.35),
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  toastText: { flex: 1, fontFamily: Fonts.jost, fontSize: 14, color: Colors.text, lineHeight: 19 },
  toastBtn: { minWidth: 88, minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  toastBtnText: { fontFamily: Fonts.jostMedium, fontSize: 14, color: Colors.sand2, letterSpacing: 0.3 },
});
