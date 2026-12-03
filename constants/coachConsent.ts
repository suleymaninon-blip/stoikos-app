import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Günlüğü koçun okuması için açık rıza (KVKK). Varsayılan kapalı.
 * Değer: '1' açık, '0' kapalı, yok = henüz sorulmadı.
 * Pratik'teki günlük kartı ilk yazışta bir kez sorar (3 Aralık 2026, Süleyman onayı);
 * cevap Ayarlar → Verilerin'den değiştirilir. Açıkken bile not yalnız "Koça ilet"e dokununca gider.
 * Anahtar `stoikos_journal_` önekli ama günlük değil: `loadJournalEntries` onu atlıyor.
 */
export const COACH_CONSENT_KEY = 'stoikos_journal_coach_consent';

/** true / false, ya da henüz sorulmadıysa null. */
export async function getCoachConsent(): Promise<boolean | null> {
  try {
    const v = await AsyncStorage.getItem(COACH_CONSENT_KEY);
    return v == null ? null : v === '1';
  } catch {
    return null;
  }
}

export async function setCoachConsent(on: boolean): Promise<void> {
  await AsyncStorage.setItem(COACH_CONSENT_KEY, on ? '1' : '0');
}
