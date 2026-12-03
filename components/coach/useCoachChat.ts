import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLang, localeOf } from '../../constants/i18n';
import { COACH_INITIAL } from '../../constants/content';
import { sendCoach, getCoachQuota, type CoachQuota } from '../../constants/api';
import { confirmAction } from '../../constants/dialog';
import { onDataReset } from '../../constants/dataReset';
import { WAIT_CLOSE_MS } from '../CoachWaiting';
import { ERR_PREFIX, isErr, type Message } from './messageFormat';

const CHAT_HISTORY_KEY = 'stoikos_chat_history';

/**
 * Koç sohbetinin bütün durumu: mesajlar (cihazda saklanır), gönderme, bekleme animasyonunun kapanışı,
 * hak (kota) ve sohbeti sıfırlama. Ekran yalnız çizer.
 * Kota yalnızca arayüz içindir; asıl kapı backend'de. null = bilinmiyor (ağ hatası).
 */
export function useCoachChat({ onPaywall }: { onPaywall: () => void }) {
  const { t, lang } = useLang();
  const makeInitial = useCallback(
    (): Message => ({ id: '0', role: 'assistant', content: COACH_INITIAL[lang], timestamp: new Date() }),
    [lang]
  );

  const [messages, setMessages] = useState<Message[]>(() => [
    { id: '0', role: 'assistant', content: COACH_INITIAL[lang], timestamp: new Date() },
  ]);
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState(false);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [quota, setQuota] = useState<CoachQuota | null>(null);
  const closeWait = () => {
    setClosing(true);
    return new Promise((r) => setTimeout(r, WAIT_CLOSE_MS));
  };

  const exhausted = quota != null && !quota.subscribed && (quota.remaining ?? 1) <= 0;
  const weekly = quota?.period === 'week';
  const resetDay = quota?.resetsAt
    ? new Date(quota.resetsAt).toLocaleDateString(localeOf(lang), { weekday: 'long' })
    : '';

  useEffect(() => {
    getCoachQuota().then(setQuota);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(CHAT_HISTORY_KEY).then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw) as Array<Omit<Message, 'timestamp'> & { timestamp: string }>;
          setMessages(saved.filter((m) => !isErr(m)).map((m) => ({ ...m, timestamp: new Date(m.timestamp) })));
        } catch {}
      }
    });
  }, []);

  useEffect(() => {
    setMessages((prev) => (prev.length === 1 && prev[0].id === '0' ? [makeInitial()] : prev));
  }, [lang, makeInitial]);

  // "Tüm verilerimi sil": bellekteki sohbet de gitsin, yoksa sonraki mesajda depoya geri yazılırdı.
  useEffect(() => onDataReset(() => { setMessages([makeInitial()]); }), [makeInitial]);

  const saveMessages = useCallback((msgs: Message[]) => {
    AsyncStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(msgs.filter((m) => !isErr(m))));
  }, []);

  /**
   * Mesajı gönderir. Gönderim kabul edilince (hak varsa, beklemede değilse) `onAccepted` hemen çağrılır;
   * ekran yazı alanını onunla boşaltır. Hak bittiyse Plus penceresi açılır, yazı alanı olduğu gibi kalır.
   */
  async function send(text: string, onAccepted?: () => void) {
    const content = text.trim();
    if (!content || loading) return;
    if (exhausted) {
      onPaywall();
      return;
    }
    onAccepted?.();
    const userMsg: Message = { id: Date.now().toString(), role: 'user', content, timestamp: new Date() };
    const withUser = [...messages, userMsg];
    setMessages(withUser);
    saveMessages(withUser);
    setLoading(true);

    try {
      // Karşılama mesajı (id '0') çıkar — Claude ilk mesajın 'user' olmasını ister.
      // Asıl kırpma backend'de (MAX_HISTORY_MESSAGES); buradaki pencere kasten daha geniş.
      const payload = withUser
        .filter((m) => m.id !== '0' && !isErr(m))
        .slice(-24)
        .map((m) => ({ role: m.role, content: m.content }))
        // Hata balonu atlanınca arka arkaya iki kullanıcı mesajı kalabiliyor: tek mesajda birleştir.
        .reduce<{ role: Message['role']; content: string }[]>((acc, m) => {
          const last = acc[acc.length - 1];
          if (last && last.role === m.role) last.content += '\n\n' + m.content;
          else acc.push({ ...m });
          return acc;
        }, []);
      const { reply, remaining, subscribed, ...rest } = await sendCoach(lang, payload);
      setQuota((q) =>
        q ? { ...q, remaining, subscribed, period: rest.period ?? q.period, resetsAt: rest.resetsAt ?? q.resetsAt } : q
      );
      const aiMsg: Message = { id: (Date.now() + 1).toString(), role: 'assistant', content: reply, timestamp: new Date() };
      await closeWait();
      setRevealId(aiMsg.id);
      const final = [...withUser, aiMsg];
      setMessages(final);
      saveMessages(final);
    } catch (e: any) {
      // Hak bitti → sohbete balon EKLEME: açıklama duvarda/kartta ve 6 dilde; backend'in gerekçesi yalnız Türkçe.
      if (e?.quotaExceeded) {
        setQuota((q) => ({
          ...(q ?? { subscribed: false, used: 0, limit: 0 }),
          remaining: 0,
          period: e.period ?? q?.period,
          resetsAt: e.resetsAt ?? q?.resetsAt,
        }));
        // Haftalık hakta duvar açılmaz: yazma alanının yerindeki kart ne zaman açılacağını söyler.
        if (e.period !== 'week') onPaywall();
        return;
      }
      const errContent =
        e?.rateLimitScope === 'minute'
          ? t('coach.tooFast')
          : e?.rateLimitScope === 'day'
          ? t('coach.dailyLimit')
          : e?.userMessage || t('coach.connError');
      await closeWait();
      setMessages((prev) => [
        ...prev,
        { id: ERR_PREFIX + (Date.now() + 1), role: 'assistant', content: errContent, timestamp: new Date() },
      ]);
    } finally {
      setLoading(false);
      setClosing(false);
    }
  }

  // Onaysız silmek tek dokunuşta konuşmayı kaybettiriyordu; mesaj sunucu hafızasının ayrıca Ayarlar'dan silindiğini söyler.
  async function clearChat() {
    if (messages.length > 1) {
      const ok = await confirmAction({
        title: t('coach.resetTitle'),
        message: t('coach.resetMsg'),
        confirmText: t('progress.reset'),
        cancelText: t('progress.cancel'),
        destructive: true,
      });
      if (!ok) return;
    }
    setMessages([makeInitial()]);
    AsyncStorage.removeItem(CHAT_HISTORY_KEY);
  }

  return { messages, loading, closing, revealId, quota, exhausted, weekly, resetDay, send, clearChat };
}
