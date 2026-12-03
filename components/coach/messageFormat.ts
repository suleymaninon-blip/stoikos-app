// Koç cevabını ekrana hazırlayan saf işlevler (bileşen yok, test edilebilir).

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// Bağlantı/hız hatası balonları sohbette görünür ama koça gönderilmez ve kaydedilmez (23 Kasım 2026 denetimi:
// sonraki mesajda koça "senin söylediğin" gibi gidiyordu).
export const ERR_PREFIX = 'err-';
export const isErr = (m: { id: string }) => m.id.startsWith(ERR_PREFIX);

export function parseResponse(text: string): { body: string; quote: string | null } {
  // 1) Eski biçim: [ALINTI: "..." — Yazar, Kaynak] (karşılama mesajı & eski geçmiş)
  // 2) Yeni biçim: '>' ile işaretli alıntı satır(lar)ı
  const quoteMatch = text.match(/\[ALINTI:\s*"([^"]+)"\s*—\s*([^\]]+)\]/);
  if (quoteMatch) {
    const body = text.replace(quoteMatch[0], '').trim();
    return { body, quote: `"${quoteMatch[1]}" — ${quoteMatch[2]}` };
  }
  const lines = text.split('\n');
  const isQuote = (l: string) => /^\s*>/.test(l);
  if (lines.some(isQuote)) {
    const quote = lines.filter(isQuote).map((l) => l.replace(/^\s*>\s?/, '')).join(' ').trim();
    const body = lines.filter((l) => !isQuote(l)).join('\n').trim();
    return { body, quote: quote || null };
  }
  return { body: text, quote: null };
}

/**
 * Koç bazen markdown yazıyor (11 Kasım 2026, kullanıcı ekran görüntüsü): "--" ayraç satırları,
 * `*vurgu*`, `**kalın**`, `# başlık`, `- madde`. Ham işaret görünmesin: ayraçlar boş satıra döner,
 * başlık işareti düşer, madde "•" olur; vurgu/kalın `inlineWords` ile biçime çevrilir.
 */
export function cleanMarkdown(text: string): string {
  return text
    .split('\n')
    .map((l) => {
      if (/^\s*([-—–_*=]\s*){2,}$/.test(l)) return '';
      return l.replace(/^\s*#{1,6}\s+/, '').replace(/^(\s*)[-*•]\s+/, '$1• ');
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export type Word = { w: string; em: boolean; strong: boolean };
export function inlineWords(para: string): Word[] {
  const out: Word[] = [];
  // Lookbehind yok: eski iOS Safari onu ayrıştıramıyor (beyaz ekran dersi).
  const re = /\*\*(.+?)\*\*|\*(?!\s)(.+?)\*/g;
  const push = (s: string, em: boolean, strong: boolean) =>
    s.split(' ').filter(Boolean).forEach((w) => out.push({ w, em, strong }));
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(para))) {
    push(para.slice(last, m.index), false, false);
    if (m[1] != null) push(m[1], false, true);
    else push(m[2], true, false);
    last = m.index + m[0].length;
  }
  push(para.slice(last), false, false);
  return out;
}
