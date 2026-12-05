/**
 * Kavram sesinin DEVAMINI üretir (5 Aralık 2026). Giriş sesi (ilk paragraf) uygulamaya gömülü kalır
 * (`npm run gen-audio`, assets/audio); devamı ~60 MB olacağından gömülmez:
 *   website/audio/concepts/<key>-rest.mp3  →  https://stoikos.app/audio/concepts/<key>-rest.mp3
 * Uygulama giriş bitince devamı çalar; native'de ilk dinlemede telefona indirir (constants/audio.ts).
 *
 * Çalıştır:
 *   npm run gen-audio-rest              (eksikleri üretir; anahtar ortamda ağ sırrı olarak ya da ELEVEN_API_KEY)
 *   npm run gen-audio-rest -- --only=tr (yalnız bir dil)
 *   npm run gen-audio-rest -- --dry     (yalnız karakter sayısı; kredi harcamaz)
 *
 * Mevcut dosyaları atlar. Metni değişen bir kavramı yeniden üretmek için önce mp3'ünü sil.
 * Sonunda constants/audioRestManifest.ts yazılır (anahtar → dosya özeti; özet değişince telefon yeniden indirir).
 */
import { getAudioRestItems } from '../constants/content';
import type { Lang } from '../constants/i18n';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// Bulut ortamında anahtar ağ sırrı olarak vekil sunucuda eklenir; burada yer tutucu yeter.
const KEY = process.env.ELEVEN_API_KEY || 'proxy-injected';
const MODEL = 'eleven_multilingual_v2';
// Konuşma için 64 kb/s yeterli; 128 kb/s'nin yarısı yer kaplar (toplam ~55 MB yerine ~110 MB olurdu).
const FORMAT = 'mp3_44100_64';

// Giriş sesleriyle AYNI sesler (scripts/generate-audio.ts) — devam aynı ağızdan sürmeli.
const VOICE_BY_LANG: Record<Lang, string> = {
  tr: 'pMQM2vAjnEa9PmfDvgkY', // Sukru Terzi
  en: 'DMyrgzQFny3JI1Y1paM5', // Donovan
  de: 'kaGxVtjLwllv1bi2GFag', // David
  ru: 'rQOBu7YxCDxGiFdTm28w', // Artem Lebedev
  fr: 'nr2EGJNe96rzn9FRlTId', // Yann - Narrator
  es: 'k8cFOyAg7B9qwBlDDNTC', // Miguel
};

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7);
const dry = args.includes('--dry');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'website', 'audio', 'concepts');
fs.mkdirSync(OUT, { recursive: true });

async function synth(text: string, previous: string, voiceId: string): Promise<Buffer> {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${FORMAT}`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      previous_text: previous,
      voice_settings: { stability: 0.5, similarity_boost: 0.75, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

function writeManifest() {
  const files = fs.readdirSync(OUT).filter((f) => f.endsWith('-rest.mp3')).sort();
  const lines = files.map((f) => {
    const hash = crypto.createHash('md5').update(fs.readFileSync(path.join(OUT, f))).digest('hex').slice(0, 8);
    return `  '${f.replace(/-rest\.mp3$/, '')}': '${hash}',`;
  });
  const out =
    `// OTOMATİK ÜRETİLDİ — elle düzenleme. (npm run gen-audio-rest)\n` +
    `// Kavram sesinin devamı: stoikos.app/audio/concepts/<anahtar>-rest.mp3. Değer = dosya özeti (sürüm).\n` +
    `export const AUDIO_REST: Record<string, string> = {\n${lines.join('\n')}${lines.length ? '\n' : ''}};\n`;
  fs.writeFileSync(path.join(ROOT, 'constants', 'audioRestManifest.ts'), out);
  return files.length;
}

(async () => {
  const items = getAudioRestItems().filter((it) => !only || it.lang === only);
  const todo = items.filter((it) => {
    const f = path.join(OUT, `${it.key}-rest.mp3`);
    return !(fs.existsSync(f) && fs.statSync(f).size > 0);
  });
  const chars = todo.reduce((n, it) => n + it.text.length, 0);
  console.log(`${items.length} parça; eksik ${todo.length}, ${chars} karakter (~${chars} kredi).`);
  if (dry) return;

  let made = 0, failed = 0;
  for (const it of todo) {
    try {
      const buf = await synth(it.text, it.intro, VOICE_BY_LANG[it.lang]);
      fs.writeFileSync(path.join(OUT, `${it.key}-rest.mp3`), buf);
      made++;
      console.log(`✓ ${it.key} (${(buf.length / 1024).toFixed(0)} KB)`);
      await new Promise((r) => setTimeout(r, 300));
    } catch (e: any) {
      failed++;
      console.error(`✗ ${it.key}: ${e.message}`);
      if (/quota|credits|401|403/i.test(e.message)) break; // kredi/anahtar sorunu: boşuna devam etme
    }
  }
  const total = writeManifest();
  console.log(`\nBitti. Yeni: ${made}, hata: ${failed}, manifestte: ${total}.`);
})();
