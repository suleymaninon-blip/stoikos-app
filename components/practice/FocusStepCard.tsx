import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Fonts } from '../../constants/theme';
import { useStyles, type Palette } from '../../constants/themeContext';
import { useLang, upper } from '../../constants/i18n';
import { setFocus, setFocusDone, type Focus } from '../../constants/focus';
import { reportPulse } from '../../constants/stoa';
import { PaperBg } from '../PaperBg';
import { practiceShadow } from './cardStyle';

/** "Bugünün adımı" — Kontrol Eleği'nin netlik ekranında seçildiyse (24 Kasım 2026). */
export function FocusStepCard({ focus, onChange }: { focus: Focus; onChange: (f: Focus | null) => void }) {
  const styles = useStyles(makeStyles);
  const { t, lang } = useLang();
  return (
    <View style={[styles.card, styles.shadow, focus.done && styles.cardDone]}>
      <PaperBg radius={24} />
      <View style={styles.head}>
        <Text style={styles.label}>{upper(t('practice.focusTitle'), lang)}</Text>
        <Text style={styles.from}>{t('practice.focusFrom')}</Text>
      </View>
      <Text style={[styles.text, focus.done && styles.textDone]}>{focus.text}</Text>
      <View style={styles.actions}>
        <Pressable
          onPress={async () => { const f = await setFocusDone(!focus.done); if (f) { onChange(f); if (f.done) reportPulse('practice'); } }}
          style={[styles.btn, focus.done && styles.btnOn]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: focus.done }}
        >
          <Text style={[styles.btnText, focus.done && styles.btnTextOn]}>{focus.done ? '✓ ' : ''}{t('practice.focusDone')}</Text>
        </Pressable>
        <Pressable onPress={async () => { await setFocus(null); onChange(null); }} style={styles.remove} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.removeText}>{t('practice.focusRemove')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  card: {
    borderRadius: 24, borderWidth: 1.5, borderColor: Colors.tint(0.45), padding: 18, marginBottom: 18,
    backgroundColor: Colors.isDark ? Colors.stone2 : Colors.stone,
  },
  shadow: practiceShadow(Colors),
  cardDone: { borderColor: Colors.stone4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 },
  label: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 1.8, color: Colors.sand },
  from: { fontFamily: Fonts.jost, fontSize: 12, color: Colors.muted, flexShrink: 1, textAlign: 'right' },
  text: { fontFamily: Fonts.cormorant, fontSize: 22, lineHeight: 28, color: Colors.text },
  textDone: { color: Colors.muted, textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  btn: { minHeight: 40, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.sand, justifyContent: 'center' },
  btnOn: { backgroundColor: Colors.sand },
  btnText: { fontFamily: Fonts.jostMedium, fontSize: 14, color: Colors.sand },
  btnTextOn: { color: Colors.onAccent },
  remove: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 },
  removeText: { fontFamily: Fonts.jost, fontSize: 13, color: Colors.muted },
});
