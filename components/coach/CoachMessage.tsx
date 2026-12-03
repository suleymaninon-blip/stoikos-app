import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Fonts } from '../../constants/theme';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang, localeOf } from '../../constants/i18n';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import StoikosMark from '../StoikosMark';
import { cleanMarkdown, inlineWords, parseResponse, type Message } from './messageFormat';
import { coachShadow } from './shadow';

function FormattedText({ text, style, em, strong }: { text: string; style: any; em: any; strong: any }) {
  const paras = useMemo(() => text.split('\n').map(inlineWords), [text]);
  return (
    <Text style={style}>
      {paras.map((words, pi) => (
        <React.Fragment key={pi}>
          {pi > 0 && '\n'}
          {words.map((x, wi) => (
            <Text key={wi} style={x.strong ? strong : x.em ? em : undefined}>
              {(wi > 0 ? ' ' : '') + x.w}
            </Text>
          ))}
        </React.Fragment>
      ))}
    </Text>
  );
}

// ─── MessageBubble ────────────────────────────────────────
// Yeni koç cevabı kelime kelime belirir (10 Kasım 2026): 6 px aşağıdan, 32 ms arayla, en geç 1,4 sn.
// Ekran okuyucu metni tek seferde okur.
function RevealText({ text, style, em, strong }: { text: string; style: any; em: any; strong: any }) {
  const paras = useMemo(() => text.split('\n').map(inlineWords), [text]);
  const total = paras.reduce((n, p) => n + p.length, 0);
  const vals = useRef(Array.from({ length: total }, () => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.parallel(
      vals.map((v, i) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 420,
          delay: Math.min(i * 32, 1400),
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      )
    ).start();
  }, []);
  let k = 0;
  return (
    <View accessible accessibilityLabel={text}>
      {paras.map((words, pi) =>
        words.length === 0 ? (
          <View key={pi} style={{ height: 12 }} />
        ) : (
          <View key={pi} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {words.map((w, wi) => {
              const v = vals[k++];
              return (
                <Animated.Text
                  key={wi}
                  style={[
                    style,
                    w.strong ? strong : w.em ? em : null,
                    {
                      marginRight: 4.5,
                      opacity: v,
                      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
                    },
                  ]}
                >
                  {w.w}
                </Animated.Text>
              );
            })}
          </View>
        )
      )}
    </View>
  );
}

export function MessageBubble({
  message,
  reveal,
  onLayout,
}: {
  message: Message;
  reveal?: boolean;
  onLayout?: (y: number) => void;
}) {
  const { lang } = useLang(); // saat, telefonun değil uygulamanın diliyle (TR 18:39, EN 6:39 PM)
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const isUser = message.role === 'user';
  const reduce = useReduceMotion();
  const animate = !!reveal && !reduce;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(animate ? 0 : 10)).current;
  const scaleAnim = useRef(new Animated.Value(animate ? 0.86 : 1)).current;

  useEffect(() => {
    const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: animate ? 420 : 300,
        easing: animate ? ease : undefined,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 420, easing: ease, useNativeDriver: true }),
    ]).start();
  }, []);

  if (isUser) {
    return (
      <Animated.View style={[styles.userBubbleWrap, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={[styles.userBubble, styles.cardShadow]}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
        <Text style={styles.timeMeta}>
          {message.timestamp.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </Animated.View>
    );
  }

  const parsed = parseResponse(message.content);
  const body = cleanMarkdown(parsed.body);
  const quote = parsed.quote && parsed.quote.replace(/\*\*|\*/g, '');
  return (
    <Animated.View
      onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined}
      style={[
        styles.aiBubbleWrap,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }], transformOrigin: 'left top' },
      ]}
    >
      <View style={styles.aiLabelRow}>
        <StoikosMark size={12} variant="line" color={Colors.sand} />
        <Text style={styles.aiLabel}>STOIKOS</Text>
      </View>
      <View style={[styles.aiBubble, styles.cardShadow]}>
        {animate ? (
          <RevealText text={body} style={styles.aiText} em={styles.aiEm} strong={styles.aiStrong} />
        ) : (
          <FormattedText text={body} style={styles.aiText} em={styles.aiEm} strong={styles.aiStrong} />
        )}
        {quote && (
          <View style={styles.quoteInline}>
            <Text style={styles.quoteInlineText}>{quote}</Text>
          </View>
        )}
      </View>
      <Text style={styles.timeMeta}>
        {message.timestamp.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' })}
      </Text>
    </Animated.View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    cardShadow: coachShadow(Colors),
    userBubbleWrap: { alignItems: 'flex-end' },
    userBubble: {
      backgroundColor: Colors.stone3,
      borderRadius: 20,
      borderBottomRightRadius: 6,
      paddingHorizontal: 16,
      paddingVertical: 13,
      maxWidth: '82%',
      borderWidth: 1,
      borderColor: Colors.overlay(0.06),
    },
    userText: { fontFamily: Fonts.jost, fontSize: 16, lineHeight: 24, color: Colors.text },

    aiBubbleWrap: { alignItems: 'flex-start' },
    aiLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6, opacity: 0.85 },
    aiLabel: { fontFamily: Fonts.cinzel, fontSize: 11, letterSpacing: 1.5, color: Colors.sand },
    aiBubble: {
      backgroundColor: Colors.tint(Colors.isDark ? 0.09 : 0.07),
      borderRadius: 22,
      borderBottomLeftRadius: 6,
      padding: 18,
      maxWidth: '90%',
      borderWidth: 1,
      borderColor: Colors.tint(0.18),
    },
    aiText: { fontFamily: Fonts.jost, fontSize: 16, lineHeight: 26, color: Colors.text },
    aiEm: { fontStyle: 'italic', color: Colors.sand2 },
    aiStrong: { fontFamily: Fonts.jostMedium },
    quoteInline: {
      marginTop: 14,
      paddingTop: 12,
      paddingLeft: 12,
      borderLeftWidth: 2,
      borderLeftColor: Colors.sand,
      borderTopWidth: 1,
      borderTopColor: Colors.tint(0.15),
    },
    quoteInlineText: { fontFamily: Fonts.cormorantItalic, fontSize: 17, lineHeight: 24, color: Colors.sand2 },
    timeMeta: { fontFamily: Fonts.jost, fontSize: 11, color: Colors.muted, marginTop: 5, letterSpacing: 0.3 },
  });
