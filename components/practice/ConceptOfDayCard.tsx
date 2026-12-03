import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import { getDailyConcept } from '../../constants/content';
import { ConceptGlyph } from '../ConceptGlyph';
import { ConceptModal } from '../ConceptModal';
import { PaperBg } from '../PaperBg';
import { practiceShadow } from './cardStyle';

/** Günün kavramı: yalnız ilk paragraf; tam metin kavram penceresinde (22 Ekim 2026). */
export function ConceptOfDayCard() {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const concept = getDailyConcept(lang);
  return (
    <>
      <View style={[styles.card, styles.shadow]}>
        <PaperBg radius={24} />
        {/* Bilgelik'teki kavramlarla aynı dil (21 Kasım 2026): gravür çizimi + sönen ayırıcı */}
        <View style={styles.head}>
          <ConceptGlyph latin={concept.latin} fallback={concept.icon} size={48} color={Colors.sand} />
          <View style={{ flex: 1 }}>
            <Text style={styles.tag}>{t('practice.conceptTag')}</Text>
            <Text style={styles.latin}>{concept.latin}</Text>
            <Text style={styles.name}>{concept.name}</Text>
          </View>
        </View>
        <LinearGradient
          colors={['transparent', Colors.tint(0.45), 'transparent']}
          start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
          style={styles.divider}
        />
        <Text style={styles.desc}>{concept.desc.split('\n\n')[0]}</Text>
        <TouchableOpacity onPress={() => setOpen(true)} style={styles.moreBtn} hitSlop={8} accessibilityRole="button">
          <Text style={styles.more}>{t('practice.readMore')}</Text>
        </TouchableOpacity>
      </View>
      <ConceptModal concept={open ? concept : null} onClose={() => setOpen(false)} />
    </>
  );
}

const makeStyles = (Colors: Palette) => StyleSheet.create({
  card: {
    backgroundColor: Colors.isDark ? Colors.stone2 : Colors.stone, borderRadius: 24, padding: 22,
    borderWidth: 1, borderColor: Colors.tint(0.18),
  },
  shadow: practiceShadow(Colors),
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  tag: { fontFamily: Fonts.jostMedium, fontSize: 12, letterSpacing: 2.5, color: Colors.sand, marginBottom: 6 },
  latin: { fontFamily: Fonts.cormorant, fontSize: 30, lineHeight: 34, color: Colors.sand3 },
  name: { fontFamily: Fonts.cormorantItalic, fontSize: 18, lineHeight: 22, color: Colors.text2 },
  divider: { height: 1, marginBottom: 14 },
  desc: { fontFamily: Fonts.jost, fontSize: 16, color: Colors.text2, lineHeight: 26 },
  moreBtn: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 6 },
  more: { fontFamily: Fonts.jostMedium, fontSize: 16, color: Colors.sand2 },
});
