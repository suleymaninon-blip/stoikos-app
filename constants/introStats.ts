// Açılış ölçümü — YALNIZ cihazda (30 Kasım 2026). Sunucuya hiçbir şey gönderilmez; gönderilecek olursa
// gizlilik metni 1.6 gerekir. "Tüm verilerimi sil" stoikos_ önekiyle bunu da siler.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'stoikos_intro_stats';
export type IntroStat = 'skipped' | 'firstBreathDone' | 'firstBreathSkipped' | 'resumeTapped';

/** Sayacı bir artırır; hata sessizce yutulur (ölçüm hiçbir akışı bozmamalı). */
export function bumpIntroStat(k: IntroStat): void {
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      let o: Record<string, number> = {};
      try { o = raw ? JSON.parse(raw) : {}; } catch {}
      o[k] = (Number(o[k]) || 0) + 1;
      return AsyncStorage.setItem(KEY, JSON.stringify(o));
    })
    .catch(() => {});
}

// Uygulama bir bildirime dokunularak açıldıysa açılıştaki "Bugün" satırı yönlendirme yapmaz
// (ReminderSync zaten bildirimin ekranını açıyor; iki yönlendirme çakışmasın).
let fromNotification = false;
export const markNotificationLaunch = () => { fromNotification = true; };
export const isNotificationLaunch = () => fromNotification;
