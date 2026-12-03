import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { Fonts } from '../../constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useStyles, type Palette } from '../../constants/themeContext';
import { useLang } from '../../constants/i18n';
import { router, useLocalSearchParams } from 'expo-router';
import { FirstTip } from '../../components/FirstTip';
import { Paywall } from '../../components/Paywall';
import { CoachWaiting } from '../../components/CoachWaiting';
import { onDataReset } from '../../constants/dataReset';
import { MessageBubble } from '../../components/coach/CoachMessage';
import { CoachHeader } from '../../components/coach/CoachHeader';
import { CoachSuggestions } from '../../components/coach/CoachSuggestions';
import { CoachComposer } from '../../components/coach/CoachComposer';
import { useCoachChat } from '../../components/coach/useCoachChat';

/**
 * Koç ekranı. Parçalar `components/coach/` altında (3 Aralık 2026, davranış değişmeden bölündü):
 * sohbet mantığı `useCoachChat`, balon + cevap biçimi `CoachMessage`, başlık/rozet `CoachHeader`,
 * boş sohbetteki konular `CoachSuggestions`, yazma alanı ve hak bitti kartları `CoachComposer`.
 */
export default function CoachScreen() {
  const { C: Colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { t } = useLang();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const chat = useCoachChat({ onPaywall: () => setPaywallOpen(true) });
  const { messages, loading, closing, revealId } = chat;

  const [input, setInput] = useState('');
  const rootRef = useRef<View>(null);
  const inputTipRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Kontrol Eleği'nden "Bunu koçla konuş": elinde olan maddeler yazı alanına taslak olarak gelir, gönderilmez.
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    if (!draft) return;
    setInput(String(draft));
    router.setParams({ draft: '' });
  }, [draft]);

  // "Tüm verilerimi sil": yazı alanındaki taslak da gitsin (sohbeti useCoachChat temizler).
  useEffect(() => onDataReset(() => { setInput(''); }), []);

  // Yeni mesajda sona kaydır — ama koçun yeni cevabında değil: uzun cevapta kişi metnin sonunda
  // kalıyordu (10 Kasım 2026). O cevap yerleşince başına kaydırılır (onRevealLayout).
  const revealScrolled = useRef<string | null>(null);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!loading && last?.role === 'assistant' && last.id === revealId) return;
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages, loading]);
  const onRevealLayout = (id: string) => (y: number) => {
    if (revealScrolled.current === id) return;
    revealScrolled.current = id;
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), 60);
  };

  const send = (text?: string) => chat.send(text || input, () => setInput(''));

  return (
    <SafeAreaView ref={rootRef} style={styles.container}>
      <LinearGradient
        colors={[Colors.tint(Colors.isDark ? 0.07 : 0.08), 'transparent']}
        style={styles.gradientTop}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      <CoachHeader
        quota={chat.quota}
        exhausted={chat.exhausted}
        weekly={chat.weekly}
        resetDay={chat.resetDay}
        onPaywall={() => setPaywallOpen(true)}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={styles.messages}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerSymbol}>✦</Text>
            <View style={styles.dividerLine} />
          </View>

          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              reveal={msg.id === revealId}
              onLayout={msg.id === revealId ? onRevealLayout(msg.id) : undefined}
            />
          ))}

          {loading && <CoachWaiting closing={closing} />}

          {messages.length <= 1 && <CoachSuggestions onPick={(s) => send(s)} />}

          {/* Sohbeti silmek başlıkta değil, konuşmanın sonunda (3 Aralık 2026, Süleyman onayı; onay sorusu aynı). */}
          {messages.length > 1 && !loading && (
            <View style={styles.newChatRow}>
              <Pressable onPress={chat.clearChat} style={styles.newChatBtn} accessibilityRole="button" hitSlop={6}>
                <Text style={styles.newChatText}>{t('coach.newChat')}</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>

        <CoachComposer
          input={input}
          onChangeText={setInput}
          onSend={() => send()}
          loading={loading}
          quota={chat.quota}
          exhausted={chat.exhausted}
          weekly={chat.weekly}
          resetDay={chat.resetDay}
          onPaywall={() => setPaywallOpen(true)}
          tipRef={inputTipRef}
        />
      </KeyboardAvoidingView>

      {/* onSubscribe verilmedi → buton "yakında" durumunda; RevenueCat bağlanınca buraya geçilecek. */}
      <Paywall visible={paywallOpen} onClose={() => setPaywallOpen(false)} />
      <FirstTip id="coach" text={t('tip.coach')} target={inputTipRef} container={rootRef} />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────
const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.bg },
    gradientTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
    messages: { flex: 1 },
    messagesContent: { padding: 20, gap: 18, paddingBottom: 14 },
    divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    dividerLine: { flex: 1, height: 1, backgroundColor: Colors.tint(0.12) },
    dividerSymbol: { fontSize: 12, color: Colors.sand, opacity: 0.5 },
    newChatRow: { flexDirection: 'row', justifyContent: 'center' },
    newChatBtn: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
    newChatText: { fontFamily: Fonts.jost, fontSize: 14, color: Colors.muted, textDecorationLine: 'underline' },
  });
