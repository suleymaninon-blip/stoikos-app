// "Kaldığın yer" hesabı — ana ekrandaki kart ve açılıştaki "Bugün seni bekleyen" satırı aynı yerden okur
// (30 Kasım 2026; ikisi ayrı hesaplarsa biri "3. gün", öteki "4. gün" diyebilirdi).
import { getPrograms, getProgress, getDoneAt, dayState, type Program } from './programs';
import type { Lang } from './i18n';

/** next: ilk tamamlanmamış gün (aradaki bir günün işareti geri alınmış olabilir; sayı yetmez).
 *  waiting: sıradaki gün yarın açılır (önceki gün bugün bitti). */
export type Resume = { program: Program; done: number[]; next: number; started: boolean; waiting: boolean };

/** Yarım kalan ilk program; yoksa başlanmamış ilk program; hepsi bittiyse null. Yalnız cihazdaki kayıtları okur. */
export async function getResume(lang: Lang): Promise<Resume | null> {
  const programs = getPrograms(lang);
  const all = await Promise.all(
    programs.map(async (p) => {
      const done = await getProgress(p.id);
      const next = p.days.findIndex((_, i) => !done.includes(i));
      const waiting = next > 0 && dayState(done, await getDoneAt(p.id), next) === 'tomorrow';
      return { program: p, done, next, waiting };
    })
  );
  const inProgress = all.find((x) => x.done.length > 0 && x.next >= 0);
  const fresh = all.find((x) => x.done.length === 0);
  const r = inProgress ?? fresh;
  return r ? { ...r, next: Math.max(0, r.next), started: r.done.length > 0 } : null;
}
