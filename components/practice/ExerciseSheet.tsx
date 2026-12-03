import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Pressable } from 'react-native';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import type { Exercise } from '../../constants/content';
import { DayPartIcon, type DayPart } from '../Icons';

export type OpenExercise = Exercise & { icon: DayPart };

const iconColor = (C: Palette, part: DayPart) => (part === 'morning' ? C.sand : C.moon);

// ─── Egzersiz sayfası (alttan açılır) ──────────────────────
export function ExerciseSheet({
  exercise, completed, onComplete, onUnmark, onClose, labels,
}: {
  exercise: OpenExercise | null;
  completed: boolean;
  onComplete: () => void;
  onUnmark: () => void;
  onClose: () => void;
  labels: { complete: string; doneToday: string; unmark: string; close: string };
}) {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  if (!exercise) return null;
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={labels.close} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <TouchableOpacity onPress={onClose} style={styles.sheetClose} accessibilityRole="button" accessibilityLabel={labels.close} hitSlop={6}>
            <Text style={styles.sheetCloseText}>✕</Text>
          </TouchableOpacity>
          <View style={styles.modalIcon}><DayPartIcon part={exercise.icon} size={40} color={iconColor(Colors, exercise.icon)} /></View>
          <Text style={styles.modalDuration}>{exercise.duration}</Text>
          <Text style={styles.modalName}>{exercise.name}</Text>
          <View style={styles.modalDivider} />
          <Text style={styles.modalDesc}>{exercise.desc}</Text>

          {completed ? (
            <>
              <View style={styles.sheetDoneBox} accessibilityRole="text">
                <Text style={styles.sheetDoneText}>✓ {labels.doneToday}</Text>
              </View>
              <TouchableOpacity onPress={onUnmark} style={styles.sheetUnmark} accessibilityRole="button">
                <Text style={styles.sheetUnmarkText}>{labels.unmark}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity style={styles.modalBtn} onPress={onComplete} activeOpacity={0.85} accessibilityRole="button">
              <Text style={styles.modalBtnText}>{labels.complete}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: Colors.stone2, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 28, paddingTop: 12, paddingBottom: 38, alignItems: 'center',
    borderWidth: 1, borderBottomWidth: 0, borderColor: Colors.tint(0.25),
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.overlay(0.14), marginBottom: 10 },
  sheetClose: {
    position: 'absolute', top: 14, right: 16, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.stone3,
  },
  sheetCloseText: { fontSize: 16, color: Colors.text2 },
  sheetDoneBox: {
    width: '100%', borderRadius: 16, paddingVertical: 15, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.tint(0.45),
  },
  sheetDoneText: { fontFamily: Fonts.cinzel, fontSize: 14, letterSpacing: 1, color: Colors.sand2 },
  sheetUnmark: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', marginTop: 6 },
  sheetUnmarkText: { fontFamily: Fonts.jost, fontSize: 14, color: Colors.muted, textDecorationLine: 'underline' },
  modalIcon: { marginBottom: 8 },
  modalDuration: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 2, color: Colors.sand, marginBottom: 6 },
  modalName: { fontFamily: Fonts.cinzel, fontSize: 22, color: Colors.text, textAlign: 'center', letterSpacing: 0.3 },
  modalDivider: { width: 40, height: 2, backgroundColor: Colors.tint(0.4), borderRadius: 1, marginVertical: 18 },
  modalDesc: { fontFamily: Fonts.jost, fontSize: 16, color: Colors.sand3, lineHeight: 26, textAlign: 'center', marginBottom: 26 },
  modalBtn: { width: '100%', backgroundColor: Colors.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  modalBtnText: { fontFamily: Fonts.cinzel, fontSize: 14, letterSpacing: 1, color: Colors.stone },
});
