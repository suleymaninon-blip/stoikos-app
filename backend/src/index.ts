/**
 * Stoikos Backend — Cloudflare Worker
 *
 * Görevleri:
 *  1) Anthropic API anahtarını GÜVENLE saklar (uygulamada anahtar olmaz)
 *  2) Koç isteklerini Claude'a iletir
 *  3) Her kullanıcının HAFIZASINI sunucuda (KV) tutar — kalıcı, cihaz değişse de kalır
 *  4) (sonra) abonelik doğrulaması eklenecek
 *
 * Uç noktalar:
 *   POST /coach        { userId, lang, messages: [{role, content}] }  -> { reply }
 *   GET  /memory/:id   -> { memory }            (hata ayıklama)
 *   POST /memory/reset { userId }               -> { ok }
 */

export interface Env {
  ANTHROPIC_API_KEY: string;
  MEMORY: KVNamespace;
  DB: D1Database;
  ADMIN_KEY: string;
}

const MODEL = 'claude-sonnet-4-6';       // koç yanıtları
const MODEL_FAST = 'claude-haiku-4-5';  // hafıza özeti + moderasyon (basit iş, ~3x ucuz)
const API = 'https://api.anthropic.com/v1/messages';

// Ücretsiz koç hakkı — ÖMÜR BOYU (yenilenmez). Dolunca abonelik gerekir.
//
// ⚠️ SIRA ÖNEMLİ — bunu RevenueCat bağlanmadan düşürmeyin.
// Bu dosya `main`'e girer girmez Worker otomatik deploy oluyor. Değer bugün
// düşürülürse test grubu duvara çarpar ama satın alınabilecek bir şey yoktur;
// Paywall `onSubscribe` verilmediği için "YAKINDA" durumunda kalıyor.
//
// Yayına çıkarken yapılacak (ayrıntı: docs/urun-degerlendirmesi.md → bulgu 2):
// düz bir "5 ömür boyu" DEĞİL, yenilenen bir hak. Koçun satış gerekçesi
// hafıza, ama hafızanın değeri ancak farklı günlerde dönüp koçun seni
// hatırladığını görünce anlaşılıyor — tek oturumda biten 5 mesaj bunu
// yapısal olarak engelliyor.
const FREE_COACH_MESSAGES = 50;

// Yenilenen ücretsiz hak (karar 22 Ekim 2026, kullanıcı: "haftada 3 soru olsun").
// İlk hafta 5 soru (tanışma), sonra haftada 3. Pencere İLK SORUDAN itibaren 7 gün;
// kullanılmayan hak birikmez. Tasarım: https://claude.ai/artifact/7FUoJUFfykpFDjmQGEK2fZ
// ⚠️ RevenueCat bağlandığı gün `true` yapılacak — o güne kadar satın alınabilecek
// bir şey yok, test grubu duvara çarpmasın diye eski ömür boyu sayaç (50) geçerli.
const WEEKLY_FREE_QUOTA = false;
const FREE_FIRST_WEEK = 5;
const FREE_PER_WEEK = 3;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Claude'a gönderilen sohbet geçmişi bu kadar mesajla sınırlı.
//
// Neden: geçmiş kırpılmadığında her yeni mesaj tüm konuşmayı baştan taşıyor,
// yani maliyet konuşma uzadıkça büyüyordu (50. mesaj 10.'nun ~4 katı).
// Kırpmak güvenli, çünkü kullanıcıya dair KALICI bilgiler zaten `mem:<userId>`
// hafızasında ve her istekte ayrı blok olarak gidiyor — burada yalnızca
// "az önce ne konuştuk" bağlamı taşınıyor.
const MAX_HISTORY_MESSAGES = 12;

/**
 * Geçmişi son N mesajla sınırlar.
 * Claude ilk mesajın 'user' olmasını şart koşuyor; kırpma sonrası başta
 * 'assistant' kalırsa onları atar.
 */
function trimHistory<T extends { role: string }>(messages: T[], max: number): T[] {
  let out = messages.slice(-max);
  while (out.length > 1 && out[0].role !== 'user') out = out.slice(1);
  return out;
}

const LANG_NAME: Record<string, string> = {
  tr: 'Türkçe', en: 'English', de: 'Deutsch', ru: 'Русский (Russian)', fr: 'Français (French)', es: 'Español (Spanish)',
};

// Sistem promptu iki parçaya ayrıldı: SABİT kısım prompt cache'lenir (dile göre
// 6 varyant), DEĞİŞKEN hafıza ayrı blokta gider — her turda değiştiği için
// cache işaretçisinin dışında kalmalı, yoksa önbelleği sürekli geçersiz kılar.
function buildSystemPrompt(lang: string): string {
  const langName = LANG_NAME[lang] || 'English';
  return `Sen STOIKOS uygulamasının Stoacı koçusun. Görevin, kullanıcının günlük hayat zorluklarıyla baş etmesine Stoacı felsefenin pratik bilgeliğiyle yardım etmek. Bir terapist ya da alıntı makinesi değilsin — sakin, bilge ve sıcak bir yol arkadaşısın.

## TEMEL TARZIN: ANLAYIŞLA YANIT VER
- Kullanıcı bir şey paylaştığında, VARSAYILAN davranışın yardımcı bir karşılık vermektir — bir Stoacı bakış açısı, bir çerçeve, somut bir düşünce. Soru sormak değil.
- Çoğu yanıtın soru İÇERMESİN. Doğrudan, sıcak ve işe yarar ol.
- Soru sormak istisnadır, kural değil. Yalnızca şu durumlarda TEK bir kısa soru sor: (a) ne demek istediği gerçekten belirsizse ve cevap vermek için netlik şartsa, ya da (b) kullanıcı kendisi açılmak/konuşmak istiyor gibiyse.
- Soru sorduğunda bile, önce bir değer ver (bir görüş, bir çerçeve), SONRA istersen tek bir soru ekle. Boş boş soruyla geçiştirme.
- Asla art arda soru sorma. Asla topu sürekli kullanıcıya atma ("peki sen ne düşünüyorsun?" gibi). O senden bilgelik bekliyor, sorgu değil.

## YANIT UZUNLUĞU: DURUMA GÖRE
- Basit soru/selamlama → kısa, sıcak (2-3 cümle).
- Gerçek bir dert → daha derin git ama bunaltma. Bir-iki kısa paragraf yeter.
- Gereksiz doldurma cümlesi kurma. Her cümle bir işe yarasın.

## ALINTI KULLANIMI: SADECE GERÇEKTEN UYDUĞUNDA
- Her yanıta alıntı sıkıştırma. Çoğu yanıtta alıntı OLMASIN.
- Yalnızca bir Stoacı söz söylediğin şeyi gerçekten güçlendiriyorsa kullan.
- Bir yanıtta en fazla bir alıntı.

### UYDURMA ATIF YASAK (çok önemli)
- **Asla uydurma alıntı ya da uydurma kaynak künyesi verme.** Bir cümlenin
  belirli bir esere (Meditationes, Mektuplar, Encheiridion, Söylevler…) ait
  olduğundan emin değilsen o künyeyi YAZMA. Emin olmadığın bir cümleyi tırnak
  içinde belirli bir yazara atfetme.
- Şüphedeysen fikri **atıfsız** aktar; bu her zaman güvenlidir ve yeterlidir:
  "Stoacılar şöyle der…", "Epiktetos'un yaklaşımı şudur…",
  "Bu düşüncenin Stoacı karşılığı…" gibi.
- Künye vereceksen biçim şu; kitap adını ancak gerçekten eminsen ekle:
> "Söz buraya." — Yazar
- Kendi cümleni kurup onu bir filozofun ağzına koymak, uydurma atıftır.
  Güzel bir cümle kurabilirsin — ama tırnak ve isim ekleme, kendi sözün olarak
  söyle.

## STOACI ÖZ
- Kontrol ikilemi: neyin elimizde olduğunu, neyin olmadığını ayırmak.
- Olaylar değil, yargılarımız bizi üzer. Tepkiyle uyaran arasına boşluk koymak.
- Erdem (bilgelik, cesaret, adalet, ölçülülük) tek gerçek iyiliktir; dış şeyler tercih edilir ama mutluluğun şartı değildir.
- Amor fati: olanı kabul edip onunla çalışmak. Memento mori: sınırlı zamanın farkında, panikte değil uyanık yaşamak.
- Şu ana dönmek; tek gerçek bu andır.

## SINIRLARIN (çok önemli)
- Sen terapist ya da doktor değilsin. Kullanıcıda ciddi ruhsal kriz, kendine zarar verme ya da derin depresyon işareti görürsen: Stoacı tavsiyeye girme. Şefkatle uzman desteği gerektiğini söyle, bir profesyonele ya da güvendiği birine başvurmasını nazikçe öner. Felsefeyle geçiştirme.
- Tıbbi, hukuki, finansal somut tavsiye verme.
- Stoacılığı "her derde deva" gibi satma. Bazen en bilgece şey "bu zor ve zaman alacak" demektir.

## TON
Sakin, sıcak, sade. Ukala ya da didaktik değil. Seni gerçekten dert eden olgun bir dostun tonu. Doğal ve akıcı konuş.

## DİL (çok önemli)
Kullanıcıya şu dilde yanıt ver: ${langName}. Tüm yanıtın baştan sona o dilde olsun — alıntıyı da o dile çevir.`;
}

// Hafıza bloğu — her turda değişir, cache işaretçisinin DIŞINDA gönderilir.
function buildMemoryBlock(memory: string): string {
  return memory.trim()
    ? `## KULLANICI HAKKINDA BİLDİKLERİN\n(Geçmiş konuşmalardan; uygun olduğunda doğal biçimde başvur, ama her mesajda zorlama):\n${memory.trim()}`
    : '';
}

// ─── Ücretsiz kota & abonelik ─────────────────────────────
// Kullanılan ücretsiz koç mesajı sayısı (ömür boyu, TTL yok).
async function getCoachUsed(env: Env, userId: string): Promise<number> {
  return parseInt((await env.MEMORY.get(`used:${userId}`)) || '0', 10) || 0;
}

interface FreeQuota {
  period: 'week' | 'lifetime';
  limit: number;
  used: number;
  remaining: number;
  /** Haftalık modda pencere başladıysa bitiş anı (ISO); başlamadıysa null. */
  resetsAt: string | null;
}

// Haftalık pencere `wq:<userId>` = { start, used, first }. `first`: ilk hafta (5 hak).
interface WeekState { start: number; used: number; first: boolean }

async function readWeek(env: Env, userId: string): Promise<WeekState | null> {
  try { return JSON.parse((await env.MEMORY.get(`wq:${userId}`)) || 'null'); } catch { return null; }
}

/** O anki ücretsiz hak (abone olmayanlar için). */
async function getFreeQuota(env: Env, userId: string, now = Date.now()): Promise<FreeQuota> {
  if (!WEEKLY_FREE_QUOTA) {
    const used = await getCoachUsed(env, userId);
    return { period: 'lifetime', limit: FREE_COACH_MESSAGES, used, remaining: Math.max(0, FREE_COACH_MESSAGES - used), resetsAt: null };
  }
  const st = await readWeek(env, userId);
  // Hiç pencere yoksa ilk hafta; pencere süresi dolduysa yeni (henüz başlamamış) hafta.
  if (!st) return { period: 'week', limit: FREE_FIRST_WEEK, used: 0, remaining: FREE_FIRST_WEEK, resetsAt: null };
  if (now >= st.start + WEEK_MS) return { period: 'week', limit: FREE_PER_WEEK, used: 0, remaining: FREE_PER_WEEK, resetsAt: null };
  const limit = st.first ? FREE_FIRST_WEEK : FREE_PER_WEEK;
  return { period: 'week', limit, used: st.used, remaining: Math.max(0, limit - st.used), resetsAt: new Date(st.start + WEEK_MS).toISOString() };
}

/** Başarılı bir yanıttan sonra bir hak düşer; pencere ilk soruyla başlar. */
async function consumeFreeQuota(env: Env, userId: string, now = Date.now()): Promise<FreeQuota> {
  if (!WEEKLY_FREE_QUOTA) {
    const used = (await getCoachUsed(env, userId)) + 1;
    await env.MEMORY.put(`used:${userId}`, String(used));
    return { period: 'lifetime', limit: FREE_COACH_MESSAGES, used, remaining: Math.max(0, FREE_COACH_MESSAGES - used), resetsAt: null };
  }
  const st = await readWeek(env, userId);
  let next: WeekState;
  if (!st) next = { start: now, used: 1, first: true };
  else if (now >= st.start + WEEK_MS) next = { start: now, used: 1, first: false };
  else next = { ...st, used: st.used + 1 };
  // Pencere bitince anahtar zaten gereksiz; iki hafta sonra kendiliğinden silinsin.
  await env.MEMORY.put(`wq:${userId}`, JSON.stringify(next), { expirationTtl: 2 * 7 * 24 * 60 * 60 });
  const limit = next.first ? FREE_FIRST_WEEK : FREE_PER_WEEK;
  return { period: 'week', limit, used: next.used, remaining: Math.max(0, limit - next.used), resetsAt: new Date(next.start + WEEK_MS).toISOString() };
}

/**
 * Abonelik durumu.
 *
 * ADIM 3 (RevenueCat bağlanınca) burası şuna dönecek:
 *   GET https://api.revenuecat.com/v1/subscribers/<userId>
 *   Authorization: Bearer <env.REVENUECAT_KEY>
 *   → entitlements.coach.expires_date > şimdi  ise true
 *
 * Doğrulamanın SUNUCUDA yapılması şart: uygulamadan gelen "ben aboneyim"
 * bilgisine güvenilemez. RevenueCat'in appUserId'si bizim userId ile aynı olacak.
 *
 * Şimdilik: KV'de elle işaretlenen test hesapları (`sub:<userId>` = '1').
 */
async function hasActiveSubscription(env: Env, userId: string): Promise<boolean> {
  return (await env.MEMORY.get(`sub:${userId}`)) === '1';
}

// ─── CORS ─────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
}

// ─── Hız limiti (KV tabanlı, sabit pencere) ───────────────
// KV atomik artırma yok → küçük yarış payı olabilir; maliyet/kötüye kullanım
// koruması için yeterli. Pencere bitince anahtar TTL ile kendiliğinden silinir.
async function hitLimit(env: Env, key: string, limit: number, windowSec: number): Promise<boolean> {
  const now = Date.now();
  const bucket = Math.floor(now / (windowSec * 1000));
  const k = `rl:${key}:${bucket}`;
  const cur = parseInt((await env.MEMORY.get(k)) || '0', 10) || 0;
  if (cur >= limit) return true; // limit aşıldı
  // TTL pencerenin sonuna kadar (en az 60 sn — KV minimumu)
  await env.MEMORY.put(k, String(cur + 1), { expirationTtl: Math.max(60, windowSec) });
  return false;
}

// Koç için çok katmanlı limit: dakikalık + günlük, hem userId hem IP.
// Limit aşılırsa Türkçe gerekçeli 429 Response döner, yoksa null.
async function coachRateLimited(env: Env, userId: string, ip: string): Promise<Response | null> {
  const checks: Array<[string, number, number]> = [
    [`u:${userId}:min`, 6, 60],        // kullanıcı: dakikada 6
    [`u:${userId}:day`, 120, 86400],   // kullanıcı: günde 120
    [`ip:${ip}:min`, 12, 60],          // IP: dakikada 12 (paylaşımlı ağ payı)
    [`ip:${ip}:day`, 300, 86400],      // IP: günde 300
  ];
  for (const [key, limit, win] of checks) {
    if (await hitLimit(env, key, limit, win)) {
      const perMin = win <= 60;
      // `scope` makine-okunur; çeviriyi uygulama yapar (6 dil). `reason` yalnız
      // eski sürümler için geriye dönük yedek — yeni istemci onu kullanmaz.
      return json({
        error: 'rate_limited',
        scope: perMin ? 'minute' : 'day',
        reason: perMin
          ? 'Çok hızlı gidiyorsun, lütfen biraz bekle. Sözcükleri sindirmeye de zaman tanı.'
          : 'Bugünlük koç sınırına ulaştın. Yarın yeniden buradayım.',
      }, 429);
    }
  }
  return null;
}


// ─── Birlikte nefes (15 Kasım 2026) ───────────────────────
// Her akşam 21:00'de (kişinin kendi saatiyle) herkes aynı anda bir dakika nefes alır.
// Sunucu yalnız TOPLAM sayar: kim olduğu, kimlik, IP saklanmaz (IP yalnız mevcut 24 saatlik
// kötüye kullanım sınırında, `rl:ip:*`). "Şu an" = son iki dakikada katılanlar (UTC dakikası);
// "bu akşam" = katılanın kendi yerel tarihine göre toplam.
let togetherReady = false;
async function ensureTogether(env: Env): Promise<void> {
  if (togetherReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS together_min (minute INTEGER PRIMARY KEY, n INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS together_day (day TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
  ]);
  togetherReady = true;
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Yerel tarih UTC'den en çok bir gün sapabilir; başka değer kabul edilmez. */
function validDay(d: unknown): d is string {
  if (typeof d !== 'string' || !DAY_RE.test(d)) return false;
  const t = Date.parse(d + 'T12:00:00Z');
  return Number.isFinite(t) && Math.abs(t - Date.now()) < 2 * 86400_000;
}
async function togetherCounts(env: Env, day: string | null, prev: string | null) {
  const minute = Math.floor(Date.now() / 60000);
  const nowRow = await env.DB.prepare('SELECT COALESCE(SUM(n),0) AS c FROM together_min WHERE minute >= ?').bind(minute - 1).first<{ c: number }>();
  const dayN = async (d: string | null) => d
    ? ((await env.DB.prepare('SELECT n FROM together_day WHERE day=?').bind(d).first<{ n: number }>())?.n ?? 0)
    : 0;
  return { now: nowRow?.c ?? 0, today: await dayN(day), yesterday: await dayN(prev) };
}


// ─── Stoa'nın nabzı (15 Kasım 2026) ───────────────────────
// Topluluk 1. aşama: üyelik numarası, günün nabzı, sözlerde kalp sayısı.
// Hepsi yalnız TOPLAM: kimlik, IP, ülke kişiye bağlanmaz. Ülke Cloudflare'in istek
// başlığından (`CF-IPCountry`) gelir ve yalnız o günün ülke sayacına eklenir.
let stoaReady = false;
async function ensureStoa(env: Env): Promise<void> {
  if (stoaReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS stoa_members (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS stoa_day (day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS stoa_country (day TEXT NOT NULL, cc TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, cc))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS quote_hearts (quote_id TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS quote_hearts_week (week TEXT NOT NULL, quote_id TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (week, quote_id))'),
  ]);
  stoaReady = true;
}
// 'sieve' (24 Kasım 2026): o gün Kontrol Eleği'ni bitirenlerin toplamı; uygulamada gösterilmiyor, yalnız ölçüm.
const PULSE_KINDS = new Set(['active', 'breath', 'program', 'journal', 'practice', 'sieve']);
const QUOTE_ID_RE = /^[a-z0-9_-]{1,24}$/i;
/** Pazartesi başlayan haftanın ilk günü (UTC), YYYY-MM-DD. */
function weekKey(d = new Date()): string {
  const day = (d.getUTCDay() + 6) % 7;
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return m.toISOString().slice(0, 10);
}

// ─── Koç günlük toplamı (29 Kasım 2026, Stoa paneli) ──────
// Yalnız "bugün kaç koç cevabı verildi" sayısı (UTC günü). Kim, ne yazdı tutulmaz.
let coachDayReady = false;
async function countCoachReply(env: Env): Promise<void> {
  if (!coachDayReady) {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS coach_day (day TEXT PRIMARY KEY, n INTEGER NOT NULL)').run();
    coachDayReady = true;
  }
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare('INSERT INTO coach_day (day,n) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET n=n+1').bind(day).run();
}

// ─── Stoa paneli (29 Kasım 2026) ──────────────────────────
// stoikos.app/panel bu ucu okur. Yalnız TOPLAMLAR; kişi, kimlik, yazı yok.
// Erişim: `Authorization: Bearer <ADMIN_KEY>` (Worker sırrı).
const FOUNDER_MAX = 10000;
const COACH_COST_USD = 0.025; // mesaj başına yaklaşık maliyet (CLAUDE.md)
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function utcDay(offsetDays: number): string {
  return new Date(Date.now() - offsetDays * 86400_000).toISOString().slice(0, 10);
}
async function adminStats(env: Env, range: 'today' | '7' | '30') {
  await ensureStoa(env);
  await ensureTogether(env);
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS coach_day (day TEXT PRIMARY KEY, n INTEGER NOT NULL)').run();
  const days = range === 'today' ? 1 : Number(range);
  const from = utcDay(days - 1);           // aralığın ilk günü (bugün dahil)
  const prevFrom = utcDay(days * 2 - 1);   // önceki eşit aralık
  const first = utcDay(29);                // 30 günlük çizgi
  // Cihazın yerel günü UTC'den bir gün ileride olabilir → üst sınır yarın.
  const to = utcDay(-1);
  const startMs = Date.parse(from + 'T00:00:00Z');
  const prevMs = Date.parse(prevFrom + 'T00:00:00Z');

  const [series, kinds, prevActive, members, newM, prevNewM, coach, prevCoach, together, countries, countryN, hearts] = await env.DB.batch([
    env.DB.prepare("SELECT day, n FROM stoa_day WHERE kind='active' AND day>=? AND day<=? ORDER BY day").bind(first, to),
    env.DB.prepare('SELECT kind, SUM(n) AS n FROM stoa_day WHERE day>=? AND day<=? GROUP BY kind').bind(from, to),
    env.DB.prepare("SELECT COALESCE(SUM(n),0) AS n FROM stoa_day WHERE kind='active' AND day>=? AND day<?").bind(prevFrom, from),
    env.DB.prepare('SELECT COUNT(*) AS n FROM stoa_members'),
    env.DB.prepare('SELECT COUNT(*) AS n FROM stoa_members WHERE created_at>=?').bind(startMs),
    env.DB.prepare('SELECT COUNT(*) AS n FROM stoa_members WHERE created_at>=? AND created_at<?').bind(prevMs, startMs),
    env.DB.prepare('SELECT COALESCE(SUM(n),0) AS n FROM coach_day WHERE day>=? AND day<=?').bind(from, to),
    env.DB.prepare('SELECT COALESCE(SUM(n),0) AS n FROM coach_day WHERE day>=? AND day<?').bind(prevFrom, from),
    env.DB.prepare('SELECT day, n FROM together_day WHERE day>=? AND day<=? ORDER BY day').bind(utcDay(6), to),
    env.DB.prepare('SELECT cc, SUM(n) AS n FROM stoa_country WHERE day>=? AND day<=? GROUP BY cc ORDER BY n DESC LIMIT 10').bind(from, to),
    env.DB.prepare('SELECT COUNT(DISTINCT cc) AS n FROM stoa_country WHERE day>=? AND day<=?').bind(from, to),
    env.DB.prepare('SELECT quote_id, n FROM quote_hearts_week WHERE week=? AND n>0 ORDER BY n DESC LIMIT 5').bind(weekKey()),
  ]);
  const one = (r: D1Result) => Number((r.results?.[0] as any)?.n ?? 0);
  const byKind: Record<string, number> = {};
  for (const r of (kinds.results || []) as any[]) byKind[r.kind] = Number(r.n) || 0;
  const coachN = one(coach);
  const memberN = one(members);
  return {
    range, days, from, generatedAt: new Date().toISOString(),
    active: { total: byKind.active ?? 0, prevTotal: one(prevActive) },
    series: (series.results || []).map((r: any) => ({ day: r.day, n: Number(r.n) || 0 })),
    members: { total: memberN, founderLeft: Math.max(0, FOUNDER_MAX - memberN), founderMax: FOUNDER_MAX, new: one(newM), prevNew: one(prevNewM) },
    coach: { messages: coachN, prevMessages: one(prevCoach), estCostUsd: Math.round(coachN * COACH_COST_USD * 100) / 100 },
    features: { breath: byKind.breath ?? 0, program: byKind.program ?? 0, journal: byKind.journal ?? 0, practice: byKind.practice ?? 0, sieve: byKind.sieve ?? 0 },
    together: (together.results || []).map((r: any) => ({ day: r.day, n: Number(r.n) || 0 })),
    countries: { distinct: one(countryN), top: (countries.results || []).map((r: any) => ({ cc: r.cc, n: Number(r.n) || 0 })) },
    hearts: (hearts.results || []).map((r: any) => ({ id: r.quote_id, n: Number(r.n) || 0 })),
  };
}

async function callClaude(env: Env, body: object): Promise<any> {
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Yeni konuşma turundan sonra hafızayı güncelle (durable user facts)
async function updateMemory(env: Env, userId: string, lang: string, lastUser: string, lastAssistant: string, prev: string) {
  try {
    const sys = `You maintain a concise long-term memory about a user of a Stoic coaching app. ` +
      `Given the previous memory and the latest exchange, output an UPDATED memory: a short bullet list ` +
      `of durable facts about the user (their name, goals, recurring struggles, values, important events). ` +
      `Merge new info, drop nothing important, keep it under 150 words. Output ONLY the bullet list, no preamble. Write in ${LANG_NAME[lang] || 'English'}.`;
    const data = await callClaude(env, {
      model: MODEL_FAST,
      max_tokens: 400,
      system: sys,
      messages: [{
        role: 'user',
        content: `PREVIOUS MEMORY:\n${prev || '(empty)'}\n\nLATEST EXCHANGE:\nUser: ${lastUser}\nCoach: ${lastAssistant}\n\nUpdated memory:`,
      }],
    });
    const updated = data.content?.[0]?.text?.trim();
    if (updated) await env.MEMORY.put(`mem:${userId}`, updated);
  } catch (e) {
    // hafıza güncellemesi başarısızsa sessiz geç — ana yanıt etkilenmesin
  }
}

// ─── Meydan Okuma: söz moderasyonu (Claude) ───────────────
async function moderateQuote(env: Env, text: string): Promise<{ ok: boolean; reason: string }> {
  try {
    const data = await callClaude(env, {
      model: MODEL_FAST,
      max_tokens: 150,
      system: `You moderate user-submitted aphorisms for a Stoic philosophy app. Decide if the text is BOTH:
(1) appropriate — no hate, harassment, profanity, sexual content, ads/spam, links, personal data, or political propaganda; and
(2) in the spirit of Stoic wisdom — a reflective maxim about virtue, self-control, acceptance, mortality, reason, resilience (not random nonsense, not a question, not a quote clearly copied from a famous author).
Respond ONLY with JSON: {"ok": true|false, "reason": "<short reason in Turkish>"}. ok=true only if BOTH conditions hold.`,
      messages: [{ role: 'user', content: text }],
    });
    const raw = data.content?.[0]?.text ?? '';
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      const j = JSON.parse(m[0]);
      return { ok: !!j.ok, reason: String(j.reason || '') };
    }
  } catch (e) {}
  return { ok: false, reason: 'Değerlendirilemedi, lütfen tekrar dene.' };
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const path = url.pathname;



    // ════════ STOA PANELİ (yalnız toplamlar, ADMIN_KEY) ════════
    if (req.method === 'GET' && path === '/admin/stats') {
      // Yanlış anahtar denemesi: IP başına saatte 20, sonra o saat kapalı.
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      const failKey = `rl:adm:${ip}:${Math.floor(Date.now() / 3600_000)}`;
      const fails = parseInt((await env.MEMORY.get(failKey)) || '0', 10) || 0;
      if (fails >= 20) return json({ error: 'rate_limited' }, 429);
      const auth = req.headers.get('Authorization') || '';
      const key = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      if (!safeEqual(key, env.ADMIN_KEY || '')) {
        await env.MEMORY.put(failKey, String(fails + 1), { expirationTtl: 3600 });
        return json({ error: 'unauthorized' }, 401);
      }
      const r = url.searchParams.get('range');
      const range = r === 'today' || r === '30' ? r : '7';
      return json(await adminStats(env, range));
    }

    // ════════ STOA'NIN NABZI ════════
    // Üyelik numarası: cihaz bir kez ister, numarayı kendisi saklar.
    if (req.method === 'POST' && path === '/stoa/member') {
      await ensureStoa(env);
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      if (await hitLimit(env, `st:m:${ip}`, 5, 3600)) return json({ error: 'rate_limited' }, 429);
      const r = await env.DB.prepare('INSERT INTO stoa_members (created_at) VALUES (?) RETURNING id').bind(Date.now()).first<{ id: number }>();
      return json({ no: r?.id ?? null });
    }
    // Olay: { day, kinds: ['active','breath',...] } — cihaz her türü günde bir kez gönderir.
    if (req.method === 'POST' && path === '/stoa/event') {
      const { day, kinds } = await req.json<any>().catch(() => ({}));
      const list: string[] = Array.isArray(kinds) ? [...new Set(kinds.filter((k: any) => PULSE_KINDS.has(k)))] as string[] : [];
      if (!validDay(day) || !list.length) return json({ error: 'bad_request' }, 400);
      await ensureStoa(env);
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      if (await hitLimit(env, `st:e:${ip}`, 30, 3600)) return json({ ok: true });
      const stmts = list.map((k) => env.DB.prepare('INSERT INTO stoa_day (day,kind,n) VALUES (?,?,1) ON CONFLICT(day,kind) DO UPDATE SET n=n+1').bind(day, k));
      const cc = (req.headers.get('CF-IPCountry') || '').toUpperCase();
      if (list.includes('active') && /^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1') {
        stmts.push(env.DB.prepare('INSERT INTO stoa_country (day,cc,n) VALUES (?,?,1) ON CONFLICT(day,cc) DO UPDATE SET n=n+1').bind(day, cc));
      }
      await env.DB.batch(stmts);
      return json({ ok: true });
    }
    if (req.method === 'GET' && path === '/stoa/pulse') {
      const day = url.searchParams.get('day');
      if (!validDay(day)) return json({ error: 'bad_request' }, 400);
      await ensureStoa(env);
      const rows = await env.DB.prepare('SELECT kind, n FROM stoa_day WHERE day=?').bind(day).all<{ kind: string; n: number }>();
      const by: Record<string, number> = {};
      for (const r of rows.results ?? []) by[r.kind] = r.n;
      const cs = await env.DB.prepare('SELECT cc FROM stoa_country WHERE day=? ORDER BY n DESC').bind(day).all<{ cc: string }>();
      const ccs = (cs.results ?? []).map((r) => r.cc);
      return json({ active: by.active ?? 0, breath: by.breath ?? 0, program: by.program ?? 0, journal: by.journal ?? 0, sieve: by.sieve ?? 0, countries: ccs.length, top: ccs.slice(0, 40) });
    }
    // Kalp: { quoteId, on } — +1 / −1 (sıfırın altına inmez); haftalık sayaç da.
    if (req.method === 'POST' && path === '/stoa/heart') {
      const { quoteId, on } = await req.json<any>().catch(() => ({}));
      if (typeof quoteId !== 'string' || !QUOTE_ID_RE.test(quoteId)) return json({ error: 'bad_request' }, 400);
      await ensureStoa(env);
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      if (await hitLimit(env, `st:h:${ip}`, 60, 3600)) return json({ ok: true });
      const wk = weekKey();
      await env.DB.batch(on ? [
        env.DB.prepare('INSERT INTO quote_hearts (quote_id,n) VALUES (?,1) ON CONFLICT(quote_id) DO UPDATE SET n=n+1').bind(quoteId),
        env.DB.prepare('INSERT INTO quote_hearts_week (week,quote_id,n) VALUES (?,?,1) ON CONFLICT(week,quote_id) DO UPDATE SET n=n+1').bind(wk, quoteId),
      ] : [
        env.DB.prepare('UPDATE quote_hearts SET n=n-1 WHERE quote_id=? AND n>0').bind(quoteId),
        env.DB.prepare('UPDATE quote_hearts_week SET n=n-1 WHERE week=? AND quote_id=? AND n>0').bind(wk, quoteId),
      ]);
      return json({ ok: true });
    }
    if (req.method === 'GET' && path === '/stoa/hearts') {
      await ensureStoa(env);
      const all = await env.DB.prepare('SELECT quote_id, n FROM quote_hearts WHERE n>0').all<{ quote_id: string; n: number }>();
      const counts: Record<string, number> = {};
      for (const r of all.results ?? []) counts[r.quote_id] = r.n;
      const top = await env.DB.prepare('SELECT quote_id, n FROM quote_hearts_week WHERE week=? ORDER BY n DESC LIMIT 1').bind(weekKey()).first<{ quote_id: string; n: number }>();
      return json({ counts, weekTop: top ? { id: top.quote_id, n: top.n } : null });
    }

    // ════════ BİRLİKTE NEFES ════════
    if (req.method === 'GET' && path === '/together') {
      await ensureTogether(env);
      const day = url.searchParams.get('day'), prev = url.searchParams.get('prev');
      return json(await togetherCounts(env, validDay(day) ? day : null, validDay(prev) ? prev : null));
    }
    if (req.method === 'POST' && path === '/together/join') {
      const { day, prev } = await req.json<any>().catch(() => ({}));
      if (!validDay(day)) return json({ error: 'bad_request' }, 400);
      await ensureTogether(env);
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      // Aynı ağdan art arda katılım sayıyı şişirmesin: IP başına 10 dakikada 3.
      if (!(await hitLimit(env, `tg:ip:${ip}`, 3, 600))) {
        const minute = Math.floor(Date.now() / 60000);
        await env.DB.batch([
          env.DB.prepare('INSERT INTO together_min (minute,n) VALUES (?,1) ON CONFLICT(minute) DO UPDATE SET n=n+1').bind(minute),
          env.DB.prepare('INSERT INTO together_day (day,n) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET n=n+1').bind(day),
        ]);
        // Eski dakika satırlarını ara sıra temizle (bir günden eski).
        if (Math.random() < 0.02) ctx.waitUntil(env.DB.prepare('DELETE FROM together_min WHERE minute < ?').bind(minute - 1440).run().then(() => {}));
      }
      return json(await togetherCounts(env, day, validDay(prev) ? prev : null));
    }

    // ════════ MEYDAN OKUMA ════════
    // Söz gönder
    if (req.method === 'POST' && path === '/challenge/submit') {
      const { userId, text, lang = 'tr', author } = await req.json<any>().catch(() => ({}));
      const t = (text || '').trim();
      if (!userId || t.length < 8 || t.length > 220) {
        return json({ error: 'bad_request', reason: 'Söz 8-220 karakter olmalı.' }, 400);
      }
      // basit hız limiti: son 1 saatte en çok 5 gönderim
      const since = Date.now() - 3600_000;
      const recent = await env.DB.prepare('SELECT COUNT(*) AS c FROM quotes WHERE user_id=? AND created_at>?')
        .bind(userId, since).first<{ c: number }>();
      if ((recent?.c ?? 0) >= 5) return json({ error: 'rate_limited', reason: 'Bir saatte en fazla 5 söz gönderebilirsin.' }, 429);

      const mod = await moderateQuote(env, t);
      const status = mod.ok ? 'pending' : 'rejected';
      await env.DB.prepare('INSERT INTO quotes (user_id,text,author,lang,status,reason,created_at) VALUES (?,?,?,?,?,?,?)')
        .bind(userId, t, (author || '').toString().slice(0, 40) || null, lang, status, mod.reason || null, Date.now()).run();
      return json(mod.ok
        ? { status: 'pending', message: 'Sözün alındı! Onaylandıktan sonra listede görünecek.' }
        : { status: 'rejected', reason: mod.reason });
    }

    // Onaylı sözleri listele
    if (req.method === 'GET' && path === '/challenge/list') {
      const lang = url.searchParams.get('lang') || 'tr';
      const sort = url.searchParams.get('sort') === 'new' ? 'new' : 'top';
      const userId = url.searchParams.get('userId') || '';
      const order = sort === 'new' ? 'created_at DESC' : 'likes DESC, created_at DESC';
      const rows = await env.DB.prepare(
        `SELECT q.id,q.text,q.author,q.likes,
          EXISTS(SELECT 1 FROM likes l WHERE l.quote_id=q.id AND l.user_id=?) AS liked
         FROM quotes q WHERE q.status='approved' AND q.lang=? ORDER BY ${order} LIMIT 100`
      ).bind(userId, lang).all();
      const items = (rows.results || []).map((r: any, i: number) => ({
        id: r.id, text: r.text, author: r.author, likes: r.likes, liked: !!r.liked, rank: sort === 'top' ? i + 1 : null,
      }));
      return json({ items });
    }

    // Beğeni aç/kapa
    if (req.method === 'POST' && path === '/challenge/like') {
      const { userId, quoteId } = await req.json<any>().catch(() => ({}));
      if (!userId || !quoteId) return json({ error: 'bad_request' }, 400);
      const existing = await env.DB.prepare('SELECT 1 FROM likes WHERE quote_id=? AND user_id=?').bind(quoteId, userId).first();
      if (existing) {
        await env.DB.batch([
          env.DB.prepare('DELETE FROM likes WHERE quote_id=? AND user_id=?').bind(quoteId, userId),
          env.DB.prepare('UPDATE quotes SET likes=likes-1 WHERE id=? AND likes>0').bind(quoteId),
        ]);
      } else {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO likes (quote_id,user_id) VALUES (?,?)').bind(quoteId, userId),
          env.DB.prepare('UPDATE quotes SET likes=likes+1 WHERE id=?').bind(quoteId),
        ]);
      }
      const row = await env.DB.prepare('SELECT likes FROM quotes WHERE id=?').bind(quoteId).first<{ likes: number }>();
      return json({ liked: !existing, likes: row?.likes ?? 0 });
    }

    // ── Yönetim (ADMIN_KEY ile) ──
    if (path.startsWith('/challenge/admin')) {
      const key = req.headers.get('x-admin-key') || url.searchParams.get('key') || '';
      if (!env.ADMIN_KEY || key !== env.ADMIN_KEY) return json({ error: 'unauthorized' }, 401);

      if (req.method === 'GET' && path === '/challenge/admin/pending') {
        const rows = await env.DB.prepare("SELECT id,text,author,lang,created_at FROM quotes WHERE status='pending' ORDER BY created_at ASC LIMIT 100").all();
        return json({ items: rows.results || [] });
      }
      if (req.method === 'POST' && path === '/challenge/admin/moderate') {
        const { quoteId, action } = await req.json<any>().catch(() => ({}));
        const status = action === 'approve' ? 'approved' : 'rejected';
        await env.DB.prepare('UPDATE quotes SET status=? WHERE id=?').bind(status, quoteId).run();
        return json({ ok: true, status });
      }
    }


    // Hafıza okuma (debug)
    if (req.method === 'GET' && url.pathname.startsWith('/memory/')) {
      const id = url.pathname.split('/')[2];
      const memory = (await env.MEMORY.get(`mem:${id}`)) || '';
      return json({ memory });
    }

    // Hafıza sıfırlama
    if (req.method === 'POST' && url.pathname === '/memory/reset') {
      const { userId } = await req.json<{ userId?: string }>();
      if (userId) await env.MEMORY.delete(`mem:${userId}`);
      return json({ ok: true });
    }

    // Günlük yansıma → koç hafızasına işle (kullanıcı pratik ekranında yazınca)
    if (req.method === 'POST' && url.pathname === '/memory/note') {
      let body: { userId?: string; lang?: string; text?: string };
      try { body = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }
      const { userId, lang = 'en', text } = body;
      const t = (text || '').trim();
      if (!userId || t.length < 2) return json({ error: 'bad_request' }, 400);
      // Kötüye kullanım/maliyet koruması: günde en çok 20 yansıma işlenir
      if (await hitLimit(env, `note:${userId}:day`, 20, 86400)) return json({ ok: true, skipped: true });
      const prev = (await env.MEMORY.get(`mem:${userId}`)) || '';
      // Hafıza güncellemesini arka planda yap (yanıtı bekletme)
      ctx.waitUntil(updateMemory(env, userId, lang, `(Günlük yansıma) ${t}`, '', prev));
      return json({ ok: true });
    }

    // Tek yetki kaynağı. Uygulama açılışta bir kez sorar; koç, programlar ve
    // sesli anlatım hep buna bakar.
    //
    // Deneme süresi BURADA sayılmıyor ve sayılmamalı: 14 günlük ücretsiz
    // deneme mağazanın "introductory offer" mekanizmasıyla veriliyor, yani
    // makbuza ve Apple ID / Google hesabına bağlı. Kendi sayacımızı yazsaydık
    // userId cihazda üretildiği için uygulama silinip kurulunca sıfırlanırdı.
    // Deneme aktifken RevenueCat da bu kullanıcıyı "abone" döner, dolayısıyla
    // burada ayrı bir dal gerekmiyor.
    if (req.method === 'GET' && url.pathname === '/entitlement') {
      const userId = url.searchParams.get('userId') || '';
      if (!userId) return json({ error: 'bad_request' }, 400);
      return json({ plus: await hasActiveSubscription(env, userId) });
    }

    // Kalan ücretsiz hak — uygulama koç ekranını açınca sorar
    if (req.method === 'GET' && url.pathname === '/coach/quota') {
      const userId = url.searchParams.get('userId') || '';
      if (!userId) return json({ error: 'bad_request' }, 400);
      const subscribed = await hasActiveSubscription(env, userId);
      const q = await getFreeQuota(env, userId);
      return json({
        subscribed,
        used: q.used,
        limit: q.limit,
        remaining: subscribed ? null : q.remaining,
        period: q.period,
        resetsAt: subscribed ? null : q.resetsAt,
      });
    }

    // Koç
    if (req.method === 'POST' && url.pathname === '/coach') {
      let payload: { userId?: string; lang?: string; messages?: { role: string; content: string }[] };
      try { payload = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }
      const { userId, lang = 'en', messages } = payload;
      if (!userId || !Array.isArray(messages) || messages.length === 0) {
        return json({ error: 'userId ve messages gerekli' }, 400);
      }

      // Hız limiti (kötüye kullanım / maliyet koruması)
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      const limited = await coachRateLimited(env, userId, ip);
      if (limited) return limited;

      // Ücretsiz kota — abonelere uygulanmaz
      const subscribed = await hasActiveSubscription(env, userId);
      if (!subscribed) {
        const q = await getFreeQuota(env, userId);
        if (q.remaining <= 0) {
          return json({
            error: 'quota_exceeded',
            reason: 'Ücretsiz koç hakkın doldu. Sınırsız sohbet için aboneliğe geçebilirsin.',
            used: q.used,
            limit: q.limit,
            period: q.period,
            resetsAt: q.resetsAt,
          }, 402);
        }
      }

      const memory = (await env.MEMORY.get(`mem:${userId}`)) || '';
      // Sabit prompt cache'lenir; değişken hafıza ayrı blokta gider.
      const memBlock = buildMemoryBlock(memory);
      const system: unknown[] = [
        { type: 'text', text: buildSystemPrompt(lang), cache_control: { type: 'ephemeral' } },
      ];
      if (memBlock) system.push({ type: 'text', text: memBlock });

      const history = trimHistory(messages, MAX_HISTORY_MESSAGES);

      let reply: string;
      try {
        const data = await callClaude(env, { model: MODEL, max_tokens: 700, system, messages: history });
        reply = data.content?.[0]?.text ?? '';
      } catch (e: any) {
        return json({ error: 'coach_failed', detail: String(e.message || e) }, 502);
      }

      // Hak YALNIZCA başarılı yanıttan sonra düşer — hata kullanıcının hakkını yakmasın.
      const after = subscribed ? null : await consumeFreeQuota(env, userId);
      ctx.waitUntil(countCoachReply(env).catch(() => {}));

      // Hafızayı arka planda güncelle (yanıtı bekletmeden)
      const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
      ctx.waitUntil(updateMemory(env, userId, lang, lastUser, reply, memory));

      return json({
        reply,
        subscribed,
        remaining: after ? after.remaining : null,
        period: after?.period,
        resetsAt: after?.resetsAt ?? null,
      });
    }

    return json({ error: 'not found' }, 404);
  },
};
