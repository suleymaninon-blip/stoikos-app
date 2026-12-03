import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Pressable, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import type { Exercise } from '../../constants/content';
import type { DayPart } from '../Icons';
import { PaperBg } from '../PaperBg';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { practiceCard, practiceShadow } from './cardStyle';

/**
 * Pratik'in sabah / akşam bölümü (3 Aralık 2026 sadeleşmesi, tasarım https://claude.ai/artifact/QjmdbSkqd4CzvRU1A7kxeX).
 * Günün o anki bölümü açık durur; öteki tek satıra katlanır ("Sabah · Güne Başlarken · 1/3 yapıldı ▾"), dokununca açılır.
 * Sayaç yalnız katlanmış satırda; açık bölümde sayı yok (üstteki sakin cümle yeter).
 */
export function ExerciseSection({
  part, exercises, completed, folded, onUnfold, onToggle, onOpen, firstRowRef,
}: {
  part: DayPart;
  exercises: Exercise[];
  completed: Set<string>;
  folded: boolean;
  onUnfold: () => void;
  onToggle: (ex: Exercise) => void;
  onOpen: (ex: Exercise) => void;
  /** FirstTip hedefi: açık bölümün ilk satırı. */
  firstRowRef?: React.RefObject<View | null>;
}) {
  const styles = useStyles(makeStyles);
  const { t } = useLang();
  const evening = part === 'evening';
  const tag = t(evening ? 'practice.eveningTag' : 'practice.morningTag');
  const title = t(evening ? 'practice.eveningTitle' : 'practice.morningTitle');
  const done = exercises.filter((e) => completed.has(e.id)).length;

  if (folded) {
    const count = t('practice.foldDone', { n: done, total: exercises.length });
    return (
      <Pressable
        onPress={onUnfold}
        style={[styles.section, styles.shadow, styles.foldCard]}
        accessibilityRole="button"
        accessibilityState={{ expanded: false }}
        accessibilityLabel={`${tag} · ${title} · ${count}`}
      >
        <PaperBg radius={24} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.tag, evening && styles.moonTag]}>{tag}</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.foldCount}>{count} ▾</Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.section, styles.shadow]}>
      <PaperBg radius={24} />
      <View style={styles.header}>
        <Text style={[styles.tag, evening && styles.moonTag]}>{tag}</Text>
        <Text style={styles.title}>{title}</Text>
      </View>
      {exercises.map((ex, i) => (
        <View key={ex.id} ref={i === 0 ? firstRowRef : undefined} collapsable={false}>
          <ExerciseRow
            exercise={ex}
            completed={completed.has(ex.id)}
            onToggle={() => onToggle(ex)}
            onOpen={() => onOpen(ex)}
            markLabel={t('practice.markA11y', { name: ex.name })}
            openLabel={t('practice.openA11y', { name: ex.name })}
            isLast={i === exercises.length - 1}
          />
        </View>
      ))}
    </View>
  );
}

// ─── Liste satırı: kutucuk işaretler (yaylanarak), satır açar ───────────
// Tek dokunuşla işaretler/kaldırır, yanlış dokunuş alttaki "Geri al" şeridiyle düzeltilir.
// Kare çizim bilerek: yuvarlak daire radyo düğmesi gibi okunuyordu (egzersizler bağımsız).
// Satırdaki güneş/ay simgeleri 3 Aralık 2026'da kalktı (süs; bölüm başlığı zaten söylüyor).
function ExerciseRow({
  exercise, completed, onToggle, onOpen, markLabel, openLabel, isLast,
}: {
  exercise: Exercise;
  completed: boolean;
  onToggle: () => void;
  onOpen: () => void;
  markLabel: string;
  openLabel: string;
  isLast?: boolean;
}) {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const checkScale = useRef(new Animated.Value(1)).current;
  const isFirstRender = useRef(true);
  const reduce = useReduceMotion();

  // İşaret değişince kutucuk bir kez hafifçe yaylanır ("Hareketi Azalt"ta yok).
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (reduce) return;
    Animated.sequence([
      Animated.spring(checkScale, { toValue: 1.18, speed: 40, bounciness: 10, useNativeDriver: true }),
      Animated.spring(checkScale, { toValue: 1, speed: 28, bounciness: 6, useNativeDriver: true }),
    ]).start();
  }, [completed, checkScale, reduce]);

  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <Pressable
        onPress={onToggle}
        style={styles.rowCheckHit}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed }}
        accessibilityLabel={markLabel}
      >
        {({ pressed }) => (
          <Animated.View
            style={[
              styles.rowCheck,
              completed && styles.rowCheckDone,
              pressed && styles.rowCheckPressed,
              { transform: [{ scale: checkScale }] },
            ]}
          >
            {completed && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={Colors.stone} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            )}
          </Animated.View>
        )}
      </Pressable>
      <TouchableOpacity
        onPress={onOpen}
        activeOpacity={0.7}
        style={styles.rowBody}
        accessibilityRole="button"
        accessibilityLabel={openLabel}
      >
        <Text style={[styles.rowName, completed && styles.rowNameDone]} numberOfLines={1}>
          {exercise.name}
        </Text>
        <Text style={styles.rowDuration}>{exercise.duration}</Text>
        <Text style={styles.rowChevron}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  section: practiceCard(Colors),
  shadow: practiceShadow(Colors),
  foldCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, minHeight: 64 },
  foldCount: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.muted },
  header: { marginBottom: 8 },
  tag: { fontFamily: Fonts.jostMedium, fontSize: 11, letterSpacing: 2, color: Colors.sand, marginBottom: 2 },
  moonTag: { color: Colors.moon },
  title: { fontFamily: Fonts.cinzel, fontSize: 14, color: Colors.text, letterSpacing: 0.3 },

  row: {
    flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: Colors.overlay(0.05),
    paddingVertical: 2,
  },
  rowLast: { borderBottomWidth: 0 },
  rowCheckHit: { width: 48, height: 52, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 52, paddingLeft: 4 },
  rowCheck: {
    width: 28, height: 28, borderRadius: 8,
    borderWidth: 1.5, borderColor: Colors.tint(0.7),
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  rowCheckDone: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  rowCheckPressed: { transform: [{ scale: 0.92 }], backgroundColor: Colors.tint(0.18), borderColor: Colors.accent },
  rowName: { flex: 1, fontFamily: Fonts.jostMedium, fontSize: 16, color: Colors.text },
  rowNameDone: { color: Colors.muted },
  rowDuration: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.muted, letterSpacing: 0.3 },
  rowChevron: { fontSize: 20, color: Colors.stone4, marginLeft: 2 },
});
