import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import { File, Directory, Paths } from 'expo-file-system';
import { AUDIO } from './audioManifest';
import { AUDIO_REST } from './audioRestManifest';

/**
 * Kavram sesli anlatımı.
 *
 * İki parça (6 Aralık 2026, Süleyman: "Plus'ta tüm metnin seslendirmesini vadediyoruz"):
 *  1. Giriş (ilk paragraf) uygulamaya gömülü: dokununca anında, internetsiz başlar (`AUDIO`).
 *  2. Devamı stoikos.app'te (`AUDIO_REST`, scripts/generate-audio-rest.ts): ~60 MB, uygulamaya gömülmez.
 *     Native'de giriş çalarken arka planda telefona indirilir (Belgeler/concept-audio/), sonra hep oradan
 *     çalar; indirme yetişmediyse o seferlik doğrudan internetten akar. Web'de tarayıcı önbelleği yeter.
 *     İnternet yoksa yalnız giriş çalar, sessizce biter.
 */

let current: Audio.Sound | null = null;
// Her çal/durdur isteği bu sayacı artırır. Ses dosyası yüklenirken (createAsync sürerken) durdurma ya da
// yeni bir çalma istenirse, yüklenen ses "eski" kalır ve hemen kapatılır.
// 21 Kasım 2026 (kullanıcı: "ses başlıyor ama kapanmıyor, menüden çıksam da devam ediyor"): eskiden
// yükleme sırasında durdurmaya basılınca `current` henüz boş olduğu için hiçbir şey durmuyor, ses birazdan
// başlıyordu; iki hızlı dokunuşta da ilk ses `current`'tan düşüp sahipsiz kalıyor, hiç kapatılamıyordu.
let gen = 0;

const REST_ORIGIN = 'https://stoikos.app';
// Web'de göreli yol: önizleme dallarında (*.pages.dev) da kendi kopyası çalsın.
const restUrl = (key: string) =>
  `${Platform.OS === 'web' ? '' : REST_ORIGIN}/audio/concepts/${key}-rest.mp3?v=${AUDIO_REST[key]}`;

// Bu içerik için önceden üretilmiş ses var mı?
export function hasAudio(key: string): boolean {
  return AUDIO[key] != null;
}

/** Devam kısmı da var mı (tüm metin okunuyor mu)? */
export function hasFullAudio(key: string): boolean {
  return AUDIO[key] != null && AUDIO_REST[key] != null;
}

// ─── Telefonda saklanan devam dosyaları (yalnız native) ───────────
const downloads = new Map<string, Promise<string | null>>();

function restDir(): Directory {
  const dir = new Directory(Paths.document, 'concept-audio');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

function restFile(key: string): File {
  return new File(restDir(), `${key}-rest-${AUDIO_REST[key]}.mp3`);
}

/** İndirilmiş dosyanın adresi; yoksa null. */
function localRest(key: string): string | null {
  if (Platform.OS === 'web') return null;
  try {
    const f = restFile(key);
    return f.exists && (f.size ?? 0) > 0 ? f.uri : null;
  } catch {
    return null;
  }
}

/** Devamı telefona indir (aynı anahtar için tek indirme). Eski sürümleri temizler. */
function prefetchRest(key: string): Promise<string | null> {
  if (Platform.OS === 'web' || !AUDIO_REST[key]) return Promise.resolve(null);
  const have = localRest(key);
  if (have) return Promise.resolve(have);
  let p = downloads.get(key);
  if (p) return p;
  p = (async () => {
    try {
      const dir = restDir();
      // aynı kavramın eski sürümleri (metin değişip yeniden üretildiyse)
      for (const item of dir.list()) {
        if (item instanceof File && item.name.startsWith(`${key}-rest-`)) { try { item.delete(); } catch {} }
      }
      const f = await File.downloadFileAsync(restUrl(key), restFile(key), { idempotent: true });
      return f.uri;
    } catch {
      return null;
    } finally {
      downloads.delete(key);
    }
  })();
  downloads.set(key, p);
  return p;
}

export async function stopAudio(): Promise<void> {
  gen++;
  const s = current;
  current = null;
  if (s) {
    try { await s.stopAsync(); } catch {}
    try { await s.unloadAsync(); } catch {}
  }
}

/** Bir sesi çalar; bitince `onEnd(true)`, hata ya da iptal olursa `onEnd(false)`. */
async function playOne(source: any, my: number, onEnd: (finished: boolean) => void): Promise<void> {
  try {
    const { sound } = await Audio.Sound.createAsync(source, { shouldPlay: true });
    if (my !== gen) {
      // Yüklenirken durdurma ya da başka bir çalma istendi: bu sesi hemen kapat.
      try { await sound.stopAsync(); } catch {}
      try { await sound.unloadAsync(); } catch {}
      return;
    }
    current = sound;
    sound.setOnPlaybackStatusUpdate((st: any) => {
      if (st.isLoaded && st.didJustFinish) {
        sound.unloadAsync().catch(() => {});
        if (current === sound) current = null;
        if (my === gen) onEnd(true);
      }
    });
  } catch {
    if (my === gen) onEnd(false);
  }
}

// Gömülü girişi, ardından (varsa) devamını çal; hepsi bitince ya da ses yoksa onDone çağrılır.
// ⚠️ iOS: ilk `play` dokunuşla aynı görevde başlamalı — `createAsync`'ten önce yalnız setAudioModeAsync var.
export async function playAudio(key: string, onDone: () => void): Promise<void> {
  await stopAudio();
  const my = ++gen;
  const mod = AUDIO[key];
  if (mod == null) { onDone(); return; }
  const hasRest = AUDIO_REST[key] != null;
  if (hasRest) prefetchRest(key); // giriş çalarken arka planda indir
  await Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
  await playOne(mod as any, my, (finished) => {
    if (!finished || !hasRest) { onDone(); return; }
    // Giriş bitti: indirilmiş dosya hazırsa ondan, değilse doğrudan internetten çal.
    const uri = localRest(key) ?? restUrl(key);
    playOne({ uri }, my, () => onDone());
  });
}
