import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Fonts } from '../../constants/theme';
import { useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import { COACH_SUGGESTIONS } from '../../constants/content';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { CalmPressable } from '../CalmPressable';
import { coachShadow } from './shadow';

/** Boş sohbette hazır konular + koçun ne olduğu/yazının nereye gittiği notu. */
export function CoachSuggestions({ onPick }: { onPick: (s: string) => void }) {
  const styles = useStyles(makeStyles);
  const { t, lang } = useLang();
  const suggestions = COACH_SUGGESTIONS[lang];
  return (
    <View style={styles.suggestions}>
      <Text style={styles.suggestionsLabel}>{t('coach.topics')}</Text>
      <View style={styles.chipsWrap}>
        {suggestions.map((s, i) => (
          <StaggerChip key={s} delay={80 + i * 55} label={s} onPress={() => onPick(s)} />
        ))}
      </View>
      {/* İlk kez gelen kişi neyle konuştuğunu ve yazdığının nereye gittiğini bilmeli */}
      <Text style={styles.disclaimer}>{t('coach.disclaimer')}</Text>
    </View>
  );
}

// ── Öneri çipleri için kademeli giriş ──
function StaggerChip({ delay, label, onPress }: { delay: number; label: string; onPress: () => void }) {
  const styles = useStyles(makeStyles);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;
  const reduce = useReduceMotion();

  useEffect(() => {
    if (reduce) { opacity.setValue(1); translateY.setValue(0); return; }
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 450, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [delay, opacity, translateY, reduce]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <CalmPressable style={[styles.chip, styles.cardShadow]} onPress={onPress} pressScale={0.96}>
        <Text style={styles.chipText}>{label}</Text>
      </CalmPressable>
    </Animated.View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    cardShadow: coachShadow(Colors),
    suggestions: { marginTop: 18 },
    disclaimer: { fontFamily: Fonts.jost, fontSize: 12, lineHeight: 18, color: Colors.muted, marginTop: 18 },
    suggestionsLabel: { fontFamily: Fonts.jostMedium, fontSize: 11, letterSpacing: 2, color: Colors.muted, marginBottom: 12 },
    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    chip: {
      backgroundColor: Colors.stone2,
      borderRadius: 22,
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: Colors.tint(0.22),
    },
    chipText: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.text2 },
  });
