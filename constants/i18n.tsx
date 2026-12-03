import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Localization from 'expo-localization';

export type Lang = 'tr' | 'en' | 'de' | 'ru' | 'fr' | 'es';

export const LANG_STORAGE = 'stoikos_lang';

export const LANGUAGES: { code: Lang; label: string; flag: string; locale: string }[] = [
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷', locale: 'tr-TR' },
  { code: 'en', label: 'English', flag: '🇬🇧', locale: 'en-US' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺', locale: 'ru-RU' },
  { code: 'fr', label: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'es', label: 'Español', flag: '🇪🇸', locale: 'es-ES' },
];

export function localeOf(lang: Lang): string {
  return LANGUAGES.find((l) => l.code === lang)?.locale || 'en-US';
}

/** Dile göre büyük harf. `textTransform: 'uppercase'` Türkçe i'yi "I" yapıyor ("PRATIK");
 *  iOS yerel kuralı uygulamıyor, web de yalnız <html lang> doğruysa uyguluyor. */
export function upper(s: string, lang: Lang): string {
  return (lang === 'tr' ? s.replace(/i/g, 'İ') : s).toUpperCase();
}

// Pazar=0 ... Cumartesi=6
export const DAY_LABELS: Record<Lang, string[]> = {
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  es: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
};

// ─── UI metinleri ─────────────────────────────────────────
type Dict = Record<string, string>;

const UI: Record<Lang, Dict> = {
  // ════════════ TÜRKÇE ════════════
  tr: {
    'notify.morning': "Sabah", 'notify.evening': "Akşam", 'notify.earlier': "daha erken", 'notify.later': "daha geç",
    'help.title': "Nasıl kullanılır?", 'help.subtitle': "Bir karta dokun, nasıl çalıştığını gör.", 'help.saved': "✓ Kaydedildi", 'help.breath.title': "Nefes çiçeği", 'help.breath.line': "Bir dokunuş başlatır, bir dokunuş bitirir.", 'help.breath.s1': "Çiçeğe dokun: seans başlar.", 'help.breath.s2': "Çiçek açılırken nefes al, kapanırken ver.", 'help.breath.s3': "Süreyi altından seç: 1, 3, 5 dk ya da ∞. Bitirmek için yine dokun.", 'help.practice.title': "Günlük pratik", 'help.practice.line': "Kutucuk işaretler, satır anlatır.", 'help.practice.s1': "Kutucuğa dokun: egzersiz tamamlandı.", 'help.practice.s2': "Satıra dokun: egzersizi oku.", 'help.practice.s3': "Yanlış mı dokundun? Alttaki şeritten \"Geri al\".", 'help.programs.title': "Programlar", 'help.programs.line': "Her gün bir adım; ertesi gün sonra açılır.", 'help.programs.s1': "Bir program seç, 1. günü aç.", 'help.programs.s2': "Okumayı oku, pratiği yap, akşam sorusunu düşün.", 'help.programs.s3': "\"Bu günü tamamla\" deyince sonraki gün açılır.", 'help.coach.title': "Koç", 'help.coach.line': "İçinden geçeni yaz; Stoacı bir bakışla cevaplar.", 'help.coach.s1': "Yaz ya da öneri çiplerinden birine dokun.", 'help.coach.s2': "Başlıktaki rozet kalan sorularını gösterir.", 'help.coach.s3': "Koç bir yapay zekâdır, terapi değildir.", 'help.wisdom.title': "Bilgelik", 'help.wisdom.line': "Tekerleği kaydır ya da bir isme dokun.", 'help.wisdom.s1': "Filozof ya da Ruh Hali seç.", 'help.wisdom.s2': "Tekerleği kaydır ya da bir isme dokun: liste süzülür.", 'help.wisdom.s3': "♡ ile sakla, ↗ ile güzel bir kart olarak paylaş.", 'help.journal.title': "Günlük", 'help.journal.line': "Akşam sorusuna birkaç cümle; kendiliğinden kaydedilir.", 'help.journal.s1': "Pratik ekranındaki akşam sorusuna yaz.", 'help.journal.s2': "Yazdığın kendiliğinden kaydedilir; \"Geçmiş →\" eskileri açar.", 'help.journal.s3': "Ayarlar → Verilerin → \"Günlüğümü dışa aktar\".", 'tip.label': "İpucu", 'tip.gotIt': "Anladım", 'tip.once': "Bu ipucu yalnızca bir kez gösterilir.", 'tip.home': "Çiçeğe bir kez dokun: nefes başlar. Bitirmek için yine dokun.", 'tip.practice': "Kutucuğa dokun: tamamlandı. Satıra dokun: egzersizi oku.", 'tip.wisdom': "Tekerleği parmağınla kaydır ya da bir isme dokun.", 'tip.programs': "Bir günü bitirince ertesi gün açılır. Ana ekrandaki \"Kaldığın yer\" seni doğru güne götürür.",
    'coach.thinkingA11y': "Koç düşünüyor", 
    'journal.view': "Gör →", 'journal.rowHint': "Günlük ve program yansımaların, tarih tarih.",
    'font.title': "Yazı tipi", 'size.title': "Yazı boyutu", 'size.normal': "Normal", 'size.large': "Büyük", 'font.klasik': "Klasik", 'font.kitap': "Kitap", 'font.yumusak': "Yumuşak", 'font.klasikD': "Antik, anıt yazısı", 'font.kitapD': "Uzun okuma için", 'font.yumusakD': "Yuvarlak, samimi",
    'theme.title': "Görünüm", 'theme.auto': "Otomatik", 'theme.autoD': "Gündüz Ege, akşam Gece mavisi", 'theme.ege': "Ege", 'theme.egeD': "Krem zemin, deniz mavisi", 'theme.zeytin': "Zeytin", 'theme.zeytinD': "Krem zemin, adaçayı yeşili", 'theme.gece': "Gece mavisi", 'theme.geceD': "Lacivert, göz yormayan koyu tema", 'theme.classic': "Klasik", 'theme.classicD': "Siyah ve altın, ilk tasarım", 'theme.pickTitle': "Rengini seç", 'theme.pickDesc': "Sonra Ayarlar'dan değiştirebilirsin.",
    'wp.title': "Hayat haftaları", 'wp.subtitle': "Memento mori. Her nokta bir hafta.", 'wp.rowHint': "Kilit ekranın için kişisel bir memento mori duvar kağıdı.", 'wp.birth': "Doğum", 'wp.life': "Ömür", 'wp.years': "{n} yıl", 'wp.look': "Görünüm", 'wp.theme.gold': "Altın", 'wp.theme.marble': "Mermer", 'wp.theme.night': "Gece", 'wp.theme.parch': "Parşömen", 'wp.numbers': "Sayıları göster", 'wp.numbersHint': "Kapalıyken yaşın ve bilinçli hafta sayın görünmez; paylaşmak için iyi.", 'wp.sunday': "Her pazar hatırlat", 'wp.sundayHint': "Pazar 20:30'da: haftanın kısa özeti ve yenileme hatırlatması.", 'wp.save': "Kaydet", 'wp.share': "Paylaş", 'wp.privacy': "Doğum tarihin yalnızca bu telefonda kalır; hiçbir yere gönderilmez.", 'wp.caption': "Her nokta bir hafta. Parlayan, bu hafta.", 'wp.saveHint': "Açılan ekranda “Resmi Kaydet”e dokun. Sonra Fotoğraflar’da resmi açıp Paylaş → “Duvar Kağıdı Olarak Kullan”.", 'wp.downloaded': "Resim indirildi. Telefonunda Ayarlar → Duvar Kağıdı’ndan seçebilirsin.", 'wp.failed': "Resim hazırlanamadı. Bir daha dener misin?", 'wp.shareText': "Her nokta bir hafta. ✦ Stoikos · https://stoikos.app", 'wp.denied': "Bildirim izni verilmedi. Telefonunun ayarlarından Stoikos’a bildirim izni verebilirsin.", 'wp.months': "Ocak,Şubat,Mart,Nisan,Mayıs,Haziran,Temmuz,Ağustos,Eylül,Ekim,Kasım,Aralık", 'wp.prevMonth': "Önceki ay", 'wp.nextMonth': "Sonraki ay", 'wp.prevYear': "Önceki yıl", 'wp.nextYear': "Sonraki yıl", 'wp.intent': "Amaç korkutmak değil; bugünün değerini görmek.", 'wp.stat': "{lived} / {total} hafta", 'wp.statActive': " · {n} bilinçli", 'wp.captionRing': "Halkalı noktalar: bilinçle yaşadığın haftalar.",
    'tabs.home': 'Ana', 'tabs.practice': 'Pratik', 'tabs.coach': 'Koç', 'tabs.wisdom': 'Bilgelik', 'tabs.progress': 'İlerleme',
    'unit.min': 'dk',

    'setup.tagline': 'Stoacı Yaşam Rehberi',
    
    
    
    

    
    
    
    'home.quoteLabel': 'GÜNÜN ALINTISI',
    'home.streak': 'GÜNLÜK SERİ',
    'home.greetMorn': 'Günaydın, sakin bir başlangıç.', 'home.greetEve': 'İyi akşamlar, biraz yavaşla.',
    'home.resume': 'KALDIĞIN YER', 'home.startJourney': 'BİR YOLCULUĞA BAŞLA', 'home.openStep': 'Bugünkü adımı aç →', 'home.startProgram': 'Başla →', 'home.moodLink': '{theme} temasındaki {n} söz →', 'home.practiceShort': '{done}/{total} egzersiz', 'home.coachShort': 'Aklındakini yaz',
    'home.continuity': 'SÜREKLİLİK',
    'home.breathDone': 'Tebrikler', 'home.breathTitle': 'Bir an dur', 
    'together.title': 'Birlikte nefes', 'together.soon': '{n} dk sonra', 'together.live': 'Şimdi', 'together.cardBody': 'Bu akşam 21:00\'de herkesle birlikte bir dakika.', 'together.cardLive': 'Şu an birlikte nefes alınıyor. Sen de katıl.', 'together.yesterday': 'Dün {n} kişi katıldı.', 'together.remind': 'Hatırlat', 'together.reminded': 'Hatırlatılacak', 'together.join': 'Katıl', 'together.later': 'Bu akşam değil', 'together.tapStart': 'Başlamak için dokun', 'together.nowCount': 'kişi şu an seninle nefes alıyor', 'together.todayCount': 'kişi bu akşam birlikte nefes aldı', 'together.alone': 'Her akşam 21:00\'de, birlikte.', 'together.doneWith': 'Bu akşam {n} kişiyle birlikte bir dakika nefes aldın.', 'together.doneSolo': 'Bir dakika nefes aldın.', 'together.evening': '{n}. akşamın', 'together.again': 'Yarın 21:00\'de yine.', 'together.setTitle': 'Birlikte nefes', 'together.setHint': 'Her akşam 20:58\'de: iki dakika sonra herkesle bir dakika nefes.', 'together.lights': 'Her ışık şu an seninle nefes alan bir kişi.', 'together.offline': 'Sayıya ulaşılamadı. Yine de nefes alabilirsin.',
    'stoa.welcome': 'Stoa\'ya hoş geldin.', 'stoa.memberNo': 'Üye no.', 'stoa.founder': 'Kurucu üye', 'stoa.joined': '2.300 yıl önce Atina\'da bir sundurmada başlayan sohbete katıldın.', 'stoa.start': 'Başla', 'stoa.pulseMany': 'Bugün Stoa\'da {n} kişi pratik yaptı · {c} ülkeden', 'stoa.pulseFew': 'Bugün Stoa\'da {c} ülkeden insanlar pratik yaptı', 'stoa.today': 'Bugün Stoa\'da', 'stoa.breath': 'nefes aldı', 'stoa.program': 'program günü bitirdi', 'stoa.journal': 'yansıma yazdı', 'stoa.early': 'Stoa yeni kuruluyor. Sen ilk gelenlerdensin.', 'stoa.countriesN': '{n} ülkeden', 'stoa.more': 've {n} ülke daha', 'stoa.privacy': 'Kimin ne yaptığı tutulmaz; yalnız toplam sayılar.', 'stoa.weekTop': 'Bu haftanın en sevilen sözü', 'stoa.savedBy': '{n} kişi bu sözü kaydetti', 'stoa.savedYou': 'Sen ve {n} kişi kaydetti', 'stoa.memberRow': 'Stoa üyeliğin', 'stoa.pulseA11y': 'Bugün Stoa\'da, ayrıntı',
    

    'onb.intro': 'Antik bilgelik, bugünün sükûneti.', 'onb.langPrompt': 'Diline geç',
    'practice.calmCount': 'Bugün {n} pratik yaptın.', 'practice.foldDone': '{n}/{total} yapıldı', 'practice.writing': 'Yazılıyor…', 'practice.savedDevice': 'Cihazına kaydedildi', 'practice.sendCoach': 'Koça ilet', 'practice.sentCoach': 'Koça iletildi', 'practice.sendRetry': 'İletilemedi · Tekrar dene', 'practice.consentAsk': 'Koçun bu yansımaları okuyup seni daha iyi tanısın mı?', 'practice.consentYes': 'Evet, okusun', 'practice.consentNo': 'Hayır, cihazımda kalsın', 'practice.consentOnce': 'Bir kez soruyoruz; Ayarlar → Verilerin\'den değiştirebilirsin.', 'settings.journalCoach': 'Günlüğümü koç okuyabilsin',
    'onb.next': 'İleri', 'onb.begin': 'Başla', 'onb.skip': 'Geç',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Girişi atla", 'intro.todayDay': "{title} · {n}. gün · 1 dk", 'intro.todayTomorrow': "Bugünü yaşadın. {n}. gün yarın açılır.",
    'fb.hold': "Basılı tut ve nefes al", 'fb.inhale': "Nefes al…", 'fb.release': "Şimdi bırak ve yavaşça ver",
    'fb.exhale': "Yavaşça ver…", 'fb.idle': "Parmağını daireye koy", 'fb.short': "Biraz daha uzun tut",
    'fb.together': "Birlikte yapalım", 'fb.question': "Bugün elinde olan tek şey ne?", 'fb.questionSub': "Cevabı yazman gerekmiyor. Aklında tut.",
    'fb.continue': "Devam", 'fb.skip': "Şimdilik geç", 'fb.a11y': "Nefes dairesi",
    'fb.a11yHint': "Dokununca birlikte bir nefes alırız",
    'onb.p1t': 'Günlük Pratik', 'onb.p1d': 'Sabah niyet, akşam yansıma. Kısa egzersizler yap, günlüğüne not düş, ilerlemeni izle.',
    'onb.p2t': 'Stoacı Koç', 'onb.p2d': "İçinden geçeni yaz; Stoacı bakışla düşünen bir yapay zekâ koç seni yargılamadan dinler. Birkaç soruyu ücretsiz dene, sınırsızı Plus'ta.",
    'onb.p3t': 'Bilgelik & Nefes', 'onb.p3d': '164 alıntı (filozofa ya da ruh haline göre), 12 kavram ve dokununca açılan nefes çiçeğiyle bir an dur.',
    'onb.p4t': 'Nazik hatırlatıcılar', 'onb.remind': 'Hatırlatıcıları aç', 'onb.remindOn': '✓ Açık',
    'home.breathHold': "Tut", 'breath.rhythm': "Nefes ritmi", 'breath.calm': "Sakin", 'breath.sleep': "Uykuya", 'breath.box': "Kutu", 'breath.calmD': "4,5 al · 4,5 ver", 'breath.sleepD': "4 al · 7 tut · 8 ver", 'breath.boxD': "4 al · 4 tut · 4 ver · 4 tut", 'home.breathTap': 'Başlamak için dokun', 'home.breathStop': 'Bitirmek için dokun', 'home.breathCount': '{n} nefes', 'home.breathMin': '{n} dk', 'home.breathNoLimit': 'Süresiz', 'home.breathIn': 'Nefes al', 'home.breathOut': 'Nefes ver',

    'practice.allDone': '✦ Tüm pratikler tamamlandı — iyi iş!',
    'practice.calmTitle': 'Güne niyetle başla.',
    'practice.calmTitleEve': 'Günü sakince kapat.',
    'practice.readMore': 'Devamını oku →', 'practice.closeSub': 'Hepsini bugün yapman gerekmiyor.',
    'practice.morningTag': 'SABAH', 'practice.morningTitle': 'Güne Başlarken',
    'practice.eveningTag': 'AKŞAM', 'practice.eveningTitle': 'Günü Kapatırken',
    'practice.yesterdayTag': 'DÜN YAZMIŞTIN', 'practice.yesterdayAsk': 'Bugün nasıl?', 'health.title': '{app} uygulamasına yaz', 'health.hint': 'Bir dakikadan uzun nefes seanslarını {app} uygulamandaki farkındalık dakikalarına ekler. Yalnız yazılır, hiçbir sağlık verin okunmaz.', 'health.askBody': 'Bu nefes dakikaları {app} uygulamandaki farkındalık dakikalarına da yazılsın mı? Yalnız yazarız, hiçbir sağlık verini okumayız.', 'health.allow': 'Evet, yaz', 'health.notNow': 'Şimdi değil', 'health.denied': '{app} izni verilmedi. İstersen telefonunun ayarlarından açabilirsin.', 'practice.journalTag': 'GÜNLÜK YANSIMA', 'practice.journalHistory': 'Geçmiş →', 'practice.journalConsentNote': 'Açıkken not, sen "Koça ilet" dediğinde yapay zekâ koçu hizmetine (yurt dışı) iletilir. Kapalıyken yalnız cihazında kalır.', 'journal.monthStats': 'Yazılan gün: {d} · Kelime: {w}', 'journal.topWords': 'En çok geçen kelimeler', 'journal.title': 'Yansımaların', 'journal.subtitle': 'Geçmiş günlerde kendine bıraktığın notlar.', 'journal.empty': 'Henüz yansıma yok. Pratik ekranından bir not bırak.',
    'practice.journalPlaceholder': 'Bugünkü düşüncelerini buraya yaz...',
    'practice.conceptTag': 'GÜNÜN KAVRAMI',
    'practice.segToday': "Bugün", 'practice.segPrograms': "Programlar", 'practice.programsIntro': "Yedi günlük yolculuklar: her gün bir okuma, bir pratik ve bir akşam sorusu.", 'practice.allJourneys': "Tüm yolculuklar · {n}", 'practice.tracesLink': "İzler {n} / {total} →", 'sieve.focusHint': "Birine dokun: bugünün adımı olsun.", 'sieve.focusTag': "Bugünün adımı", 'sieve.focusSet': "Pratik'te seni bekliyor. Bugün bununla başla.", 'practice.focusTitle': "Bugünün adımı", 'practice.focusFrom': "Kontrol Eleği'nden", 'practice.focusDone': "Yaptım", 'practice.focusRemove': "Kaldır", 
    'practice.toastDone': "{name} tamamlandı",
    'practice.toastUndone': "{name}: işaret kaldırıldı",
    'practice.undoShort': "Geri al",
    'practice.doneToday': "Bugün tamamlandı",
    'practice.unmark': "İşareti kaldır",
    'practice.markA11y': "{name}, tamamlandı olarak işaretle",
    'practice.openA11y': "{name}, egzersizi aç",
    'practice.close': "Kapat",
    'practice.complete': '✓ Tamamladım',
    

    'coach.title': 'Stoacı Koç', 'coach.active': 'Yanında', 'coach.subtitle': "Epiktetos'un bilgeliğiyle, acele etmeden",
    'coach.newChat': 'Yeni sohbet', 'coach.send': 'Gönder',
    'coach.topics': 'DİLERSEN ŞUNU DA KONUŞABİLİRİZ', 'coach.inputLabel': 'İÇİNDEN GEÇENİ YAZ', 'coach.placeholder': 'Acele yok, hazır olduğunda…',
    'coach.connError': 'Bağlantı hatası oluştu. Lütfen tekrar dene.',
    'coach.weekLeft': 'Bu hafta {n} sorun var', 'coach.weekLast': 'Bu hafta son sorun', 'coach.resetsOn': '{day} yenilenir', 'coach.lastWarning': 'Bu hafta son sorun — {day} yeniden açılıyor.', 'coach.weekEndedTitle': 'Bu haftaki {n} sorunu kullandın.', 'coach.weekEndedBody': '{day} yeniden açılıyor. Koç konuştuklarınızı hatırlıyor; kaldığınız yerden devam edersiniz.', 'coach.plusCta': 'Sınırsız sohbet · Plus\'ı 14 gün ücretsiz dene', 'coach.whileWaiting': 'BEKLERKEN', 'coach.writeReflection': 'Yansıma yaz', 'coach.continueProgram': 'Programına devam et',
    'sieve.entryTitle': "Zihnin mi dağıldı?", 'sieve.entrySub': "Kontrol Eleği · 30 saniye", 'sieve.name': "Kontrol Eleği", 'sieve.step': "{n} / 3", 'sieve.close': "Kapat", 'sieve.writeTitle': "Aklında ne var?", 'sieve.writeBody': "Kısa kısa yaz. En çok beş şey. Burada yazdıkların telefonundan çıkmaz.", 'sieve.inputLabel': "Aklındaki bir şey", 'sieve.placeholder': "örn. yarınki toplantı", 'sieve.add': "Ekle", 'sieve.remove': "Sil", 'sieve.emptyHint': "Ne yazacağını bilmiyor musun? Yarınki bir iş, birinin ne düşündüğü, bir fatura… Aklına ilk geleni yaz.", 'sieve.examples': "Örneklerle dene →", 'sieve.examplesList': "Yarınki toplantının sonucu|Başkalarının ne düşündüğü|Sunuma hazırlanmak|Kiranın artması", 'sieve.count': "{n} / 5", 'sieve.toSort': "Elemeye geç", 'sieve.sortTitle': "Hangisi senin elinde?", 'sieve.sortBody': "Bir taşa dokun, sonra yerini seç. Ya da aşağıdaki alana sürükle.", 'sieve.mine': "Elimde", 'sieve.notMine': "Elimde değil", 'sieve.zoneIn': "Elimde olan", 'sieve.zoneOut': "Elimde olmayan", 'sieve.zoneInHint': "Yapabileceklerin burada kalır.", 'sieve.zoneOutHint': "Bıraktıkların burada dağılır.", 'sieve.released': "Bırakılan: {n}", 'sieve.more': "+{n} daha", 'sieve.emptyField': "Elek boşaldı.", 'sieve.clearTitle': "Bıraktıklarını bıraktın.", 'sieve.clearSub': "Şimdi yalnız bunlara odaklan.", 'sieve.clearNone': "Bugün elinde olan tek şey: bırakmak.", 'sieve.coach': "Bunu koçla konuş", 'sieve.coachNote': "Seçilen: {n}. Koçun yazı alanına gelir; göndermek sana kalmış.", 'sieve.coachDraft': "Kontrol Eleği'nden geliyorum. Elimde olanlar: {list}. Bunlara nasıl odaklanabilirim?", 'sieve.save': "Yansımalarıma kaydet", 'sieve.saved': "Yansımalarına eklendi", 'sieve.again': "Yeniden ele", 'sieve.done': "Bitti", 'sieve.jLet': "Bıraktıklarım", 'sieve.stoneHint': "Dokun, sonra yerini seç", 'sieve.letTitle': "Bıraktıkların", 'sieve.letHint': "Bırakmakta zorlandığın varsa işaretle; o da koça gider.", 'sieve.coachDraftLet': "Kontrol Eleği'nden geliyorum. Bırakmakta zorlandıklarım: {let}. Bunları nasıl bırakabilirim?", 'sieve.coachDraftBoth': "Kontrol Eleği'nden geliyorum. Elimde olanlar: {list}. Bırakmakta zorlandıklarım: {let}. Bunlarla nasıl başa çıkabilirim?", 'tip.sieve': "Aklını kurcalayan şeyleri kısa kısa yaz. Sonra her biri için tek soru: senin elinde mi?", 'tip.sieveSort': "Taşa dokun ve \"Elimde\" ya da \"Elimde değil\" de. İstersen aşağıdaki alana sürükle.", 'tip.coach': "Aklındakini buraya yaz ya da yukarıdan bir konu seç. Koç konuştuklarınızı hatırlar.", 'tip.progress': "Nefes, egzersiz ya da yansıma: her biri gününü sayar. Ayarlar sağ üstteki ⚙ simgesinde.",
    'coach.remaining': '{n} ücretsiz soru kaldı', 'coach.quotaEnded': 'Ücretsiz hakkın doldu',
    'coach.disclaimer': "Koç bir yapay zekâdır. Yanıt üretmek için mesajların sunucumuz üzerinden Anthropic'e (Claude) gönderilir. Terapi değildir; acil bir durumdaysan 112'yi ara.",
    'coach.resetTitle': "Sohbet silinsin mi?", 'coach.resetMsg': "Bu ekrandaki konuşma silinir. Koçun seninle ilgili hatırladıkları ayrıca Ayarlar → Koç hafızasını sıfırla ile silinir.",
    'coach.tooFast': 'Çok hızlı gidiyorsun, lütfen biraz bekle. Sözcükleri sindirmeye de zaman tanı.',
    'coach.dailyLimit': 'Bugünlük koç sınırına ulaştın. Yarın yeniden buradayım.',
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'DERİNLEŞMEK İÇİN',
    'paywall.price': '$6,99 / ay',
    'paywall.frequency': '14 gün ücretsiz, sonra aylık otomatik yenileme',
    'paywall.frequencyAnnual': '14 gün ücretsiz, sonra yıllık otomatik yenileme',
    'paywall.planMonthly': 'Aylık',
    'paywall.planAnnual': 'Yıllık',
    'paywall.priceAnnual': '$49,99 / yıl',
    'paywall.perMonth': 'ayda $4,17',
    'paywall.save': '%40 tasarruf',
    'paywall.body': 'Bu bölüm Stoikos Plus ile açılıyor.',
    'paywall.f1': 'Stoacı koç — seni hatırlayan, süregelen bir konuşma',
    'paywall.f2': 'Tüm programlar — rehberli çok günlük yolculuklar',
    'paywall.f3': 'Kavramların sesli anlatımı',
    'paywall.f4': "Her ay yeni bir program",
    'paywall.stillFree': 'Alıntılar, kavramlar, filozoflar, nefes ve günlük pratik her zaman ücretsiz kalır.',
    'paywall.termsNote': "Denemeyi başlatarak Gizlilik Politikası ve Kullanım Koşulları'nı kabul ediyorum.",
    'paywall.cta': 'ÜCRETSİZ DENE',
    'paywall.soon': 'YAKINDA',
    'paywall.close': 'Şimdi değil',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Plus ile aç',

    'wisdom.title': 'Antik öğretiler, bugünün hayatı.', 
    'wisdom.tabQuotes': 'Alıntılar', 'wisdom.tabConcepts': 'Kavramlar', 'wisdom.tabPhilosophers': 'Filozoflar', 'wisdom.philoContribution': 'Stoacılığa katkısı', 'wisdom.all': 'Tümü',
    'wisdom.more': 'Daha fazla →', 'wisdom.exampleLabel': 'ÖRNEK', 'wisdom.practiceLabel': 'PRATİK BAĞ', 'wisdom.close': 'Kapat',

    'settings.title': 'Ayarlar', 'settings.subtitle': 'Tercihlerini buradan yönet.', 'progress.title': 'Yolun, sessizce birikiyor.', 'progress.subtitle': 'Rakamlar bir yarış değil — sadece yürüdüğün yolun izi.',
    'progress.streak': 'GÜN ÜST ÜSTE', 'progress.streakUnit': 'gün',
    'progress.thisWeek': 'BU HAFTA PRATİK', 
    'progress.totalMoments': 'TOPLAM AN',
    'trace.title': 'İzler', 'trace.sub': 'Bitirdiğin her programdan bir sikke.', 'trace.tag': 'Yürüdüğün yol', 'trace.lockedTag': 'Henüz yürünmedi', 'trace.soonTag': 'Yakında', 'trace.coinTitle': '{name} sikkesi', 'trace.walked': 'Bu yolu {date} tarihinde yürüdün.', 'trace.walkedNoDate': 'Bu yolu yürüdün.', 'trace.lockedBody': 'Bu sikke, {name} programının yedinci gününde senin olur.', 'trace.soonBody': 'Bu program yakında açılıyor. Yuvası seni burada bekliyor.', 'trace.goProgram': 'Programa git →', 'trace.viewProgram': 'Programa yeniden bak', 'trace.close': 'Kapat', 'trace.sealTag': 'Yedinci gün tamam', 'trace.added': 'İzlerine eklendi · {date}', 'trace.continue': 'Devam et', 'trace.next': 'Sıradaki: {name} →', 'trace.reflectFirst': 'Önce bu haftayı yaz', 'trace.seeAll': 'İzlerimi gör', 'trace.replayA11y': 'Mührü yeniden oynat', 'trace.earnedA11y': '{name}, kazanıldı', 'trace.lockedA11y': '{name}, henüz yürünmedi', 'trace.soonA11y': '{name}, yakında', 'trace.m.control': 'Dümen. Denizi sen seçmezsin; dümeni sen tutarsın.', 'trace.m.calm': 'Kandil. Dışarısı rüzgârlı; alev içeride sakin.', 'trace.m.anger': 'Gerili yay. Ok yayda bekler; ertelemek senin elinde.', 'trace.m.regard': 'Maske. Rolünü oyna; alkış seyircinin işi.', 'trace.m.time': 'Güneş saati. Gölge ilerler; bugün bir kez gelir.', 'trace.m.grief': 'Dal ve yaprak. Yaprak düşer; dal onu hatırlar.', 'trace.m.enough': 'Buğday başağı. Bir başak, bir ekmek. Yeter.', 'trace.m.work': 'Petek ve arı. Arı işini yapar, alkış beklemez.', 'trace.m.patience': 'İncir. İncir bir saatte olgunlaşmaz.', 'trace.m.criticism': 'Örs. Çekiç vurur, örs yerinde kalır.', 'trace.m.mortality': 'Gelincik. Kısa yaşar; o yüzden bu kadar kırmızıdır.', 'trace.m.uncertainty': 'Pusula. Yolu bilmezsin; yönü tutarsın.', 'trace.m.people': 'Köprü. İki yaka ayrı kalır; arayı sen kurarsın.', 'trace.m.body': 'Meşe yaprağı. Rüzgâra her gün biraz direnen dal, fırtınada kırılmaz.', 'trace.m.newstart': 'Doğan güneş. Her sabah yeniden doğar; ocağı beklemez.', 'trace.share': "Bir arkadaşına öner", 'trace.shareHint': "Sikkenin kartını bir arkadaşınla paylaşır", 'trace.shareTag': "Bu yolu yürüdüm", 'trace.shareInvite': "Sana da iyi gelebilir.", 'trace.shareMsg': "Stoikos'ta yedi günlük “{name}” programını bitirdim. Sana da iyi gelebilir: https://stoikos.app", 'trace.shareNote': "Yalnız bu kart paylaşılır. Yazdıkların telefonunda kalır.", 'trace.shareBtn': "Paylaş", 'trace.shareBack': "Geri",
    'progress.reflectionSub': 'Boş günler de yolun parçası. Bugün geri döndün — yeten bu.',
    'progress.emptyTitle': "Yolun burada iz bırakacak.", 'progress.emptyBody': "Bir nefes seansı ya da kısa bir egzersiz bitirdiğinde burada görünür: kaç gündür sürdürdüğün, haftan ve en çok neye döndüğün. Hepsi yalnızca bu cihazda.",
    'progress.emptyBreath': "Bir dakika nefes al", 'progress.emptyPractice': "Bir egzersiz seç",
    
    'progress.last7': 'SON 7 GÜN', 'progress.exBreakdown': 'EGZERSİZ DAĞILIMI', 'progress.breathRow': 'Nefes',
    'progress.motivQuote': 'Önemli olan ne kadar uzun yaşadığın değil, nasıl yaşadığındır.',
    'progress.motivAuthor': '— Seneca',
    
    'progress.cancel': 'İptal', 'progress.reset': 'Sıfırla',
    'progress.langLabel': 'Dil',
    
    
    
    
    
    'notify.title': 'Nazik hatırlatıcılar',
    'notify.webOnly': 'Hatırlatıcılar mobil uygulamada çalışır. Tarayıcılar zamanlanmış bildirim gönderemiyor.',
    'notify.hint': "Sabah ve akşam için yumuşak bir dokunuş. Saatleri sen seçersin.",
    
    'notify.denied': 'Bildirim izni verilmedi. Telefon ayarlarından açabilirsin.',
    'programs.title': 'Programlar',
    'programs.subtitle': 'Çok günlük Stoacı yolculuklar',
    
    'programs.day': 'Gün',
    'programs.dayOf': 'Gün {n}/{total}',
    'programs.progress': '{done}/{total} gün',
    'programs.start': 'Başla',
    'programs.continue': 'Devam et',
    'programs.review': 'Gözden geçir',
    'programs.complete': '✓ Bu günü tamamla',
    'programs.undo': '↩ Geri al',
    'programs.done': 'Tamamlandı', 'programs.opensTomorrow': "Yarın açılır", 'programs.tomorrowNote': "Yarın açılır. Bugünün pratiğini yaşamaya vakit tanı.",
    'programs.finished': '✦ Bu yolculuğu tamamladın!',
    'programs.reflectPrompt': 'Bu hafta sende ne değişti?',
    'programs.reflectHint': 'İstersen atla — zorunlu değil.',
    'programs.reflectPlaceholder': 'Birkaç cümle yeter…',
    'programs.reflectNote': 'Yalnızca cihazında kalır.',
    'programs.reflectSave': 'Günlüğe kaydet',
    'programs.reflectSkip': 'Şimdilik atla',
    'programs.reflectSaved': "✓ Yansımaların'a yazıldı",
    'programs.journalHeader': '{program} — kapanış yansıması',
    'programs.nextUp': 'Sırada',
    'programs.allDone': 'Bütün yolculukları tamamladın.',
    'programs.allDoneBody': "Her ay yeni bir program geliyor. O zamana kadar asıl pratik sürüyor: her gün tekrar eden küçük şeyler. Bitirdiğin bir yolculuğu yeniden açmak da bir yol.", 'programs.soonTag': "Yakında", 'programs.soonOn': "{date} tarihinde açılıyor", 'programs.monthly': "Her ay yeni bir program", 'programs.newTag': "Yeni",
    'programs.toPractice': 'Günlük pratiğe geç',
    'programs.restart': '↻ Bu yolculuğu yeniden başlat',
    'programs.restartConfirm': 'Emin misin? Tekrar dokun — ilerlemen sıfırlanacak.',
    'about.terms': 'Kullanım Koşulları', 'about.manageSub': 'Aboneliği yönet', 'data.backup': "Yedeği kaydet", 'data.restore': "Yedekten geri yükle", 'data.backupNote': "Yedek, günlüğünü tek bir dosyaya kaydeder (Dosyalar, iCloud Drive, e-posta…). Yeni telefonda ya da uygulamayı yeniden kurunca bu dosyayı seçerek geri yükleyebilirsin. Aynı günün yazısı silinmez, sonuna eklenir.", 'data.backupFailed': "Yedek kaydedilemedi. Tekrar dene.", 'data.restoreDone': "{n} günün yansıması geri yüklendi.", 'data.restoreNothing': "Bu yedekteki yansımaların hepsi zaten günlüğünde.", 'data.restoreFailed': "Bu dosya bir Stoikos yedeği değil ya da okunamadı. Hiçbir şey değişmedi.", 'data.deleteAll': 'Tüm verilerimi sil', 'data.export': "Günlüğümü dışa aktar", 'data.exportTitle': "Stoikos — Yansımalarım", 'data.exportEmpty': "Henüz dışa aktarılacak bir yansıma yok. Pratik ekranındaki günlüğe yazdıkların burada birikir.", 'data.deleteAllMsg': 'Bu cihazdaki günlüğün, ilerlemen, favorilerin ve ayarların ile sunucudaki koç hafızan kalıcı olarak silinir. Geri alınamaz. Aboneliğin etkilenmez.', 'data.deleteAllDone': 'Tüm verilerin silindi.', 'data.deleteAllFailed': 'Silinemedi: internet bağlantını kontrol edip tekrar dene. Hiçbir şey silinmedi.',
    'programs.todayPractice': 'Bugünün pratiği', 'programs.eveningAsk': 'Akşam sorusu',
    'home.allPrograms': 'Tüm programlar →',
    'memory.resetBtn': 'Koç hafızasını sıfırla', 'onboarding.replayBtn': 'Tanıtımı tekrar göster',
    'memory.resetTitle': 'Hafızayı Sıfırla',
    'memory.resetMsg': 'Koçun seninle ilgili hatırladığı her şey silinecek.',
    'memory.resetDone': 'Koçun hafızası silindi. Sohbete sıfırdan başlayacak.',
    'memory.resetFailed': 'Silinemedi — bağlantını kontrol edip tekrar dene.',
    'share.button': 'Paylaş',
    'wisdom.favorites': 'Favoriler',
    'a11y.favAdd': "Favorilere ekle", 'a11y.favRemove': "Favorilerden çıkar", 'a11y.share': "Paylaş",
    'a11y.wheel': "Filtre: {v}. Değiştirmek için yukarı ya da aşağı kaydır.",
    'wisdom.attribution': 'Sözler, antik Stoacı kaynaklardan esinlenerek sadeleştirilmiştir.',
    'mood.title': 'Bugün aklında ne var?', 'mood.hint': 'Dokun ve seç', 'wisdom.segAuthor': 'Filozof', 'wisdom.segMood': 'Ruh Hali', 'wisdom.countLabel': 'alıntı', 'wisdom.empty': 'Bu seçimde alıntı yok.', 'wisdom.emptyFav': 'Henüz favorin yok. Bir alıntının kalbine dokun.',
    'mood.kaygi': 'Kaygı', 'mood.ofke': 'Öfke', 'mood.yas': 'Yas', 'mood.kabul': 'Kabul', 'mood.kontrol': 'Kontrol',
    'mood.ic-huzur': 'Huzur', 'mood.cesaret': 'Cesaret', 'mood.sukran': 'Şükran', 'mood.sadelik': 'Sadelik',
    'mood.rowDesc': 'Ruh haline göre Stoacı sözler',
    'about.section': 'DESTEK & HAKKINDA', 'settings.dataSection': 'VERİLERİN', 'settings.secLook': 'DİL VE GÖRÜNÜM', 'settings.secRemind': 'HATIRLATICILAR', 'settings.secExplore': 'KEŞFET', 'settings.localDataNote': "Günlüğün, ilerlemen ve favorilerin yalnızca bu cihazda saklanır, sunucumuza yedeklenmez. Uygulamayı silersen bunlar da silinir. Aboneliğin ise Apple ya da Google hesabına bağlıdır, geri yüklenebilir.", 'about.share': 'Uygulamayı paylaş', 'about.rate': 'Değerlendir',
    'about.instagram': 'Instagram\'da takip et', 'about.support': 'Destek & iletişim', 'about.privacy': 'Gizlilik Politikası', 'about.about': 'Hakkında', 'about.version': 'Sürüm',
    'about.shareMsg': 'Stoikos — Stoacı Yaşam Rehberi. Antik bilgelik, bugünün sükûneti:',
    'about.supportSubject': 'Stoikos — Destek',
    'about.desc': 'Stoikos, Stoacı felsefenin pratik bilgeliğini günlük hayatına taşır: günlük pratikler, 164 alıntı, 12 kavram, nefes egzersizi ve yapay zekâ koç.',
    'ch.cardName': 'Meydan Okuma', 'ch.cardDesc': 'Kendi Stoacı sözünü yaz & oyla',
    'ch.title': 'Meydan Okuma', 'ch.subtitle': 'Topluluğun Stoacı sözleri',
    'ch.top': 'En Beğenilenler', 'ch.new': 'Yeni', 'ch.write': '+ Söz Yaz',
    'ch.empty': 'Henüz söz yok. İlk yazan sen ol!',
    'ch.writeTitle': 'Stoacı Sözünü Yaz', 'ch.placeholder': 'Kendi özlü sözün...',
    'ch.authorPlaceholder': 'İsim (opsiyonel)', 'ch.submit': 'Gönder', 
    'ch.pending': '✓ Sözün alındı! Onaylandıktan sonra listede görünecek.',
    'ch.rejected': 'Söz uygun bulunmadı:', 'ch.anon': 'Bir Stoacı',
    'ch.hint': 'En çok beğeni alan sözler zirveye çıkar. İlk 10 paylaşılabilir, ilk 3 ödül kazanır!',
    'ch.approve': 'Onayla', 'ch.reject': 'Reddet', 'ch.adminTitle': 'Onay Kuyruğu', 'ch.adminEmpty': 'Bekleyen söz yok.',
    'admin.title': '🛠️ Yönetici', 'admin.hint': 'Onay kuyruğu için yönetici parolası (yalnızca sahibi).',
    'admin.placeholder': 'Yönetici parolası', 'admin.open': 'Onay Kuyruğunu Aç',
  },

  // ════════════ ENGLISH ════════════
  en: {
    'notify.morning': "Morning", 'notify.evening': "Evening", 'notify.earlier': "earlier", 'notify.later': "later",
    'help.title': "How to use", 'help.subtitle': "Tap a card to see how it works.", 'help.saved': "✓ Saved", 'help.breath.title': "Breath flower", 'help.breath.line': "One tap starts, one tap ends.", 'help.breath.s1': "Tap the flower: the session starts.", 'help.breath.s2': "Breathe in as the flower opens, out as it closes.", 'help.breath.s3': "Pick the length below: 1, 3, 5 min or ∞. Tap again to finish.", 'help.practice.title': "Daily practice", 'help.practice.line': "The box checks it off, the row explains it.", 'help.practice.s1': "Tap the box: the exercise is done.", 'help.practice.s2': "Tap the row: read the exercise.", 'help.practice.s3': "Tapped by mistake? Use \"Undo\" in the bar below.", 'help.programs.title': "Programs", 'help.programs.line': "One step a day; the next day opens after.", 'help.programs.s1': "Choose a program and open day 1.", 'help.programs.s2': "Read, do the practice, think over the evening question.", 'help.programs.s3': "Tap \"Complete this day\" and the next day opens.", 'help.coach.title': "Coach", 'help.coach.line': "Write what is on your mind; it answers with a Stoic view.", 'help.coach.s1': "Write, or tap one of the suggestion chips.", 'help.coach.s2': "The badge in the header shows your remaining questions.", 'help.coach.s3': "The coach is an AI, not therapy.", 'help.wisdom.title': "Wisdom", 'help.wisdom.line': "Swipe the wheel or tap a name.", 'help.wisdom.s1': "Choose Philosopher or Mood.", 'help.wisdom.s2': "Swipe the wheel or tap a name: the list is filtered.", 'help.wisdom.s3': "♡ to save, ↗ to share as a beautiful card.", 'help.journal.title': "Journal", 'help.journal.line': "A few sentences on the evening question; saved automatically.", 'help.journal.s1': "Write to the evening question on the Practice screen.", 'help.journal.s2': "What you write is saved automatically; \"History →\" opens older ones.", 'help.journal.s3': "Settings → Your data → \"Export my journal\".", 'tip.label': "Tip", 'tip.gotIt': "Got it", 'tip.once': "This tip is shown only once.", 'tip.home': "Tap the flower once: breathing starts. Tap again to finish.", 'tip.practice': "Tap the box: done. Tap the row: read the exercise.", 'tip.wisdom': "Swipe the wheel with your finger or tap a name.", 'tip.programs': "Finish a day and the next one opens. \"Where you left off\" on the home screen takes you to the right day.",
    'coach.thinkingA11y': "The coach is thinking", 
    'journal.view': "View →", 'journal.rowHint': "Your journal and program reflections, by date.",
    'font.title': "Typeface", 'size.title': "Text size", 'size.normal': "Normal", 'size.large': "Large", 'font.klasik': "Classic", 'font.kitap': "Book", 'font.yumusak': "Soft", 'font.klasikD': "Ancient, carved in stone", 'font.kitapD': "Made for long reading", 'font.yumusakD': "Rounded, friendly",
    'theme.title': "Appearance", 'theme.auto': "Automatic", 'theme.autoD': "Aegean by day, Night blue in the evening", 'theme.ege': "Aegean", 'theme.egeD': "Cream with sea blue", 'theme.zeytin': "Olive", 'theme.zeytinD': "Cream with sage green", 'theme.gece': "Night blue", 'theme.geceD': "Navy, easy on the eyes", 'theme.classic': "Classic", 'theme.classicD': "Black and gold, the original", 'theme.pickTitle': "Choose your colors", 'theme.pickDesc': "You can change this later in Settings.",
    'wp.title': "Life in weeks", 'wp.subtitle': "Memento mori. Each dot is a week.", 'wp.rowHint': "A personal memento mori wallpaper for your lock screen.", 'wp.birth': "Born", 'wp.life': "Lifespan", 'wp.years': "{n} years", 'wp.look': "Look", 'wp.theme.gold': "Gold", 'wp.theme.marble': "Marble", 'wp.theme.night': "Night", 'wp.theme.parch': "Parchment", 'wp.numbers': "Show numbers", 'wp.numbersHint': "When off, your age and mindful-week count stay hidden; good for sharing.", 'wp.sunday': "Remind me every Sunday", 'wp.sundayHint': "Sunday 8:30 pm: a short look at your week and a reminder to refresh.", 'wp.save': "Save", 'wp.share': "Share", 'wp.privacy': "Your birth date stays on this phone only; it is never sent anywhere.", 'wp.caption': "Each dot is a week. The glowing one is this week.", 'wp.saveHint': "In the sheet that opens, tap “Save Image”. Then open it in Photos and tap Share → “Use as Wallpaper”.", 'wp.downloaded': "Image downloaded. Choose it in your phone’s Settings → Wallpaper.", 'wp.failed': "The image could not be prepared. Could you try again?", 'wp.shareText': "Each dot is a week. ✦ Stoikos · https://stoikos.app", 'wp.denied': "Notification permission was not given. You can allow notifications for Stoikos in your phone’s settings.", 'wp.months': "January,February,March,April,May,June,July,August,September,October,November,December", 'wp.prevMonth': "Previous month", 'wp.nextMonth': "Next month", 'wp.prevYear': "Previous year", 'wp.nextYear': "Next year", 'wp.intent': "The point is not fear; it is seeing what today is worth.", 'wp.stat': "{lived} / {total} weeks", 'wp.statActive': " · {n} mindful", 'wp.captionRing': "Ringed dots: the weeks you lived mindfully.",
    'tabs.home': 'Home', 'tabs.practice': 'Practice', 'tabs.coach': 'Coach', 'tabs.wisdom': 'Wisdom', 'tabs.progress': 'Progress',
    'unit.min': 'min',

    'setup.tagline': 'Your Stoic Life Guide',
    
    
    
    

    
    
    
    'home.quoteLabel': 'QUOTE OF THE DAY',
    'home.streak': 'DAILY STREAK',
    'home.greetMorn': 'Good morning, a calm beginning.', 'home.greetEve': 'Good evening, slow down a little.',
    'home.resume': 'PICK UP WHERE YOU LEFT OFF', 'home.startJourney': 'START A JOURNEY', 'home.openStep': "Open today's step →", 'home.startProgram': 'Start →', 'home.moodLink': '{n} quotes on {theme} →', 'home.practiceShort': '{done}/{total} exercises', 'home.coachShort': "Write what's on your mind",
    'home.continuity': 'CONTINUITY',
    'together.title': 'Breathe together', 'together.soon': 'in {n} min', 'together.live': 'Now', 'together.cardBody': 'Tonight at 9 pm, one minute together with everyone.', 'together.cardLive': 'People are breathing together right now. Join them.', 'together.yesterday': '{n} people joined yesterday.', 'together.remind': 'Remind me', 'together.reminded': 'Reminder set', 'together.join': 'Join', 'together.later': 'Not tonight', 'together.tapStart': 'Tap to begin', 'together.nowCount': 'people are breathing with you right now', 'together.todayCount': 'people breathed together tonight', 'together.alone': 'Every evening at 9 pm, together.', 'together.doneWith': 'Tonight you breathed for a minute together with {n} people.', 'together.doneSolo': 'You breathed for a minute.', 'together.evening': 'Evening {n}', 'together.again': 'Again tomorrow at 9 pm.', 'together.setTitle': 'Breathe together', 'together.setHint': 'Every evening at 8:58 pm: one minute of breathing with everyone, two minutes later.', 'together.lights': 'Each light is a person breathing with you right now.', 'together.offline': 'Could not reach the count. You can still breathe.',
    'stoa.welcome': 'Welcome to the Stoa.', 'stoa.memberNo': 'Member no.', 'stoa.founder': 'Founding member', 'stoa.joined': 'You have joined a conversation that began 2,300 years ago under a porch in Athens.', 'stoa.start': 'Begin', 'stoa.pulseMany': 'Today in the Stoa: {n} people practiced · from {c} countries', 'stoa.pulseFew': 'Today in the Stoa: people from {c} countries practiced', 'stoa.today': 'Today in the Stoa', 'stoa.breath': 'breathed', 'stoa.program': 'finished a program day', 'stoa.journal': 'wrote a reflection', 'stoa.early': 'The Stoa is just being built. You are one of the first.', 'stoa.countriesN': 'from {n} countries', 'stoa.more': 'and {n} more countries', 'stoa.privacy': 'Who did what is not stored; only totals.', 'stoa.weekTop': 'Most loved quote this week', 'stoa.savedBy': '{n} people saved this quote', 'stoa.savedYou': 'You and {n} others saved this', 'stoa.memberRow': 'Your Stoa membership', 'stoa.pulseA11y': 'Today in the Stoa, details',
    'home.breathDone': 'Well done', 'home.breathTitle': 'Pause for a moment', 
    

    'onb.intro': 'Ancient wisdom, the calm of today.', 'onb.langPrompt': 'Choose your language',
    'practice.calmCount': 'Practices done today: {n}.', 'practice.foldDone': '{n}/{total} done', 'practice.writing': 'Writing…', 'practice.savedDevice': 'Saved on your device', 'practice.sendCoach': 'Send to coach', 'practice.sentCoach': 'Sent to coach', 'practice.sendRetry': 'Couldn\'t send · Try again', 'practice.consentAsk': 'Should your coach read these reflections to get to know you better?', 'practice.consentYes': 'Yes, let it read', 'practice.consentNo': 'No, keep them on my device', 'practice.consentOnce': 'We ask once; you can change it in Settings → Your data.', 'settings.journalCoach': 'Let the coach read my journal',
    'onb.next': 'Next', 'onb.begin': 'Begin', 'onb.skip': 'Skip',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Skip intro", 'intro.todayDay': "{title} · Day {n} · 1 min", 'intro.todayTomorrow': "You lived today. Day {n} opens tomorrow.",
    'fb.hold': "Press and hold, breathe in", 'fb.inhale': "Breathe in…", 'fb.release': "Now let go and breathe out slowly",
    'fb.exhale': "Breathe out slowly…", 'fb.idle': "Rest your finger on the circle", 'fb.short': "Hold a little longer",
    'fb.together': "Let’s do it together", 'fb.question': "What is the one thing in your hands today?", 'fb.questionSub': "No need to write it down. Keep it in mind.",
    'fb.continue': "Continue", 'fb.skip': "Skip for now", 'fb.a11y': "Breathing circle",
    'fb.a11yHint': "Tap to take one breath together",
    'onb.p1t': 'Daily Practice', 'onb.p1d': 'Morning intention, evening reflection. Do short exercises, jot in your journal, watch your progress.',
    'onb.p2t': 'Stoic Coach', 'onb.p2d': "Write what's on your mind; an AI coach that thinks like the Stoics listens without judgment. Try a few questions free, unlimited with Plus.",
    'onb.p3t': 'Wisdom & Breath', 'onb.p3d': '164 quotes (by philosopher or mood), 12 concepts and a breathing flower that opens with a tap — pause a moment.',
    'onb.p4t': 'Gentle reminders', 'onb.remind': 'Turn on reminders', 'onb.remindOn': '✓ On',
    'home.breathHold': "Hold", 'breath.rhythm': "Breathing rhythm", 'breath.calm': "Calm", 'breath.sleep': "Sleep", 'breath.box': "Box", 'breath.calmD': "In 4.5 · out 4.5", 'breath.sleepD': "In 4 · hold 7 · out 8", 'breath.boxD': "In 4 · hold 4 · out 4 · hold 4", 'home.breathTap': 'Tap to begin', 'home.breathStop': 'Tap to finish', 'home.breathCount': '{n} breaths', 'home.breathMin': '{n} min', 'home.breathNoLimit': 'No limit', 'home.breathIn': 'Breathe in', 'home.breathOut': 'Breathe out',

    'practice.allDone': '✦ All practices complete — well done!',
    'practice.calmTitle': 'Begin the day with intention.',
    'practice.calmTitleEve': 'Close the day calmly.',
    'practice.readMore': 'Read more →', 'practice.closeSub': "You don't have to do it all today.",
    'practice.morningTag': 'MORNING', 'practice.morningTitle': 'Starting the Day',
    'practice.eveningTag': 'EVENING', 'practice.eveningTitle': 'Closing the Day',
    'practice.yesterdayTag': 'YESTERDAY YOU WROTE', 'practice.yesterdayAsk': 'How is today?', 'health.title': 'Write to {app}', 'health.hint': 'Adds breathing sessions longer than a minute to your mindful minutes in {app}. Write-only: none of your health data is read.', 'health.askBody': 'Add these breathing minutes to your mindful minutes in {app}? We only write; we never read your health data.', 'health.allow': 'Yes, add them', 'health.notNow': 'Not now', 'health.denied': '{app} access wasn\'t granted. You can turn it on in your phone\'s settings.', 'practice.journalTag': 'DAILY REFLECTION', 'practice.journalHistory': 'History →', 'practice.journalConsentNote': 'When on, a note is sent to the AI coach service (abroad) only when you tap "Send to coach". When off, it stays only on your device.', 'journal.monthStats': 'Days written: {d} · Words: {w}', 'journal.topWords': 'Most used words', 'journal.title': 'Your reflections', 'journal.subtitle': 'Notes you left yourself on past days.', 'journal.empty': 'No reflections yet. Leave a note from the Practice screen.',
    'practice.journalPlaceholder': "Write today's thoughts here...",
    'practice.conceptTag': 'CONCEPT OF THE DAY',
    'practice.segToday': "Today", 'practice.segPrograms': "Programs", 'practice.programsIntro': "Seven-day journeys: a reading, a practice and an evening question each day.", 'practice.allJourneys': "All journeys · {n}", 'practice.tracesLink': "Traces {n} / {total} →", 'sieve.focusHint': "Tap one to make it today's step.", 'sieve.focusTag': "Today's step", 'sieve.focusSet': "It's waiting for you in Practice. Start with this today.", 'practice.focusTitle': "Today's step", 'practice.focusFrom': "From the Stoic Sieve", 'practice.focusDone': "Done", 'practice.focusRemove': "Remove", 
    'practice.toastDone': "{name} done",
    'practice.toastUndone': "{name}: unmarked",
    'practice.undoShort': "Undo",
    'practice.doneToday': "Done today",
    'practice.unmark': "Unmark",
    'practice.markA11y': "{name}, mark as done",
    'practice.openA11y': "{name}, open exercise",
    'practice.close': "Close",
    'practice.complete': '✓ Mark as done',
    

    'coach.title': 'Stoic Coach', 'coach.active': 'With you', 'coach.subtitle': 'With the wisdom of Epictetus, unhurried',
    'coach.newChat': 'New conversation', 'coach.send': 'Send',
    'coach.topics': 'WE COULD ALSO TALK ABOUT', 'coach.inputLabel': 'WRITE WHAT IS ON YOUR MIND', 'coach.placeholder': 'No rush, whenever you are ready…',
    'coach.connError': 'A connection error occurred. Please try again.',
    'coach.weekLeft': '{n} questions this week', 'coach.weekLast': 'Last question this week', 'coach.resetsOn': 'Renews {day}', 'coach.lastWarning': 'Last question this week — it opens again on {day}.', 'coach.weekEndedTitle': 'You\'ve used this week\'s {n} questions.', 'coach.weekEndedBody': 'They open again on {day}. Your coach remembers what you talked about; you’ll pick up where you left off.', 'coach.plusCta': 'Unlimited conversation · Try Plus free for 14 days', 'coach.whileWaiting': 'WHILE YOU WAIT', 'coach.writeReflection': 'Write a reflection', 'coach.continueProgram': 'Continue your program',
    'sieve.entryTitle': "Mind racing?", 'sieve.entrySub': "The Stoic Sieve · 30 seconds", 'sieve.name': "The Stoic Sieve", 'sieve.step': "{n} / 3", 'sieve.close': "Close", 'sieve.writeTitle': "What's on your mind?", 'sieve.writeBody': "Write it short. Up to five things. What you write here never leaves your phone.", 'sieve.inputLabel': "Something on your mind", 'sieve.placeholder': "e.g. tomorrow's meeting", 'sieve.add': "Add", 'sieve.remove': "Remove", 'sieve.emptyHint': "Not sure what to write? Tomorrow's task, what someone thinks, a bill… Write whatever comes first.", 'sieve.examples': "Try with examples →", 'sieve.examplesList': "How tomorrow's meeting goes|What others think of me|Preparing my presentation|The rent going up", 'sieve.count': "{n} / 5", 'sieve.toSort': "Start sifting", 'sieve.sortTitle': "Which of these is up to you?", 'sieve.sortBody': "Tap a stone, then choose its place. Or drag it into an area below.", 'sieve.mine': "Up to me", 'sieve.notMine': "Not up to me", 'sieve.zoneIn': "Up to me", 'sieve.zoneOut': "Not up to me", 'sieve.zoneInHint': "What you can do stays here.", 'sieve.zoneOutHint': "What you let go dissolves here.", 'sieve.released': "Let go: {n}", 'sieve.more': "+{n} more", 'sieve.emptyField': "The sieve is empty.", 'sieve.clearTitle': "You've let it go.", 'sieve.clearSub': "Now focus only on these.", 'sieve.clearNone': "Today the only thing up to you: letting go.", 'sieve.coach': "Talk it over with the coach", 'sieve.coachNote': "Selected: {n}. They go into the coach's message box; sending is up to you.", 'sieve.coachDraft': "I just used the Stoic Sieve. What's up to me: {list}. How can I focus on these?", 'sieve.save': "Save to my reflections", 'sieve.saved': "Added to your reflections", 'sieve.again': "Sift again", 'sieve.done': "Done", 'sieve.jLet': "What I let go", 'sieve.stoneHint': "Tap, then choose its place", 'sieve.letTitle': "What you let go", 'sieve.letHint': "Finding one hard to let go? Mark it and it goes to the coach too.", 'sieve.coachDraftLet': "I just used the Stoic Sieve. What I'm struggling to let go: {let}. How can I let these go?", 'sieve.coachDraftBoth': "I just used the Stoic Sieve. What's up to me: {list}. What I'm struggling to let go: {let}. How can I deal with these?", 'tip.sieve': "Jot down what's on your mind, briefly. Then one question for each: is it up to you?", 'tip.sieveSort': "Tap a stone and choose \"Up to me\" or \"Not up to me\". Or drag it into an area below.", 'tip.coach': "Write what's on your mind here, or pick a topic above. The coach remembers your conversations.", 'tip.progress': "Breathing, an exercise or a reflection: each one counts toward your day. Settings are under ⚙ at the top right.",
    'coach.remaining': '{n} free questions left', 'coach.quotaEnded': 'Free questions used up',
    'coach.disclaimer': "The coach is an AI. To generate replies, your messages are sent through our server to Anthropic (Claude). It is not therapy; in an emergency, call your local emergency number.",
    'coach.resetTitle': "Clear this chat?", 'coach.resetMsg': "The conversation on this screen will be deleted. What the coach remembers about you is erased separately in Settings → Reset coach memory.",
    'coach.tooFast': 'You are moving quickly. Take a moment — let the words settle.',
    'coach.dailyLimit': "You have reached today's limit. I will be here again tomorrow.",
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'FOR GOING DEEPER',
    'paywall.price': '$6.99 / month',
    'paywall.frequency': '14 days free, then billed monthly',
    'paywall.frequencyAnnual': '14 days free, then billed yearly',
    'paywall.planMonthly': 'Monthly',
    'paywall.planAnnual': 'Yearly',
    'paywall.priceAnnual': '$49.99 / year',
    'paywall.perMonth': '$4.17 / month',
    'paywall.save': 'Save 40%',
    'paywall.body': 'This part opens with Stoikos Plus.',
    'paywall.f1': 'The Stoic coach — a continuing conversation that remembers you',
    'paywall.f2': 'All programs — guided multi-day journeys',
    'paywall.f3': 'Narrated readings of the concepts',
    'paywall.f4': "A new program every month",
    'paywall.stillFree': 'Quotes, concepts, philosophers, breathing and daily practice stay free — always.',
    'paywall.termsNote': 'By starting the trial, I agree to the Privacy Policy and Terms of Service.',
    'paywall.cta': 'TRY IT FREE',
    'paywall.soon': 'COMING SOON',
    'paywall.close': 'Not now',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Unlock with Plus',

    'wisdom.title': "Ancient teachings, today's life.", 
    'wisdom.tabQuotes': 'Quotes', 'wisdom.tabConcepts': 'Concepts', 'wisdom.tabPhilosophers': 'Philosophers', 'wisdom.philoContribution': 'Contribution to Stoicism', 'wisdom.all': 'All',
    'wisdom.more': 'Read more →', 'wisdom.exampleLabel': 'EXAMPLE', 'wisdom.practiceLabel': 'PRACTICAL LINK', 'wisdom.close': 'Close',

    'settings.title': 'Settings', 'settings.subtitle': 'Manage your preferences here.', 'progress.title': 'Your path quietly builds.', 'progress.subtitle': "Numbers aren't a race — just the trace of the road you walked.",
    'progress.streak': 'DAYS IN A ROW', 'progress.streakUnit': 'days',
    'progress.thisWeek': 'THIS WEEK', 
    'progress.totalMoments': 'TOTAL MOMENTS',
    'trace.title': 'Traces', 'trace.sub': 'One coin for every program you finish.', 'trace.tag': 'A path walked', 'trace.lockedTag': 'Not yet walked', 'trace.soonTag': 'Coming soon', 'trace.coinTitle': '{name} coin', 'trace.walked': 'You walked this path on {date}.', 'trace.walkedNoDate': 'You walked this path.', 'trace.lockedBody': 'This coin becomes yours on the seventh day of {name}.', 'trace.soonBody': 'This program opens soon. Its place is waiting for you here.', 'trace.goProgram': 'Go to program →', 'trace.viewProgram': 'Look at the program again', 'trace.close': 'Close', 'trace.sealTag': 'Seventh day complete', 'trace.added': 'Added to your Traces · {date}', 'trace.continue': 'Continue', 'trace.next': 'Next: {name} →', 'trace.reflectFirst': 'Write about this week first', 'trace.seeAll': 'See my Traces', 'trace.replayA11y': 'Replay the seal', 'trace.earnedA11y': '{name}, earned', 'trace.lockedA11y': '{name}, not yet walked', 'trace.soonA11y': '{name}, coming soon', 'trace.m.control': 'The helm. You do not choose the sea; you hold the helm.', 'trace.m.calm': 'The lamp. Wind outside; the flame within stays still.', 'trace.m.anger': 'The drawn bow. The arrow waits on the string; delay is yours.', 'trace.m.regard': 'The mask. Play your part; applause is the audience’s business.', 'trace.m.time': 'The sundial. The shadow moves; today comes only once.', 'trace.m.grief': 'Branch and leaf. The leaf falls; the branch remembers it.', 'trace.m.enough': 'The ear of wheat. One ear, one loaf. Enough.', 'trace.m.work': 'Comb and bee. The bee does its work and asks no applause.', 'trace.m.patience': 'The fig. A fig does not ripen in an hour.', 'trace.m.criticism': 'The anvil. The hammer strikes; the anvil stays.', 'trace.m.mortality': 'The poppy. It lives briefly; that is why it is so red.', 'trace.m.uncertainty': 'The compass. You do not know the road; you keep the direction.', 'trace.m.people': 'The bridge. The two banks stay apart; you build what joins them.', 'trace.m.body': 'The oak leaf. The branch that resists the wind a little every day does not break in the storm.', 'trace.m.newstart': 'The rising sun. It rises again every morning; it does not wait for January.', 'trace.share': "Recommend to a friend", 'trace.shareHint': "Shares this coin's card with a friend", 'trace.shareTag': "I walked this path", 'trace.shareInvite': "It might help you too.", 'trace.shareMsg': "I finished the seven-day “{name}” program on Stoikos. It might help you too: https://stoikos.app", 'trace.shareNote': "Only this card is shared. What you wrote stays on your phone.", 'trace.shareBtn': "Share", 'trace.shareBack': "Back",
    'progress.reflectionSub': 'Empty days are part of the path too. You came back today — that is enough.',
    'progress.emptyTitle': "Your path will leave a trace here.", 'progress.emptyBody': "Finish a breathing session or a short exercise and it shows up here: how many days in a row, your week, and what you return to most. All of it stays on this device.",
    'progress.emptyBreath': "Breathe for one minute", 'progress.emptyPractice': "Pick an exercise",
    
    'progress.last7': 'LAST 7 DAYS', 'progress.exBreakdown': 'EXERCISE BREAKDOWN', 'progress.breathRow': 'Breathing',
    'progress.motivQuote': 'It is not how long you live that matters, but how well.',
    'progress.motivAuthor': '— Seneca',
    
    'progress.cancel': 'Cancel', 'progress.reset': 'Reset',
    'progress.langLabel': 'Language',
    
    
    
    
    
    'notify.title': 'Gentle reminders',
    'notify.webOnly': 'Reminders work in the mobile app. Browsers cannot send scheduled notifications.',
    'notify.hint': "A soft touch for morning and evening. You choose the times.",
    
    'notify.denied': 'Notification permission was denied. You can enable it in phone settings.',
    'programs.title': 'Programs',
    'programs.subtitle': 'Multi-day Stoic journeys',
    
    'programs.day': 'Day',
    'programs.dayOf': 'Day {n}/{total}',
    'programs.progress': '{done}/{total} days',
    'programs.start': 'Start',
    'programs.continue': 'Continue',
    'programs.review': 'Review',
    'programs.complete': '✓ Complete this day',
    'programs.undo': '↩ Undo',
    'programs.done': 'Completed', 'programs.opensTomorrow': "Opens tomorrow", 'programs.tomorrowNote': "Opens tomorrow. Give today’s practice time to be lived.",
    'programs.finished': '✦ You completed this journey!',
    'programs.reflectPrompt': 'What changed in you this week?',
    'programs.reflectHint': 'Skip if you like — this is not required.',
    'programs.reflectPlaceholder': 'A few sentences is enough…',
    'programs.reflectNote': 'Stays on your device only.',
    'programs.reflectSave': 'Save to journal',
    'programs.reflectSkip': 'Skip for now',
    'programs.reflectSaved': '✓ Saved to your Reflections',
    'programs.journalHeader': '{program} — closing reflection',
    'programs.nextUp': 'Next',
    'programs.allDone': 'You have completed every journey.',
    'programs.allDoneBody': "A new program arrives every month. Until then, the real practice goes on: small things repeated every day. Walking a finished journey again is a path too.", 'programs.soonTag': "Coming soon", 'programs.soonOn': "Opens on {date}", 'programs.monthly': "A new program every month", 'programs.newTag': "New",
    'programs.toPractice': 'Go to daily practice',
    'programs.restart': '↻ Start this journey again',
    'programs.restartConfirm': 'Are you sure? Tap again — your progress will be reset.',
    'about.terms': 'Terms of Use', 'about.manageSub': 'Manage subscription', 'data.backup': "Save a backup", 'data.restore': "Restore from backup", 'data.backupNote': "A backup saves your journal as a single file (Files, iCloud Drive, email…). On a new phone, or after reinstalling, choose that file to bring it back. Nothing already written is erased; same-day entries are added to the end.", 'data.backupFailed': "The backup could not be saved. Try again.", 'data.restoreDone': "Reflections from {n} days restored.", 'data.restoreNothing': "Every reflection in this backup is already in your journal.", 'data.restoreFailed': "This file is not a Stoikos backup or could not be read. Nothing was changed.", 'data.deleteAll': 'Delete all my data', 'data.export': "Export my journal", 'data.exportTitle': "Stoikos — My reflections", 'data.exportEmpty': "There are no reflections to export yet. What you write in the journal on the Practice screen collects here.", 'data.deleteAllMsg': 'Your journal, progress, favourites and settings on this device and your coach memory on the server will be permanently deleted. This cannot be undone. Your subscription is not affected.', 'data.deleteAllDone': 'All your data has been deleted.', 'data.deleteAllFailed': 'Could not delete: check your connection and try again. Nothing was deleted.',
    'programs.todayPractice': "Today's practice", 'programs.eveningAsk': 'Evening question',
    'home.allPrograms': 'All programs →',
    'memory.resetBtn': 'Reset coach memory', 'onboarding.replayBtn': 'Show the intro again',
    'memory.resetTitle': 'Reset Memory',
    'memory.resetMsg': 'Everything the coach remembers about you will be deleted.',
    'memory.resetDone': 'The coach\'s memory has been erased. It will start fresh.',
    'memory.resetFailed': 'Couldn\'t erase it — check your connection and try again.',
    'share.button': 'Share',
    'wisdom.favorites': 'Favorites',
    'a11y.favAdd': "Add to favorites", 'a11y.favRemove': "Remove from favorites", 'a11y.share': "Share",
    'a11y.wheel': "Filter: {v}. Swipe up or down to change.",
    'wisdom.attribution': 'Quotes are simplified adaptations inspired by ancient Stoic sources.',
    'mood.title': 'What’s on your mind today?', 'mood.hint': 'Tap to choose', 'wisdom.segAuthor': 'Author', 'wisdom.segMood': 'Mood', 'wisdom.countLabel': 'quotes', 'wisdom.empty': 'No quotes for this selection.', 'wisdom.emptyFav': 'No favorites yet. Tap the heart on a quote.',
    'mood.kaygi': 'Anxiety', 'mood.ofke': 'Anger', 'mood.yas': 'Grief', 'mood.kabul': 'Acceptance', 'mood.kontrol': 'Control',
    'mood.ic-huzur': 'Peace', 'mood.cesaret': 'Courage', 'mood.sukran': 'Gratitude', 'mood.sadelik': 'Simplicity',
    'mood.rowDesc': 'Stoic quotes by how you feel',
    'about.section': 'SUPPORT & ABOUT', 'settings.dataSection': 'YOUR DATA', 'settings.secLook': 'LANGUAGE & APPEARANCE', 'settings.secRemind': 'REMINDERS', 'settings.secExplore': 'EXPLORE', 'settings.localDataNote': "Your journal, progress and favorites are stored only on this device and are not backed up to our servers. If you delete the app, they are deleted too. Your subscription is tied to your Apple or Google account and can be restored.", 'about.share': 'Share the app', 'about.rate': 'Rate us',
    'about.instagram': 'Follow on Instagram', 'about.support': 'Support & contact', 'about.privacy': 'Privacy Policy', 'about.about': 'About', 'about.version': 'Version',
    'about.shareMsg': 'Stoikos — Your Stoic Life Guide. Ancient wisdom, the calm of today:',
    'about.supportSubject': 'Stoikos — Support',
    'about.desc': 'Stoikos brings the practical wisdom of Stoic philosophy into your daily life: daily practices, 164 quotes, 12 concepts, a breathing exercise and an AI coach.',
    'ch.cardName': 'Challenge', 'ch.cardDesc': 'Write & vote your own Stoic maxim',
    'ch.title': 'Challenge', 'ch.subtitle': "The community's Stoic maxims",
    'ch.top': 'Top Rated', 'ch.new': 'New', 'ch.write': '+ Write',
    'ch.empty': 'No maxims yet. Be the first!',
    'ch.writeTitle': 'Write Your Stoic Maxim', 'ch.placeholder': 'Your own maxim...',
    'ch.authorPlaceholder': 'Name (optional)', 'ch.submit': 'Submit', 
    'ch.pending': '✓ Received! It will appear once approved.',
    'ch.rejected': 'Not approved:', 'ch.anon': 'A Stoic',
    'ch.hint': 'Most-liked maxims rise to the top. Top 10 are shareable, top 3 win prizes!',
    'ch.approve': 'Approve', 'ch.reject': 'Reject', 'ch.adminTitle': 'Approval Queue', 'ch.adminEmpty': 'No pending maxims.',
    'admin.title': '🛠️ Admin', 'admin.hint': 'Admin password for the approval queue (owner only).',
    'admin.placeholder': 'Admin password', 'admin.open': 'Open Approval Queue',
  },

  // ════════════ DEUTSCH ════════════
  de: {
    'notify.morning': "Morgen", 'notify.evening': "Abend", 'notify.earlier': "früher", 'notify.later': "später",
    'help.title': "So funktioniert’s", 'help.subtitle': "Tippe auf eine Karte und sieh, wie sie funktioniert.", 'help.saved': "✓ Gespeichert", 'help.breath.title': "Atemblume", 'help.breath.line': "Ein Tippen startet, ein Tippen beendet.", 'help.breath.s1': "Tippe auf die Blume: die Sitzung beginnt.", 'help.breath.s2': "Atme ein, wenn die Blume sich öffnet, aus, wenn sie sich schließt.", 'help.breath.s3': "Wähle darunter die Dauer: 1, 3, 5 Min oder ∞. Zum Beenden erneut tippen.", 'help.practice.title': "Tägliche Praxis", 'help.practice.line': "Das Kästchen hakt ab, die Zeile erklärt.", 'help.practice.s1': "Tippe auf das Kästchen: Übung erledigt.", 'help.practice.s2': "Tippe auf die Zeile: Übung lesen.", 'help.practice.s3': "Versehentlich getippt? Unten „Rückgängig“.", 'help.programs.title': "Programme", 'help.programs.line': "Ein Schritt pro Tag; danach öffnet sich der nächste.", 'help.programs.s1': "Wähle ein Programm und öffne Tag 1.", 'help.programs.s2': "Lies, mach die Übung, denk über die Abendfrage nach.", 'help.programs.s3': "Mit „Diesen Tag abschließen“ öffnet sich der nächste Tag.", 'help.coach.title': "Coach", 'help.coach.line': "Schreib, was dich bewegt; er antwortet mit stoischem Blick.", 'help.coach.s1': "Schreib oder tippe auf einen Vorschlag.", 'help.coach.s2': "Das Abzeichen oben zeigt deine verbleibenden Fragen.", 'help.coach.s3': "Der Coach ist eine KI, keine Therapie.", 'help.wisdom.title': "Weisheit", 'help.wisdom.line': "Wische über das Rad oder tippe auf einen Namen.", 'help.wisdom.s1': "Wähle Philosoph oder Stimmung.", 'help.wisdom.s2': "Wische über das Rad oder tippe auf einen Namen: die Liste wird gefiltert.", 'help.wisdom.s3': "♡ zum Merken, ↗ zum Teilen als schöne Karte.", 'help.journal.title': "Tagebuch", 'help.journal.line': "Ein paar Sätze zur Abendfrage; wird automatisch gespeichert.", 'help.journal.s1': "Schreib auf dem Praxis-Bildschirm zur Abendfrage.", 'help.journal.s2': "Was du schreibst, wird automatisch gespeichert; „Verlauf →“ öffnet ältere Einträge.", 'help.journal.s3': "Einstellungen → Deine Daten → „Tagebuch exportieren“.", 'tip.label': "Tipp", 'tip.gotIt': "Verstanden", 'tip.once': "Dieser Tipp erscheint nur einmal.", 'tip.home': "Tippe einmal auf die Blume: das Atmen beginnt. Zum Beenden erneut tippen.", 'tip.practice': "Kästchen tippen: erledigt. Zeile tippen: Übung lesen.", 'tip.wisdom': "Wische mit dem Finger über das Rad oder tippe auf einen Namen.", 'tip.programs': "Schließt du einen Tag ab, öffnet sich der nächste. „Wo du aufgehört hast“ auf dem Startbildschirm führt dich zum richtigen Tag.",
    'coach.thinkingA11y': "Der Coach denkt nach", 
    'journal.view': "Ansehen →", 'journal.rowHint': "Deine Tagebuch- und Programm-Reflexionen, nach Datum.",
    'font.title': "Schrift", 'size.title': "Textgröße", 'size.normal': "Normal", 'size.large': "Groß", 'font.klasik': "Klassisch", 'font.kitap': "Buch", 'font.yumusak': "Weich", 'font.klasikD': "Antik, wie in Stein gemeißelt", 'font.kitapD': "Für langes Lesen", 'font.yumusakD': "Rund, freundlich",
    'theme.title': "Erscheinungsbild", 'theme.auto': "Automatisch", 'theme.autoD': "Tagsüber Ägäis, abends Nachtblau", 'theme.ege': "Ägäis", 'theme.egeD': "Creme mit Meeresblau", 'theme.zeytin': "Olive", 'theme.zeytinD': "Creme mit Salbeigrün", 'theme.gece': "Nachtblau", 'theme.geceD': "Dunkelblau, schont die Augen", 'theme.classic': "Klassisch", 'theme.classicD': "Schwarz und Gold, das Original", 'theme.pickTitle': "Wähle deine Farben", 'theme.pickDesc': "Du kannst sie später in den Einstellungen ändern.",
    'wp.title': "Leben in Wochen", 'wp.subtitle': "Memento mori. Jeder Punkt ist eine Woche.", 'wp.rowHint': "Ein persönlicher Memento-mori-Hintergrund für deinen Sperrbildschirm.", 'wp.birth': "Geboren", 'wp.life': "Lebensdauer", 'wp.years': "{n} Jahre", 'wp.look': "Aussehen", 'wp.theme.gold': "Gold", 'wp.theme.marble': "Marmor", 'wp.theme.night': "Nacht", 'wp.theme.parch': "Pergament", 'wp.numbers': "Zahlen zeigen", 'wp.numbersHint': "Aus: Alter und Zahl bewusster Wochen bleiben verborgen – gut zum Teilen.", 'wp.sunday': "Jeden Sonntag erinnern", 'wp.sundayHint': "Sonntag 20:30: ein kurzer Wochenblick und die Erinnerung zum Erneuern.", 'wp.save': "Sichern", 'wp.share': "Teilen", 'wp.privacy': "Dein Geburtsdatum bleibt nur auf diesem Telefon; es wird nirgendwohin gesendet.", 'wp.caption': "Jeder Punkt eine Woche. Der leuchtende: diese Woche.", 'wp.saveHint': "Tippe im geöffneten Fenster auf „Bild sichern“. Öffne es dann in Fotos: Teilen → „Als Hintergrundbild“.", 'wp.downloaded': "Bild heruntergeladen. Wähle es in den Einstellungen deines Telefons → Hintergrundbild.", 'wp.failed': "Das Bild konnte nicht erstellt werden. Versuchst du es noch einmal?", 'wp.shareText': "Jeder Punkt eine Woche. ✦ Stoikos · https://stoikos.app", 'wp.denied': "Keine Mitteilungserlaubnis. Du kannst sie in den Einstellungen deines Telefons für Stoikos erlauben.", 'wp.months': "Januar,Februar,März,April,Mai,Juni,Juli,August,September,Oktober,November,Dezember", 'wp.prevMonth': "Vorheriger Monat", 'wp.nextMonth': "Nächster Monat", 'wp.prevYear': "Vorheriges Jahr", 'wp.nextYear': "Nächstes Jahr", 'wp.intent': "Es geht nicht um Angst, sondern um den Wert des Heute.", 'wp.stat': "{lived} / {total} Wochen", 'wp.statActive': " · {n} bewusst", 'wp.captionRing': "Punkte mit Ring: bewusst gelebte Wochen.",
    'tabs.home': 'Start', 'tabs.practice': 'Praxis', 'tabs.coach': 'Coach', 'tabs.wisdom': 'Weisheit', 'tabs.progress': 'Fortschritt',
    'unit.min': 'Min',

    'setup.tagline': 'Dein stoischer Lebensbegleiter',
    
    
    
    

    
    
    
    'home.quoteLabel': 'ZITAT DES TAGES',
    'home.streak': 'TÄGLICHE SERIE',
    'home.greetMorn': 'Guten Morgen, ein ruhiger Anfang.', 'home.greetEve': 'Guten Abend, werde etwas langsamer.',
    'home.resume': 'HIER GEHT ES WEITER', 'home.startJourney': 'BEGINNE EINE REISE', 'home.openStep': 'Heutigen Schritt öffnen →', 'home.startProgram': 'Starten →', 'home.moodLink': '{n} Zitate zu {theme} →', 'home.practiceShort': '{done}/{total} Übungen', 'home.coachShort': 'Schreib, was dich beschäftigt',
    'together.title': 'Gemeinsam atmen', 'together.soon': 'in {n} Min.', 'together.live': 'Jetzt', 'together.cardBody': 'Heute um 21 Uhr eine Minute gemeinsam mit allen.', 'together.cardLive': 'Gerade wird gemeinsam geatmet. Mach mit.', 'together.yesterday': 'Gestern waren {n} Menschen dabei.', 'together.remind': 'Erinnern', 'together.reminded': 'Erinnerung aktiv', 'together.join': 'Mitmachen', 'together.later': 'Heute nicht', 'together.tapStart': 'Zum Beginnen tippen', 'together.nowCount': 'Menschen atmen gerade mit dir', 'together.todayCount': 'Menschen haben heute Abend gemeinsam geatmet', 'together.alone': 'Jeden Abend um 21 Uhr, gemeinsam.', 'together.doneWith': 'Heute Abend hast du eine Minute gemeinsam mit {n} Menschen geatmet.', 'together.doneSolo': 'Du hast eine Minute geatmet.', 'together.evening': '{n}. Abend', 'together.again': 'Morgen um 21 Uhr wieder.', 'together.setTitle': 'Gemeinsam atmen', 'together.setHint': 'Jeden Abend um 20:58: zwei Minuten später eine Minute atmen mit allen.', 'together.lights': 'Jedes Licht ist ein Mensch, der gerade mit dir atmet.', 'together.offline': 'Die Zahl ist nicht erreichbar. Du kannst trotzdem atmen.',
    'stoa.welcome': 'Willkommen in der Stoa.', 'stoa.memberNo': 'Mitglied Nr.', 'stoa.founder': 'Gründungsmitglied', 'stoa.joined': 'Du bist einem Gespräch beigetreten, das vor 2.300 Jahren in einer Säulenhalle in Athen begann.', 'stoa.start': 'Beginnen', 'stoa.pulseMany': 'Heute in der Stoa: {n} Menschen haben geübt · aus {c} Ländern', 'stoa.pulseFew': 'Heute in der Stoa: Menschen aus {c} Ländern haben geübt', 'stoa.today': 'Heute in der Stoa', 'stoa.breath': 'haben geatmet', 'stoa.program': 'haben einen Programmtag beendet', 'stoa.journal': 'haben eine Reflexion geschrieben', 'stoa.early': 'Die Stoa entsteht gerade. Du gehörst zu den Ersten.', 'stoa.countriesN': 'aus {n} Ländern', 'stoa.more': 'und {n} weitere Länder', 'stoa.privacy': 'Wer was getan hat, wird nicht gespeichert; nur Summen.', 'stoa.weekTop': 'Beliebtestes Zitat dieser Woche', 'stoa.savedBy': '{n} Menschen haben dieses Zitat gespeichert', 'stoa.savedYou': 'Du und {n} weitere haben es gespeichert', 'stoa.memberRow': 'Deine Stoa-Mitgliedschaft', 'stoa.pulseA11y': 'Heute in der Stoa, Details',
    'home.continuity': 'KONTINUITÄT',
    'home.breathDone': 'Gut gemacht', 'home.breathTitle': 'Halte einen Moment inne', 
    

    'onb.intro': 'Antike Weisheit, die Ruhe von heute.', 'onb.langPrompt': 'Wähle deine Sprache',
    'practice.calmCount': 'Heute erledigt: {n}.', 'practice.foldDone': '{n}/{total} erledigt', 'practice.writing': 'Wird geschrieben…', 'practice.savedDevice': 'Auf deinem Gerät gespeichert', 'practice.sendCoach': 'An Coach senden', 'practice.sentCoach': 'An Coach gesendet', 'practice.sendRetry': 'Nicht gesendet · Erneut versuchen', 'practice.consentAsk': 'Soll dein Coach diese Reflexionen lesen, um dich besser kennenzulernen?', 'practice.consentYes': 'Ja, lesen lassen', 'practice.consentNo': 'Nein, auf meinem Gerät lassen', 'practice.consentOnce': 'Wir fragen nur einmal; du kannst es unter Einstellungen → Deine Daten ändern.', 'settings.journalCoach': 'Coach darf mein Tagebuch lesen',
    'onb.next': 'Weiter', 'onb.begin': 'Beginnen', 'onb.skip': 'Überspringen',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Intro überspringen", 'intro.todayDay': "{title} · Tag {n} · 1 Min.", 'intro.todayTomorrow': "Heute ist gelebt. Tag {n} öffnet sich morgen.",
    'fb.hold': "Gedrückt halten und einatmen", 'fb.inhale': "Einatmen…", 'fb.release': "Jetzt loslassen und langsam ausatmen",
    'fb.exhale': "Langsam ausatmen…", 'fb.idle': "Leg deinen Finger auf den Kreis", 'fb.short': "Etwas länger halten",
    'fb.together': "Machen wir es zusammen", 'fb.question': "Was liegt heute als Einziges in deiner Hand?", 'fb.questionSub': "Du musst es nicht aufschreiben. Behalte es im Kopf.",
    'fb.continue': "Weiter", 'fb.skip': "Vorerst überspringen", 'fb.a11y': "Atemkreis",
    'fb.a11yHint': "Tippe, um gemeinsam einen Atemzug zu nehmen",
    'onb.p1t': 'Tägliche Praxis', 'onb.p1d': 'Morgenvorsatz, Abendreflexion. Kurze Übungen, Notizen im Tagebuch, dein Fortschritt im Blick.',
    'onb.p2t': 'Stoischer Coach', 'onb.p2d': "Schreib, was dich bewegt; ein KI-Coach, der wie die Stoiker denkt, hört dir ohne Urteil zu. Ein paar Fragen kostenlos, unbegrenzt mit Plus.",
    'onb.p3t': 'Weisheit & Atem', 'onb.p3d': '164 Zitate (nach Philosoph oder Stimmung), 12 Begriffe und eine Atemblume, die sich mit einem Tippen öffnet — halte inne.',
    'onb.p4t': 'Sanfte Erinnerungen', 'onb.remind': 'Erinnerungen aktivieren', 'onb.remindOn': '✓ An',
    'home.breathHold': "Halten", 'breath.rhythm': "Atemrhythmus", 'breath.calm': "Ruhig", 'breath.sleep': "Zum Schlafen", 'breath.box': "Box", 'breath.calmD': "Ein 4,5 · aus 4,5", 'breath.sleepD': "Ein 4 · halten 7 · aus 8", 'breath.boxD': "Ein 4 · halten 4 · aus 4 · halten 4", 'home.breathTap': 'Zum Starten tippen', 'home.breathStop': 'Zum Beenden tippen', 'home.breathCount': '{n} Atemzüge', 'home.breathMin': '{n} Min', 'home.breathNoLimit': 'Ohne Limit', 'home.breathIn': 'Einatmen', 'home.breathOut': 'Ausatmen',

    'practice.allDone': '✦ Alle Übungen abgeschlossen — gut gemacht!',
    'practice.calmTitle': 'Beginne den Tag mit Absicht.',
    'practice.calmTitleEve': 'Schließe den Tag in Ruhe ab.',
    'practice.readMore': 'Weiterlesen →', 'practice.closeSub': 'Du musst nicht alles heute schaffen.',
    'practice.morningTag': 'MORGEN', 'practice.morningTitle': 'In den Tag starten',
    'practice.eveningTag': 'ABEND', 'practice.eveningTitle': 'Den Tag abschließen',
    'practice.yesterdayTag': 'GESTERN HAST DU GESCHRIEBEN', 'practice.yesterdayAsk': 'Wie ist es heute?', 'health.title': 'In {app} eintragen', 'health.hint': 'Trägt Atemübungen über einer Minute als Achtsamkeitsminuten in {app} ein. Nur schreiben: Keine deiner Gesundheitsdaten wird gelesen.', 'health.askBody': 'Sollen diese Atemminuten auch als Achtsamkeitsminuten in {app} eingetragen werden? Wir schreiben nur, wir lesen nie deine Gesundheitsdaten.', 'health.allow': 'Ja, eintragen', 'health.notNow': 'Jetzt nicht', 'health.denied': 'Kein Zugriff auf {app}. Du kannst ihn in den Einstellungen deines Telefons erlauben.', 'practice.journalTag': 'TÄGLICHE REFLEXION', 'practice.journalHistory': 'Verlauf →', 'practice.journalConsentNote': 'Aktiv: Eine Notiz geht nur an den KI-Coach-Dienst (Ausland), wenn du „An Coach senden“ tippst. Inaktiv: Sie bleibt nur auf deinem Gerät.', 'journal.monthStats': 'Schreibtage: {d} · Wörter: {w}', 'journal.topWords': 'Häufigste Wörter', 'journal.title': 'Deine Reflexionen', 'journal.subtitle': 'Notizen, die du dir an früheren Tagen hinterlassen hast.', 'journal.empty': 'Noch keine Reflexionen. Hinterlasse eine Notiz im Übungsbereich.',
    'practice.journalPlaceholder': 'Schreibe hier deine heutigen Gedanken...',
    'practice.conceptTag': 'BEGRIFF DES TAGES',
    'practice.segToday': "Heute", 'practice.segPrograms': "Programme", 'practice.programsIntro': "Siebentägige Wege: jeden Tag eine Lektüre, eine Übung und eine Abendfrage.", 'practice.allJourneys': "Alle Wege · {n}", 'practice.tracesLink': "Spuren {n} / {total} →", 'sieve.focusHint': "Tippe eines an: Es wird dein Schritt für heute.", 'sieve.focusTag': "Schritt für heute", 'sieve.focusSet': "Er wartet in der Praxis auf dich. Fang heute damit an.", 'practice.focusTitle': "Schritt für heute", 'practice.focusFrom': "Aus dem Kontrollsieb", 'practice.focusDone': "Erledigt", 'practice.focusRemove': "Entfernen", 
    'practice.toastDone': "{name} erledigt",
    'practice.toastUndone': "{name}: Haken entfernt",
    'practice.undoShort': "Rückgängig",
    'practice.doneToday': "Heute erledigt",
    'practice.unmark': "Haken entfernen",
    'practice.markA11y': "{name}, als erledigt markieren",
    'practice.openA11y': "{name}, Übung öffnen",
    'practice.close': "Schließen",
    'practice.complete': '✓ Als erledigt markieren',
    

    'coach.title': 'Stoischer Coach', 'coach.active': 'Für dich da', 'coach.subtitle': 'Mit der Weisheit Epiktets, ohne Eile',
    'coach.newChat': 'Neues Gespräch', 'coach.send': 'Senden',
    'coach.topics': 'WIR KÖNNTEN AUCH DARÜBER SPRECHEN', 'coach.inputLabel': 'SCHREIB, WAS DICH BEWEGT', 'coach.placeholder': 'Keine Eile, wenn du bereit bist…',
    'coach.connError': 'Es ist ein Verbindungsfehler aufgetreten. Bitte versuche es erneut.',
    'coach.weekLeft': 'Diese Woche noch {n} Fragen', 'coach.weekLast': 'Letzte Frage diese Woche', 'coach.resetsOn': 'Neu am {day}', 'coach.lastWarning': 'Letzte Frage diese Woche — am {day} geht es weiter.', 'coach.weekEndedTitle': 'Du hast die {n} Fragen dieser Woche genutzt.', 'coach.weekEndedBody': 'Am {day} geht es weiter. Dein Coach erinnert sich an euer Gespräch; ihr macht dort weiter, wo ihr aufgehört habt.', 'coach.plusCta': 'Unbegrenzt sprechen · Plus 14 Tage kostenlos testen', 'coach.whileWaiting': 'IN DER ZWISCHENZEIT', 'coach.writeReflection': 'Reflexion schreiben', 'coach.continueProgram': 'Programm fortsetzen',
    'sieve.entryTitle': "Kopf voller Gedanken?", 'sieve.entrySub': "Das Kontrollsieb · 30 Sekunden", 'sieve.name': "Das Kontrollsieb", 'sieve.step': "{n} / 3", 'sieve.close': "Schließen", 'sieve.writeTitle': "Was beschäftigt dich?", 'sieve.writeBody': "Schreib es kurz. Höchstens fünf Dinge. Was du hier schreibst, verlässt dein Handy nicht.", 'sieve.inputLabel': "Etwas, das dich beschäftigt", 'sieve.placeholder': "z. B. das Meeting morgen", 'sieve.add': "Hinzufügen", 'sieve.remove': "Entfernen", 'sieve.emptyHint': "Weißt du nicht, was du schreiben sollst? Eine Aufgabe für morgen, was jemand denkt, eine Rechnung … Schreib, was zuerst kommt.", 'sieve.examples': "Mit Beispielen testen →", 'sieve.examplesList': "Wie das Meeting morgen ausgeht|Was andere über mich denken|Meine Präsentation vorbereiten|Die steigende Miete", 'sieve.count': "{n} / 5", 'sieve.toSort': "Jetzt sieben", 'sieve.sortTitle': "Was davon liegt bei dir?", 'sieve.sortBody': "Tippe auf einen Stein und wähle seinen Platz. Oder zieh ihn in ein Feld unten.", 'sieve.mine': "Bei mir", 'sieve.notMine': "Nicht bei mir", 'sieve.zoneIn': "Liegt bei mir", 'sieve.zoneOut': "Liegt nicht bei mir", 'sieve.zoneInHint': "Was du tun kannst, bleibt hier.", 'sieve.zoneOutHint': "Was du loslässt, löst sich hier auf.", 'sieve.released': "Losgelassen: {n}", 'sieve.more': "+{n} weitere", 'sieve.emptyField': "Das Sieb ist leer.", 'sieve.clearTitle': "Du hast es losgelassen.", 'sieve.clearSub': "Konzentrier dich jetzt nur darauf.", 'sieve.clearNone': "Heute liegt nur eines bei dir: loslassen.", 'sieve.coach': "Mit dem Coach besprechen", 'sieve.coachNote': "Ausgewählt: {n}. Sie landen im Eingabefeld des Coachs; ob du sendest, entscheidest du.", 'sieve.coachDraft': "Ich komme vom Kontrollsieb. Was bei mir liegt: {list}. Wie kann ich mich darauf konzentrieren?", 'sieve.save': "In meinen Reflexionen speichern", 'sieve.saved': "Zu deinen Reflexionen hinzugefügt", 'sieve.again': "Noch einmal sieben", 'sieve.done': "Fertig", 'sieve.jLet': "Was ich losgelassen habe", 'sieve.stoneHint': "Tippen, dann Platz wählen", 'sieve.letTitle': "Was du losgelassen hast", 'sieve.letHint': "Fällt dir das Loslassen schwer? Markiere es, dann geht es auch an den Coach.", 'sieve.coachDraftLet': "Ich komme vom Kontrollsieb. Was ich schwer loslassen kann: {let}. Wie kann ich das loslassen?", 'sieve.coachDraftBoth': "Ich komme vom Kontrollsieb. Was bei mir liegt: {list}. Was ich schwer loslassen kann: {let}. Wie gehe ich damit um?", 'tip.sieve': "Schreib kurz auf, was dich beschäftigt. Dann für jeden Punkt eine Frage: Liegt es bei dir?", 'tip.sieveSort': "Tippe auf einen Stein und wähle „Bei mir“ oder „Nicht bei mir“. Oder zieh ihn in ein Feld unten.", 'tip.coach': "Schreib hier, was dich beschäftigt, oder wähle oben ein Thema. Der Coach erinnert sich an eure Gespräche.", 'tip.progress': "Atmen, eine Übung oder eine Reflexion: Jedes zählt für deinen Tag. Die Einstellungen findest du oben rechts unter ⚙.",
    'coach.remaining': 'Noch {n} kostenlose Fragen', 'coach.quotaEnded': 'Kostenlose Fragen aufgebraucht',
    'coach.disclaimer': "Der Coach ist eine KI. Um Antworten zu erzeugen, werden deine Nachrichten über unseren Server an Anthropic (Claude) gesendet. Er ist keine Therapie; im Notfall wähle den örtlichen Notruf.",
    'coach.resetTitle': "Chat löschen?", 'coach.resetMsg': "Das Gespräch auf diesem Bildschirm wird gelöscht. Was der Coach über dich weiß, löschst du separat unter Einstellungen → Coach-Gedächtnis zurücksetzen.",
    'coach.tooFast': 'Du gehst schnell voran. Nimm dir einen Moment — lass die Worte wirken.',
    'coach.dailyLimit': 'Du hast das heutige Limit erreicht. Morgen bin ich wieder da.',
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'UM TIEFER ZU GEHEN',
    'paywall.price': '$6,99 / Monat',
    'paywall.frequency': '14 Tage gratis, danach monatlich',
    'paywall.frequencyAnnual': '14 Tage gratis, danach jährlich',
    'paywall.planMonthly': 'Monatlich',
    'paywall.planAnnual': 'Jährlich',
    'paywall.priceAnnual': '$49,99 / Jahr',
    'paywall.perMonth': '$4,17 / Monat',
    'paywall.save': '40% sparen',
    'paywall.body': 'Dieser Bereich öffnet sich mit Stoikos Plus.',
    'paywall.f1': 'Der stoische Coach — ein fortlaufendes Gespräch, das sich an dich erinnert',
    'paywall.f2': 'Alle Programme — geführte mehrtägige Wege',
    'paywall.f3': 'Vertonte Lesungen der Konzepte',
    'paywall.f4': "Jeden Monat ein neues Programm",
    'paywall.stillFree': 'Zitate, Konzepte, Philosophen, Atmung und die tägliche Praxis bleiben immer kostenlos.',
    'paywall.termsNote': 'Mit dem Start der Testphase akzeptiere ich die Datenschutzerklärung und Nutzungsbedingungen.',
    'paywall.cta': 'GRATIS TESTEN',
    'paywall.soon': 'DEMNÄCHST',
    'paywall.close': 'Jetzt nicht',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Mit Plus freischalten',

    'wisdom.title': 'Antike Lehren, das Leben von heute.', 
    'wisdom.tabQuotes': 'Zitate', 'wisdom.tabConcepts': 'Begriffe', 'wisdom.tabPhilosophers': 'Philosophen', 'wisdom.philoContribution': 'Beitrag zur Stoa', 'wisdom.all': 'Alle',
    'wisdom.more': 'Mehr lesen →', 'wisdom.exampleLabel': 'BEISPIEL', 'wisdom.practiceLabel': 'PRAXISBEZUG', 'wisdom.close': 'Schließen',

    'settings.title': 'Einstellungen', 'settings.subtitle': 'Verwalte hier deine Einstellungen.', 'progress.title': 'Dein Weg wächst still.', 'progress.subtitle': 'Zahlen sind kein Wettlauf — nur die Spur des Weges, den du gingst.',
    'progress.streak': 'TAGE IN FOLGE', 'progress.streakUnit': 'Tage',
    'progress.thisWeek': 'DIESE WOCHE', 
    'progress.totalMoments': 'MOMENTE GESAMT',
    'trace.title': 'Spuren', 'trace.sub': 'Eine Münze für jedes Programm, das du abschließt.', 'trace.tag': 'Gegangener Weg', 'trace.lockedTag': 'Noch nicht gegangen', 'trace.soonTag': 'Bald', 'trace.coinTitle': 'Münze: {name}', 'trace.walked': 'Diesen Weg bist du am {date} gegangen.', 'trace.walkedNoDate': 'Diesen Weg bist du gegangen.', 'trace.lockedBody': 'Diese Münze gehört dir am siebten Tag von „{name}“.', 'trace.soonBody': 'Dieses Programm öffnet bald. Sein Platz wartet hier auf dich.', 'trace.goProgram': 'Zum Programm →', 'trace.viewProgram': 'Programm erneut ansehen', 'trace.close': 'Schließen', 'trace.sealTag': 'Siebter Tag geschafft', 'trace.added': 'Zu deinen Spuren hinzugefügt · {date}', 'trace.continue': 'Weiter', 'trace.next': 'Weiter: {name} →', 'trace.reflectFirst': 'Erst über diese Woche schreiben', 'trace.seeAll': 'Meine Spuren ansehen', 'trace.replayA11y': 'Siegel erneut abspielen', 'trace.earnedA11y': '{name}, erhalten', 'trace.lockedA11y': '{name}, noch nicht gegangen', 'trace.soonA11y': '{name}, bald', 'trace.m.control': 'Das Steuer. Das Meer wählst du nicht; das Steuer hältst du.', 'trace.m.calm': 'Die Lampe. Draußen weht der Wind; die Flamme innen bleibt ruhig.', 'trace.m.anger': 'Der gespannte Bogen. Der Pfeil wartet; der Aufschub liegt bei dir.', 'trace.m.regard': 'Die Maske. Spiel deine Rolle; Beifall ist Sache des Publikums.', 'trace.m.time': 'Die Sonnenuhr. Der Schatten wandert; heute kommt nur einmal.', 'trace.m.grief': 'Zweig und Blatt. Das Blatt fällt; der Zweig erinnert sich.', 'trace.m.enough': 'Die Ähre. Eine Ähre, ein Brot. Genug.', 'trace.m.work': 'Wabe und Biene. Die Biene tut ihre Arbeit und will keinen Beifall.', 'trace.m.patience': 'Die Feige. Eine Feige reift nicht in einer Stunde.', 'trace.m.criticism': 'Der Amboss. Der Hammer schlägt; der Amboss bleibt.', 'trace.m.mortality': 'Der Mohn. Er lebt kurz; darum ist er so rot.', 'trace.m.uncertainty': 'Der Kompass. Den Weg kennst du nicht; die Richtung hältst du.', 'trace.m.people': 'Die Brücke. Die Ufer bleiben getrennt; was sie verbindet, baust du.', 'trace.m.body': 'Das Eichenblatt. Der Ast, der jeden Tag ein wenig dem Wind standhält, bricht im Sturm nicht.', 'trace.m.newstart': 'Die aufgehende Sonne. Sie geht jeden Morgen neu auf; sie wartet nicht auf den Januar.', 'trace.share': "Jemandem empfehlen", 'trace.shareHint': "Teilt die Karte dieser Münze mit jemandem", 'trace.shareTag': "Diesen Weg bin ich gegangen", 'trace.shareInvite': "Vielleicht tut er dir auch gut.", 'trace.shareMsg': "Ich habe das siebentägige Programm „{name}“ in Stoikos abgeschlossen. Vielleicht tut es dir auch gut: https://stoikos.app", 'trace.shareNote': "Nur diese Karte wird geteilt. Was du geschrieben hast, bleibt auf deinem Handy.", 'trace.shareBtn': "Teilen", 'trace.shareBack': "Zurück",
    'progress.reflectionSub': 'Auch leere Tage gehören zum Weg. Heute bist du zurückgekehrt — das genügt.',
    'progress.emptyTitle': "Hier wird dein Weg Spuren hinterlassen.", 'progress.emptyBody': "Beende eine Atemsitzung oder eine kurze Übung, und sie erscheint hier: wie viele Tage in Folge, deine Woche und wozu du am häufigsten zurückkehrst. Alles bleibt auf diesem Gerät.",
    'progress.emptyBreath': "Eine Minute atmen", 'progress.emptyPractice': "Übung wählen",
    
    'progress.last7': 'LETZTE 7 TAGE', 'progress.exBreakdown': 'ÜBUNGSVERTEILUNG', 'progress.breathRow': 'Atmung',
    'progress.motivQuote': 'Es kommt nicht darauf an, wie lange du lebst, sondern wie gut.',
    'progress.motivAuthor': '— Seneca',
    
    'progress.cancel': 'Abbrechen', 'progress.reset': 'Zurücksetzen',
    'progress.langLabel': 'Sprache',
    
    
    
    
    
    'notify.title': 'Sanfte Erinnerungen',
    'notify.webOnly': 'Erinnerungen funktionieren in der mobilen App. Browser können keine geplanten Benachrichtigungen senden.',
    'notify.hint': "Ein sanfter Anstoß am Morgen und am Abend. Die Uhrzeiten wählst du.",
    
    'notify.denied': 'Benachrichtigungserlaubnis verweigert. Du kannst sie in den Einstellungen aktivieren.',
    'programs.title': 'Programme',
    'programs.subtitle': 'Mehrtägige stoische Reisen',
    
    'programs.day': 'Tag',
    'programs.dayOf': 'Tag {n}/{total}',
    'programs.progress': '{done}/{total} Tage',
    'programs.start': 'Starten',
    'programs.continue': 'Fortsetzen',
    'programs.review': 'Ansehen',
    'programs.complete': '✓ Diesen Tag abschließen',
    'programs.undo': '↩ Rückgängig',
    'programs.done': 'Abgeschlossen', 'programs.opensTomorrow': "Öffnet morgen", 'programs.tomorrowNote': "Öffnet morgen. Gib der heutigen Übung Zeit, gelebt zu werden.",
    'programs.finished': '✦ Du hast diese Reise abgeschlossen!',
    'programs.reflectPrompt': 'Was hat sich diese Woche in dir verändert?',
    'programs.reflectHint': 'Überspring es ruhig — es ist nicht nötig.',
    'programs.reflectPlaceholder': 'Ein paar Sätze genügen…',
    'programs.reflectNote': 'Bleibt nur auf deinem Gerät.',
    'programs.reflectSave': 'Ins Tagebuch speichern',
    'programs.reflectSkip': 'Vorerst überspringen',
    'programs.reflectSaved': '✓ In deine Rückblicke geschrieben',
    'programs.journalHeader': '{program} — Abschlussrückblick',
    'programs.nextUp': 'Als Nächstes',
    'programs.allDone': 'Du hast alle Reisen abgeschlossen.',
    'programs.allDoneBody': "Jeden Monat kommt ein neues Programm. Bis dahin geht die eigentliche Übung weiter: kleine Dinge, jeden Tag wiederholt. Eine abgeschlossene Reise noch einmal zu gehen, ist auch ein Weg.", 'programs.soonTag': "Demnächst", 'programs.soonOn': "Ab {date} verfügbar", 'programs.monthly': "Jeden Monat ein neues Programm", 'programs.newTag': "Neu",
    'programs.toPractice': 'Zur täglichen Übung',
    'programs.restart': '↻ Diese Reise neu beginnen',
    'programs.restartConfirm': 'Sicher? Noch einmal tippen — dein Fortschritt wird zurückgesetzt.',
    'about.terms': 'Nutzungsbedingungen', 'about.manageSub': 'Abo verwalten', 'data.backup': "Sicherung speichern", 'data.restore': "Aus Sicherung wiederherstellen", 'data.backupNote': "Die Sicherung speichert dein Tagebuch als eine Datei (Dateien, iCloud Drive, E-Mail…). Auf einem neuen Handy oder nach einer Neuinstallation wählst du diese Datei, um es zurückzuholen. Nichts Geschriebenes wird gelöscht; Einträge vom selben Tag werden angehängt.", 'data.backupFailed': "Die Sicherung konnte nicht gespeichert werden. Versuche es erneut.", 'data.restoreDone': "Reflexionen von {n} Tagen wiederhergestellt.", 'data.restoreNothing': "Alle Reflexionen dieser Sicherung sind schon in deinem Tagebuch.", 'data.restoreFailed': "Diese Datei ist keine Stoikos-Sicherung oder konnte nicht gelesen werden. Es wurde nichts geändert.", 'data.deleteAll': 'Alle meine Daten löschen', 'data.export': "Tagebuch exportieren", 'data.exportTitle': "Stoikos — Meine Reflexionen", 'data.exportEmpty': "Es gibt noch keine Reflexionen zum Exportieren. Was du im Tagebuch auf dem Praxis-Bildschirm schreibst, sammelt sich hier.", 'data.deleteAllMsg': 'Dein Tagebuch, dein Fortschritt, deine Favoriten und Einstellungen auf diesem Gerät sowie das Coach-Gedächtnis auf dem Server werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden. Dein Abo bleibt bestehen.', 'data.deleteAllDone': 'Alle deine Daten wurden gelöscht.', 'data.deleteAllFailed': 'Löschen fehlgeschlagen: Prüfe deine Verbindung und versuche es erneut. Es wurde nichts gelöscht.',
    'programs.todayPractice': 'Übung für heute', 'programs.eveningAsk': 'Frage für den Abend',
    'home.allPrograms': 'Alle Programme →',
    'memory.resetBtn': 'Coach-Gedächtnis zurücksetzen', 'onboarding.replayBtn': 'Einführung erneut zeigen',
    'memory.resetTitle': 'Gedächtnis zurücksetzen',
    'memory.resetMsg': 'Alles, was der Coach über dich weiß, wird gelöscht.',
    'memory.resetDone': 'Das Gedächtnis des Coaches wurde gelöscht. Er beginnt von vorn.',
    'memory.resetFailed': 'Löschen fehlgeschlagen — prüfe deine Verbindung und versuche es erneut.',
    'share.button': 'Teilen',
    'wisdom.favorites': 'Favoriten',
    'a11y.favAdd': "Zu Favoriten hinzufügen", 'a11y.favRemove': "Aus Favoriten entfernen", 'a11y.share': "Teilen",
    'a11y.wheel': "Filter: {v}. Zum Ändern nach oben oder unten wischen.",
    'wisdom.attribution': 'Die Zitate sind vereinfachte Adaptionen, inspiriert von antiken stoischen Quellen.',
    'mood.title': 'Was beschäftigt dich heute?', 'mood.hint': 'Tippen und wählen', 'wisdom.segAuthor': 'Philosoph', 'wisdom.segMood': 'Stimmung', 'wisdom.countLabel': 'Zitate', 'wisdom.empty': 'Keine Zitate für diese Auswahl.', 'wisdom.emptyFav': 'Noch keine Favoriten. Tippe auf das Herz eines Zitats.',
    'mood.kaygi': 'Angst', 'mood.ofke': 'Wut', 'mood.yas': 'Trauer', 'mood.kabul': 'Annahme', 'mood.kontrol': 'Kontrolle',
    'mood.ic-huzur': 'Ruhe', 'mood.cesaret': 'Mut', 'mood.sukran': 'Dankbarkeit', 'mood.sadelik': 'Einfachheit',
    'mood.rowDesc': 'Stoische Zitate nach deinem Gefühl',
    'about.section': 'SUPPORT & ÜBER', 'settings.dataSection': 'DEINE DATEN', 'settings.secLook': 'SPRACHE & DARSTELLUNG', 'settings.secRemind': 'ERINNERUNGEN', 'settings.secExplore': 'ENTDECKEN', 'settings.localDataNote': "Dein Tagebuch, dein Fortschritt und deine Favoriten werden nur auf diesem Gerät gespeichert und nicht auf unseren Servern gesichert. Wenn du die App löschst, werden auch sie gelöscht. Dein Abo ist an dein Apple- oder Google-Konto gebunden und lässt sich wiederherstellen.", 'about.share': 'App teilen', 'about.rate': 'Bewerten',
    'about.instagram': 'Auf Instagram folgen', 'about.support': 'Support & Kontakt', 'about.privacy': 'Datenschutz', 'about.about': 'Über', 'about.version': 'Version',
    'about.shareMsg': 'Stoikos — Dein stoischer Lebensbegleiter. Antike Weisheit, die Ruhe von heute:',
    'about.supportSubject': 'Stoikos — Support',
    'about.desc': 'Stoikos bringt die praktische Weisheit der stoischen Philosophie in deinen Alltag: tägliche Praxis, 164 Zitate, 12 Begriffe, eine Atemübung und einen KI-Coach.',
    'ch.cardName': 'Herausforderung', 'ch.cardDesc': 'Schreibe & wähle eigene stoische Maximen',
    'ch.title': 'Herausforderung', 'ch.subtitle': 'Stoische Maximen der Community',
    'ch.top': 'Beliebteste', 'ch.new': 'Neu', 'ch.write': '+ Schreiben',
    'ch.empty': 'Noch keine Maximen. Sei der Erste!',
    'ch.writeTitle': 'Schreibe deine stoische Maxime', 'ch.placeholder': 'Deine eigene Maxime...',
    'ch.authorPlaceholder': 'Name (optional)', 'ch.submit': 'Senden', 
    'ch.pending': '✓ Erhalten! Erscheint nach Freigabe.',
    'ch.rejected': 'Nicht freigegeben:', 'ch.anon': 'Ein Stoiker',
    'ch.hint': 'Beliebteste Maximen steigen nach oben. Top 10 teilbar, Top 3 gewinnen Preise!',
    'ch.approve': 'Freigeben', 'ch.reject': 'Ablehnen', 'ch.adminTitle': 'Freigabe-Warteschlange', 'ch.adminEmpty': 'Keine ausstehenden Maximen.',
    'admin.title': '🛠️ Admin', 'admin.hint': 'Admin-Passwort für die Freigabe (nur Eigentümer).',
    'admin.placeholder': 'Admin-Passwort', 'admin.open': 'Freigabe öffnen',
  },

  // ════════════ РУССКИЙ ════════════
  ru: {
    'notify.morning': "Утро", 'notify.evening': "Вечер", 'notify.earlier': "раньше", 'notify.later': "позже",
    'help.title': "Как пользоваться", 'help.subtitle': "Коснись карточки, чтобы увидеть, как это работает.", 'help.saved': "✓ Сохранено", 'help.breath.title': "Цветок дыхания", 'help.breath.line': "Одно касание — начать, ещё одно — закончить.", 'help.breath.s1': "Коснись цветка: сеанс начнётся.", 'help.breath.s2': "Вдыхай, когда цветок раскрывается, выдыхай, когда закрывается.", 'help.breath.s3': "Выбери длительность ниже: 1, 3, 5 мин или ∞. Чтобы закончить, коснись снова.", 'help.practice.title': "Ежедневная практика", 'help.practice.line': "Квадратик отмечает, строка объясняет.", 'help.practice.s1': "Коснись квадратика: упражнение выполнено.", 'help.practice.s2': "Коснись строки: прочитай упражнение.", 'help.practice.s3': "Коснулся(ась) по ошибке? Внизу — «Отменить».", 'help.programs.title': "Программы", 'help.programs.line': "Шаг в день; следующий день откроется потом.", 'help.programs.s1': "Выбери программу и открой день 1.", 'help.programs.s2': "Прочитай текст, выполни практику, обдумай вечерний вопрос.", 'help.programs.s3': "Нажми «Завершить день» — откроется следующий.", 'help.coach.title': "Коуч", 'help.coach.line': "Напиши, что на душе; он ответит со стоической точки зрения.", 'help.coach.s1': "Напиши или коснись одной из подсказок.", 'help.coach.s2': "Значок в заголовке показывает, сколько вопросов осталось.", 'help.coach.s3': "Коуч — это ИИ, а не терапия.", 'help.wisdom.title': "Мудрость", 'help.wisdom.line': "Прокрути колесо или коснись имени.", 'help.wisdom.s1': "Выбери «Философ» или «Настроение».", 'help.wisdom.s2': "Прокрути колесо или коснись имени — список отфильтруется.", 'help.wisdom.s3': "♡ — сохранить, ↗ — поделиться красивой карточкой.", 'help.journal.title': "Дневник", 'help.journal.line': "Пара фраз на вечерний вопрос; сохраняется само.", 'help.journal.s1': "Ответь на вечерний вопрос на экране «Практика».", 'help.journal.s2': "Написанное сохраняется само; «История →» открывает прежние записи.", 'help.journal.s3': "Настройки → Твои данные → «Экспортировать дневник».", 'tip.label': "Подсказка", 'tip.gotIt': "Понятно", 'tip.once': "Эта подсказка показывается только один раз.", 'tip.home': "Коснись цветка один раз — дыхание начнётся. Чтобы закончить, коснись снова.", 'tip.practice': "Квадратик — выполнено. Строка — прочитать упражнение.", 'tip.wisdom': "Прокрути колесо пальцем или коснись имени.", 'tip.programs': "Заверши день — откроется следующий. «Где ты остановился(ась)» на главном экране приведёт к нужному дню.",
    'coach.thinkingA11y': "Коуч думает", 
    'journal.view': "Открыть →", 'journal.rowHint': "Твои дневниковые записи и итоги программ, по датам.",
    'font.title': "Шрифт", 'size.title': "Размер текста", 'size.normal': "Обычный", 'size.large': "Крупный", 'font.klasik': "Классика", 'font.kitap': "Книга", 'font.yumusak': "Мягкий", 'font.klasikD': "Античный, как резьба по камню", 'font.kitapD': "Для долгого чтения", 'font.yumusakD': "Округлый, дружелюбный",
    'theme.title': "Оформление", 'theme.auto': "Автоматически", 'theme.autoD': "Днём «Эгейское», вечером «Ночная синева»", 'theme.ege': "Эгейское", 'theme.egeD': "Кремовый фон, морская синева", 'theme.zeytin': "Олива", 'theme.zeytinD': "Кремовый фон, шалфей", 'theme.gece': "Ночная синева", 'theme.geceD': "Тёмно-синяя, бережёт глаза", 'theme.classic': "Классика", 'theme.classicD': "Чёрный и золото, оригинал", 'theme.pickTitle': "Выбери цвета", 'theme.pickDesc': "Потом это можно изменить в Настройках.",
    'wp.title': "Жизнь в неделях", 'wp.subtitle': "Memento mori. Каждая точка — неделя.", 'wp.rowHint': "Личные обои memento mori для экрана блокировки.", 'wp.birth': "Рождение", 'wp.life': "Жизнь", 'wp.years': "{n} лет", 'wp.look': "Вид", 'wp.theme.gold': "Золото", 'wp.theme.marble': "Мрамор", 'wp.theme.night': "Ночь", 'wp.theme.parch': "Пергамент", 'wp.numbers': "Показывать числа", 'wp.numbersHint': "Если выключено, возраст и число осознанных недель не видны — удобно делиться.", 'wp.sunday': "Напоминать по воскресеньям", 'wp.sundayHint': "В воскресенье в 20:30 — короткий итог недели и напоминание обновить.", 'wp.save': "Сохранить", 'wp.share': "Поделиться", 'wp.privacy': "Дата рождения остаётся только на этом телефоне и никуда не отправляется.", 'wp.caption': "Каждая точка — неделя. Светится — эта неделя.", 'wp.saveHint': "В открывшемся окне нажми «Сохранить изображение». Затем открой его в «Фото»: Поделиться → «Сделать обоями».", 'wp.downloaded': "Изображение скачано. Выбери его в настройках телефона → Обои.", 'wp.failed': "Не удалось подготовить изображение. Попробуешь ещё раз?", 'wp.shareText': "Каждая точка — неделя. ✦ Stoikos · https://stoikos.app", 'wp.denied': "Разрешение на уведомления не дано. Его можно включить для Stoikos в настройках телефона.", 'wp.months': "Январь,Февраль,Март,Апрель,Май,Июнь,Июль,Август,Сентябрь,Октябрь,Ноябрь,Декабрь", 'wp.prevMonth': "Предыдущий месяц", 'wp.nextMonth': "Следующий месяц", 'wp.prevYear': "Предыдущий год", 'wp.nextYear': "Следующий год", 'wp.intent': "Цель не напугать, а увидеть ценность сегодняшнего дня.", 'wp.stat': "{lived} / {total} недель", 'wp.statActive': " · {n} осознанных", 'wp.captionRing': "Точки с кольцом — недели, прожитые осознанно.",
    'tabs.home': 'Главная', 'tabs.practice': 'Практика', 'tabs.coach': 'Коуч', 'tabs.wisdom': 'Мудрость', 'tabs.progress': 'Прогресс',
    'unit.min': 'мин',

    'setup.tagline': 'Ваш стоический путеводитель',
    
    
    
    

    
    
    
    'home.quoteLabel': 'ЦИТАТА ДНЯ',
    'home.streak': 'ЕЖЕДНЕВНАЯ СЕРИЯ',
    'home.greetMorn': 'Доброе утро, спокойное начало.', 'home.greetEve': 'Добрый вечер, немного замедлись.',
    'together.title': 'Дышим вместе', 'together.soon': 'через {n} мин', 'together.live': 'Сейчас', 'together.cardBody': 'Сегодня в 21:00 — одна минута вместе со всеми.', 'together.cardLive': 'Прямо сейчас дышат вместе. Присоединяйся.', 'together.yesterday': 'Вчера присоединились: {n}.', 'together.remind': 'Напомнить', 'together.reminded': 'Напоминание включено', 'together.join': 'Присоединиться', 'together.later': 'Не сегодня', 'together.tapStart': 'Нажми, чтобы начать', 'together.nowCount': 'человек сейчас дышат с тобой', 'together.todayCount': 'человек дышали вместе этим вечером', 'together.alone': 'Каждый вечер в 21:00, вместе.', 'together.doneWith': 'Этим вечером ты дышал(а) минуту вместе с другими: {n}.', 'together.doneSolo': 'Ты дышал(а) одну минуту.', 'together.evening': 'Вечер {n}', 'together.again': 'Завтра в 21:00 снова.', 'together.setTitle': 'Дышим вместе', 'together.setHint': 'Каждый вечер в 20:58: через две минуты — минута дыхания со всеми.', 'together.lights': 'Каждый огонёк — человек, который сейчас дышит с тобой.', 'together.offline': 'Не удалось получить число. Дышать можно и так.',
    'stoa.welcome': 'Добро пожаловать в Стою.', 'stoa.memberNo': 'Участник №', 'stoa.founder': 'Участник-основатель', 'stoa.joined': 'Ты присоединился(-ась) к разговору, который начался 2300 лет назад под портиком в Афинах.', 'stoa.start': 'Начать', 'stoa.pulseMany': 'Сегодня в Стое практиковались: {n} · из {c} стран', 'stoa.pulseFew': 'Сегодня в Стое практиковались люди из {c} стран', 'stoa.today': 'Сегодня в Стое', 'stoa.breath': 'дышали', 'stoa.program': 'прошли день программы', 'stoa.journal': 'написали размышление', 'stoa.early': 'Стоя только строится. Ты среди первых.', 'stoa.countriesN': 'из {n} стран', 'stoa.more': 'и ещё стран: {n}', 'stoa.privacy': 'Кто что сделал, не хранится; только общие числа.', 'stoa.weekTop': 'Самая любимая цитата недели', 'stoa.savedBy': 'Сохранили эту цитату: {n}', 'stoa.savedYou': 'Ты и ещё {n} сохранили её', 'stoa.memberRow': 'Твоё членство в Стое', 'stoa.pulseA11y': 'Сегодня в Стое, подробнее',
    'home.resume': 'ПРОДОЛЖИ С ТОГО ЖЕ МЕСТА', 'home.startJourney': 'НАЧНИ ПУТЬ', 'home.openStep': 'Открыть шаг на сегодня →', 'home.startProgram': 'Начать →', 'home.moodLink': 'Цитаты на тему «{theme}»: {n} →', 'home.practiceShort': 'Упражнения: {done}/{total}', 'home.coachShort': 'Напиши, что на душе',
    'home.continuity': 'НЕПРЕРЫВНОСТЬ',
    'home.breathDone': 'Отлично', 'home.breathTitle': 'Остановись на миг', 
    

    'onb.intro': 'Древняя мудрость, спокойствие сегодня.', 'onb.langPrompt': 'Выбери язык',
    'practice.calmCount': 'Сегодня сделано: {n}.', 'practice.foldDone': 'сделано {n}/{total}', 'practice.writing': 'Пишется…', 'practice.savedDevice': 'Сохранено на устройстве', 'practice.sendCoach': 'Отправить коучу', 'practice.sentCoach': 'Отправлено коучу', 'practice.sendRetry': 'Не отправлено · Повторить', 'practice.consentAsk': 'Пусть коуч читает эти размышления, чтобы лучше тебя понимать?', 'practice.consentYes': 'Да, пусть читает', 'practice.consentNo': 'Нет, пусть остаются на устройстве', 'practice.consentOnce': 'Спрашиваем один раз; изменить можно в Настройки → Твои данные.', 'settings.journalCoach': 'Коуч может читать мой дневник',
    'onb.next': 'Далее', 'onb.begin': 'Начать', 'onb.skip': 'Пропустить',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Пропустить заставку", 'intro.todayDay': "{title} · день {n} · 1 мин", 'intro.todayTomorrow': "Сегодняшний день прожит. День {n} откроется завтра.",
    'fb.hold': "Удерживай и вдыхай", 'fb.inhale': "Вдох…", 'fb.release': "Теперь отпусти и медленно выдохни",
    'fb.exhale': "Медленный выдох…", 'fb.idle': "Положи палец на круг", 'fb.short': "Подержи чуть дольше",
    'fb.together': "Давай вместе", 'fb.question': "Что сегодня по-настоящему в твоих руках?", 'fb.questionSub': "Записывать не нужно. Просто держи это в голове.",
    'fb.continue': "Дальше", 'fb.skip': "Пока пропустить", 'fb.a11y': "Круг дыхания",
    'fb.a11yHint': "Коснись, чтобы сделать вдох вместе",
    'onb.p1t': 'Ежедневная практика', 'onb.p1d': 'Утренний настрой, вечерняя рефлексия. Короткие практики, заметки в дневнике, виден твой прогресс.',
    'onb.p2t': 'Стоический коуч', 'onb.p2d': "Напиши, что у тебя на душе; ИИ-коуч, мыслящий как стоики, выслушает без осуждения. Несколько вопросов бесплатно, без ограничений — в Plus.",
    'onb.p3t': 'Мудрость и дыхание', 'onb.p3d': '164 цитаты (по философу или настроению), 12 понятий и дыхательный цветок, который раскрывается по нажатию, — остановись на миг.',
    'onb.p4t': 'Мягкие напоминания', 'onb.remind': 'Включить напоминания', 'onb.remindOn': '✓ Вкл',
    'home.breathHold': "Задержка", 'breath.rhythm': "Ритм дыхания", 'breath.calm': "Спокойно", 'breath.sleep': "Ко сну", 'breath.box': "Квадрат", 'breath.calmD': "Вдох 4,5 · выдох 4,5", 'breath.sleepD': "Вдох 4 · пауза 7 · выдох 8", 'breath.boxD': "Вдох 4 · пауза 4 · выдох 4 · пауза 4", 'home.breathTap': 'Нажми, чтобы начать', 'home.breathStop': 'Нажми, чтобы закончить', 'home.breathCount': 'Вдохов: {n}', 'home.breathMin': '{n} мин', 'home.breathNoLimit': 'Без лимита', 'home.breathIn': 'Вдох', 'home.breathOut': 'Выдох',

    'practice.allDone': '✦ Все практики выполнены — отличная работа!',
    'practice.calmTitle': 'Начни день с намерения.',
    'practice.calmTitleEve': 'Заверши день спокойно.',
    'practice.readMore': 'Читать дальше →', 'practice.closeSub': 'Не обязательно делать всё сегодня.',
    'practice.morningTag': 'УТРО', 'practice.morningTitle': 'Начало дня',
    'practice.eveningTag': 'ВЕЧЕР', 'practice.eveningTitle': 'Завершение дня',
    'practice.yesterdayTag': 'ВЧЕРА ТЫ НАПИСАЛ(А)', 'practice.yesterdayAsk': 'Как сегодня?', 'health.title': 'Записывать в {app}', 'health.hint': 'Добавляет дыхательные сессии дольше минуты в минуты осознанности в {app}. Только запись: твои данные о здоровье не читаются.', 'health.askBody': 'Добавить эти минуты дыхания в минуты осознанности в {app}? Мы только записываем и никогда не читаем твои данные о здоровье.', 'health.allow': 'Да, добавить', 'health.notNow': 'Не сейчас', 'health.denied': 'Доступ к {app} не предоставлен. Его можно включить в настройках телефона.', 'practice.journalTag': 'ЕЖЕДНЕВНАЯ РЕФЛЕКСИЯ', 'practice.journalHistory': 'История →', 'practice.journalConsentNote': 'Если включено, заметка уходит в сервис ИИ-коуча (за рубеж) только когда ты нажимаешь «Отправить коучу». Если выключено — остаётся только на устройстве.', 'journal.monthStats': 'Дней с записью: {d} · Слов: {w}', 'journal.topWords': 'Чаще всего', 'journal.title': 'Твои размышления', 'journal.subtitle': 'Заметки, оставленные себе в прошлые дни.', 'journal.empty': 'Пока нет размышлений. Оставь заметку на экране практики.',
    'practice.journalPlaceholder': 'Запишите здесь свои сегодняшние мысли...',
    'practice.conceptTag': 'ПОНЯТИЕ ДНЯ',
    'practice.segToday': "Сегодня", 'practice.segPrograms': "Программы", 'practice.programsIntro': "Семидневные пути: каждый день чтение, практика и вечерний вопрос.", 'practice.allJourneys': "Все пути · {n}", 'practice.tracesLink': "Следы {n} / {total} →", 'sieve.focusHint': "Коснись одного — это будет шаг на сегодня.", 'sieve.focusTag': "Шаг на сегодня", 'sieve.focusSet': "Он ждёт тебя в «Практике». Начни сегодня с него.", 'practice.focusTitle': "Шаг на сегодня", 'practice.focusFrom': "Из «Сита контроля»", 'practice.focusDone': "Сделано", 'practice.focusRemove': "Убрать", 
    'practice.toastDone': "{name}: выполнено",
    'practice.toastUndone': "{name}: отметка снята",
    'practice.undoShort': "Отменить",
    'practice.doneToday': "Выполнено сегодня",
    'practice.unmark': "Снять отметку",
    'practice.markA11y': "{name}, отметить как выполненное",
    'practice.openA11y': "{name}, открыть упражнение",
    'practice.close': "Закрыть",
    'practice.complete': '✓ Отметить',
    

    'coach.title': 'Стоический коуч', 'coach.active': 'Рядом', 'coach.subtitle': 'С мудростью Эпиктета, не спеша',
    'coach.newChat': 'Новый разговор', 'coach.send': 'Отправить',
    'coach.topics': 'МОЖЕМ ПОГОВОРИТЬ И ОБ ЭТОМ', 'coach.inputLabel': 'НАПИШИ, ЧТО НА ДУШЕ', 'coach.placeholder': 'Не спеши, когда будешь готов…',
    'coach.connError': 'Произошла ошибка соединения. Попробуйте ещё раз.',
    'coach.weekLeft': 'На этой неделе вопросов: {n}', 'coach.weekLast': 'Последний вопрос на этой неделе', 'coach.resetsOn': 'Обновится: {day}', 'coach.lastWarning': 'Последний вопрос на этой неделе — снова откроется: {day}.', 'coach.weekEndedTitle': 'Вопросы этой недели ({n}) использованы.', 'coach.weekEndedBody': 'Снова откроется: {day}. Коуч помнит ваш разговор — продолжите с того же места.', 'coach.plusCta': 'Безлимитный разговор · Plus бесплатно 14 дней', 'coach.whileWaiting': 'ПОКА ЖДЁШЬ', 'coach.writeReflection': 'Написать размышление', 'coach.continueProgram': 'Продолжить программу',
    'sieve.entryTitle': "Мысли разбегаются?", 'sieve.entrySub': "Сито контроля · 30 секунд", 'sieve.name': "Сито контроля", 'sieve.step': "{n} / 3", 'sieve.close': "Закрыть", 'sieve.writeTitle': "Что у тебя на уме?", 'sieve.writeBody': "Пиши коротко. Не больше пяти пунктов. Написанное здесь не покидает телефон.", 'sieve.inputLabel': "Что тебя занимает", 'sieve.placeholder': "напр. завтрашняя встреча", 'sieve.add': "Добавить", 'sieve.remove': "Удалить", 'sieve.emptyHint': "Не знаешь, что написать? Завтрашнее дело, чужое мнение, счёт… Напиши первое, что придёт.", 'sieve.examples': "Попробовать на примерах →", 'sieve.examplesList': "Чем закончится завтрашняя встреча|Что обо мне думают другие|Подготовка к презентации|Рост арендной платы", 'sieve.count': "{n} / 5", 'sieve.toSort': "Начать отсеивать", 'sieve.sortTitle': "Что из этого в твоей власти?", 'sieve.sortBody': "Коснись камня и выбери его место. Или перетащи его в поле ниже.", 'sieve.mine': "В моей власти", 'sieve.notMine': "Не в моей власти", 'sieve.zoneIn': "В моей власти", 'sieve.zoneOut': "Не в моей власти", 'sieve.zoneInHint': "Здесь остаётся то, что ты можешь сделать.", 'sieve.zoneOutHint': "Отпущенное здесь рассеивается.", 'sieve.released': "Отпущено: {n}", 'sieve.more': "ещё {n}", 'sieve.emptyField': "Сито опустело.", 'sieve.clearTitle': "Ты это отпустил(а).", 'sieve.clearSub': "Теперь сосредоточься только на этом.", 'sieve.clearNone': "Сегодня в твоей власти одно: отпустить.", 'sieve.coach': "Обсудить с коучем", 'sieve.coachNote': "Выбрано: {n}. Они попадут в поле сообщения коуча; отправлять или нет — решать тебе.", 'sieve.coachDraft': "Я только что прошёл(ла) Сито контроля. В моей власти: {list}. Как мне на этом сосредоточиться?", 'sieve.save': "Сохранить в размышления", 'sieve.saved': "Добавлено в размышления", 'sieve.again': "Отсеять заново", 'sieve.done': "Готово", 'sieve.jLet': "Что я отпустил(а)", 'sieve.stoneHint': "Коснись, затем выбери место", 'sieve.letTitle': "Что ты отпустил(а)", 'sieve.letHint': "Трудно что-то отпустить? Отметь — это тоже попадёт к коучу.", 'sieve.coachDraftLet': "Я только что прошёл(ла) Сито контроля. Мне трудно отпустить: {let}. Как мне это отпустить?", 'sieve.coachDraftBoth': "Я только что прошёл(ла) Сито контроля. В моей власти: {list}. Мне трудно отпустить: {let}. Как мне с этим быть?", 'tip.sieve': "Коротко запиши, что тебя тревожит. Потом про каждое — один вопрос: в твоей ли это власти?", 'tip.sieveSort': "Коснись камня и выбери «В моей власти» или «Не в моей власти». Или перетащи его в поле ниже.", 'tip.coach': "Напиши здесь, что у тебя на душе, или выбери тему выше. Коуч помнит ваши разговоры.", 'tip.progress': "Дыхание, упражнение или размышление — каждое засчитывает твой день. Настройки — под ⚙ вверху справа.",
    'coach.remaining': 'Осталось бесплатных вопросов: {n}', 'coach.quotaEnded': 'Бесплатные вопросы закончились',
    'coach.disclaimer': "Коуч — это ИИ. Чтобы составить ответ, твои сообщения передаются через наш сервер в Anthropic (Claude). Это не терапия; в экстренной ситуации звони в местную службу спасения.",
    'coach.resetTitle': "Удалить чат?", 'coach.resetMsg': "Разговор на этом экране будет удалён. То, что коуч помнит о тебе, удаляется отдельно: Настройки → Сбросить память коуча.",
    'coach.tooFast': 'Ты идёшь слишком быстро. Сделай паузу — дай словам осесть.',
    'coach.dailyLimit': 'Ты достиг дневного предела. Завтра я снова буду здесь.',
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'ЧТОБЫ ИДТИ ГЛУБЖЕ',
    'paywall.price': '$6,99 / месяц',
    'paywall.frequency': '14 дней бесплатно, затем ежемесячно',
    'paywall.frequencyAnnual': '14 дней бесплатно, затем ежегодно',
    'paywall.planMonthly': 'Ежемесячно',
    'paywall.planAnnual': 'Ежегодно',
    'paywall.priceAnnual': '$49,99 / год',
    'paywall.perMonth': '$4,17 / мес.',
    'paywall.save': 'Экономия 40%',
    'paywall.body': 'Этот раздел открывается со Stoikos Plus.',
    'paywall.f1': 'Стоический коуч — непрерывный разговор, который вас помнит',
    'paywall.f2': 'Все программы — многодневные пути с сопровождением',
    'paywall.f3': 'Озвученные чтения понятий',
    'paywall.f4': "Каждый месяц — новая программа",
    'paywall.stillFree': 'Цитаты, понятия, философы, дыхание и ежедневная практика остаются бесплатными — всегда.',
    'paywall.termsNote': 'Начиная пробный период, я согласен(а) с Политикой конфиденциальности и Условиями использования.',
    'paywall.cta': 'ПОПРОБОВАТЬ БЕСПЛАТНО',
    'paywall.soon': 'СКОРО',
    'paywall.close': 'Не сейчас',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Открыть с Plus',

    'wisdom.title': 'Древние учения, сегодняшняя жизнь.', 
    'wisdom.tabQuotes': 'Цитаты', 'wisdom.tabConcepts': 'Понятия', 'wisdom.tabPhilosophers': 'Философы', 'wisdom.philoContribution': 'Вклад в стоицизм', 'wisdom.all': 'Все',
    'wisdom.more': 'Подробнее →', 'wisdom.exampleLabel': 'ПРИМЕР', 'wisdom.practiceLabel': 'НА ПРАКТИКЕ', 'wisdom.close': 'Закрыть',

    'settings.title': 'Настройки', 'settings.subtitle': 'Управляй настройками здесь.', 'progress.title': 'Твой путь тихо растёт.', 'progress.subtitle': 'Цифры — не гонка, а лишь след пройденной дороги.',
    'progress.streak': 'ДНЕЙ ПОДРЯД', 'progress.streakUnit': 'дн.',
    'progress.thisWeek': 'НА ЭТОЙ НЕДЕЛЕ', 
    'progress.totalMoments': 'ВСЕГО МГНОВЕНИЙ',
    'trace.title': 'Следы', 'trace.sub': 'Одна монета за каждую пройденную программу.', 'trace.tag': 'Пройденный путь', 'trace.lockedTag': 'Ещё не пройдено', 'trace.soonTag': 'Скоро', 'trace.coinTitle': 'Монета: {name}', 'trace.walked': 'Ты прошёл(а) этот путь {date}.', 'trace.walkedNoDate': 'Ты прошёл(а) этот путь.', 'trace.lockedBody': 'Эта монета станет твоей на седьмой день программы «{name}».', 'trace.soonBody': 'Эта программа скоро откроется. Её место ждёт тебя здесь.', 'trace.goProgram': 'К программе →', 'trace.viewProgram': 'Снова открыть программу', 'trace.close': 'Закрыть', 'trace.sealTag': 'Седьмой день пройден', 'trace.added': 'Добавлено в «Следы» · {date}', 'trace.continue': 'Дальше', 'trace.next': 'Дальше: «{name}» →', 'trace.reflectFirst': 'Сначала написать об этой неделе', 'trace.seeAll': 'Мои следы', 'trace.replayA11y': 'Повторить печать', 'trace.earnedA11y': '{name}, получено', 'trace.lockedA11y': '{name}, ещё не пройдено', 'trace.soonA11y': '{name}, скоро', 'trace.m.control': 'Штурвал. Море ты не выбираешь; штурвал держишь ты.', 'trace.m.calm': 'Светильник. Снаружи ветер; пламя внутри спокойно.', 'trace.m.anger': 'Натянутый лук. Стрела ждёт; отсрочка в твоих руках.', 'trace.m.regard': 'Маска. Играй свою роль; аплодисменты — дело зрителей.', 'trace.m.time': 'Солнечные часы. Тень движется; сегодня бывает один раз.', 'trace.m.grief': 'Ветка и лист. Лист падает; ветка его помнит.', 'trace.m.enough': 'Колос. Один колос, один хлеб. Довольно.', 'trace.m.work': 'Соты и пчела. Пчела делает своё дело и не ждёт похвалы.', 'trace.m.patience': 'Инжир. Инжир не созревает за час.', 'trace.m.criticism': 'Наковальня. Молот бьёт; наковальня остаётся.', 'trace.m.mortality': 'Мак. Живёт недолго — потому так красен.', 'trace.m.uncertainty': 'Компас. Дороги ты не знаешь; направление держишь.', 'trace.m.people': 'Мост. Берега остаются порознь; то, что их соединяет, строишь ты.', 'trace.m.body': 'Дубовый лист. Ветка, что каждый день немного противится ветру, не ломается в бурю.', 'trace.m.newstart': 'Восходящее солнце. Оно восходит каждое утро и не ждёт января.', 'trace.share': "Посоветовать другу", 'trace.shareHint': "Поделиться карточкой этой монеты", 'trace.shareTag': "Мой пройденный путь", 'trace.shareInvite': "Может, и тебе поможет.", 'trace.shareMsg': "Позади семидневная программа «{name}» в Stoikos. Может, и тебе поможет: https://stoikos.app", 'trace.shareNote': "Делится только эта карточка. Твои записи остаются в телефоне.", 'trace.shareBtn': "Поделиться", 'trace.shareBack': "Назад",
    'progress.reflectionSub': 'Пустые дни — тоже часть пути. Сегодня ты вернулся — этого достаточно.',
    'progress.emptyTitle': "Здесь появится след твоего пути.", 'progress.emptyBody': "Заверши сеанс дыхания или короткое упражнение — и оно появится здесь: сколько дней подряд, твоя неделя и к чему ты возвращаешься чаще всего. Всё хранится только на этом устройстве.",
    'progress.emptyBreath': "Подышать минуту", 'progress.emptyPractice': "Выбрать упражнение",
    
    'progress.last7': 'ПОСЛЕДНИЕ 7 ДНЕЙ', 'progress.exBreakdown': 'РАСПРЕДЕЛЕНИЕ УПРАЖНЕНИЙ', 'progress.breathRow': 'Дыхание',
    'progress.motivQuote': 'Важно не то, как долго ты живёшь, а то, как хорошо.',
    'progress.motivAuthor': '— Сенека',
    
    'progress.cancel': 'Отмена', 'progress.reset': 'Сброс',
    'progress.langLabel': 'Язык',
    
    
    
    
    
    'notify.title': 'Мягкие напоминания',
    'notify.webOnly': 'Напоминания работают в мобильном приложении. Браузеры не умеют отправлять уведомления по расписанию.',
    'notify.hint': "Мягкое напоминание утром и вечером. Время выбираешь ты.",
    
    'notify.denied': 'Разрешение на уведомления отклонено. Включите его в настройках телефона.',
    'programs.title': 'Программы',
    'programs.subtitle': 'Многодневные стоические пути',
    
    'programs.day': 'День',
    'programs.dayOf': 'День {n}/{total}',
    'programs.progress': '{done}/{total} дней',
    'programs.start': 'Начать',
    'programs.continue': 'Продолжить',
    'programs.review': 'Просмотреть',
    'programs.complete': '✓ Завершить этот день',
    'programs.undo': '↩ Отменить',
    'programs.done': 'Завершено', 'programs.opensTomorrow': "Откроется завтра", 'programs.tomorrowNote': "Откроется завтра. Дай сегодняшней практике время прожиться.",
    'programs.finished': '✦ Вы прошли этот путь!',
    'programs.reflectPrompt': 'Что в тебе изменилось за эту неделю?',
    'programs.reflectHint': 'Можно пропустить — это не обязательно.',
    'programs.reflectPlaceholder': 'Хватит нескольких предложений…',
    'programs.reflectNote': 'Остаётся только на твоём устройстве.',
    'programs.reflectSave': 'Записать в дневник',
    'programs.reflectSkip': 'Пропустить пока',
    'programs.reflectSaved': '✓ Записано в «Размышления»',
    'programs.journalHeader': '{program} — итоговое размышление',
    'programs.nextUp': 'Далее',
    'programs.allDone': 'Ты прошёл все пути.',
    'programs.allDoneBody': "Каждый месяц выходит новая программа. А пока настоящая практика продолжается: малые вещи, повторяемые каждый день. Пройти завершённый путь заново — тоже путь.", 'programs.soonTag': "Скоро", 'programs.soonOn': "Откроется {date}", 'programs.monthly': "Каждый месяц — новая программа", 'programs.newTag': "Новая",
    'programs.toPractice': 'Перейти к ежедневной практике',
    'programs.restart': '↻ Пройти этот путь заново',
    'programs.restartConfirm': 'Уверен? Нажми ещё раз — прогресс обнулится.',
    'about.terms': 'Условия использования', 'about.manageSub': 'Управлять подпиской', 'data.backup': "Сохранить резервную копию", 'data.restore': "Восстановить из копии", 'data.backupNote': "Резервная копия сохраняет дневник в один файл («Файлы», iCloud Drive, почта…). На новом телефоне или после переустановки выбери этот файл, чтобы вернуть записи. Уже написанное не удаляется; записи того же дня добавляются в конец.", 'data.backupFailed': "Не удалось сохранить копию. Попробуй ещё раз.", 'data.restoreDone': "Восстановлено дней с размышлениями: {n}.", 'data.restoreNothing': "Все размышления из этой копии уже есть в дневнике.", 'data.restoreFailed': "Это не резервная копия Stoikos или файл не читается. Ничего не изменено.", 'data.deleteAll': 'Удалить все мои данные', 'data.export': "Экспортировать дневник", 'data.exportTitle': "Stoikos — Мои размышления", 'data.exportEmpty': "Пока нечего экспортировать. То, что ты пишешь в дневнике на экране «Практика», собирается здесь.", 'data.deleteAllMsg': 'Дневник, прогресс, избранное и настройки на этом устройстве, а также память коуча на сервере будут удалены навсегда. Отменить нельзя. Подписка не затрагивается.', 'data.deleteAllDone': 'Все твои данные удалены.', 'data.deleteAllFailed': 'Не удалось удалить: проверь соединение и попробуй снова. Ничего не удалено.',
    'programs.todayPractice': 'Практика на сегодня', 'programs.eveningAsk': 'Вопрос на вечер',
    'home.allPrograms': 'Все программы →',
    'memory.resetBtn': 'Сбросить память коуча', 'onboarding.replayBtn': 'Показать вступление снова',
    'memory.resetTitle': 'Сбросить память',
    'memory.resetMsg': 'Всё, что коуч помнит о вас, будет удалено.',
    'memory.resetDone': 'Память коуча стёрта. Он начнёт с чистого листа.',
    'memory.resetFailed': 'Не удалось стереть — проверьте соединение и попробуйте снова.',
    'share.button': 'Поделиться',
    'wisdom.favorites': 'Избранное',
    'a11y.favAdd': "Добавить в избранное", 'a11y.favRemove': "Убрать из избранного", 'a11y.share': "Поделиться",
    'a11y.wheel': "Фильтр: {v}. Проведи вверх или вниз, чтобы изменить.",
    'wisdom.attribution': 'Цитаты — упрощённые адаптации, вдохновлённые античными стоическими источниками.',
    'mood.title': 'Что у тебя сегодня на душе?', 'mood.hint': 'Нажми и выбери', 'wisdom.segAuthor': 'Философ', 'wisdom.segMood': 'Настроение', 'wisdom.countLabel': 'цитат', 'wisdom.empty': 'Нет цитат для этого выбора.', 'wisdom.emptyFav': 'Пока нет избранного. Коснись сердечка на цитате.',
    'mood.kaygi': 'Тревога', 'mood.ofke': 'Гнев', 'mood.yas': 'Скорбь', 'mood.kabul': 'Принятие', 'mood.kontrol': 'Контроль',
    'mood.ic-huzur': 'Покой', 'mood.cesaret': 'Мужество', 'mood.sukran': 'Благодарность', 'mood.sadelik': 'Простота',
    'mood.rowDesc': 'Стоические цитаты по настроению',
    'about.section': 'ПОДДЕРЖКА И О НАС', 'settings.dataSection': 'ТВОИ ДАННЫЕ', 'settings.secLook': 'ЯЗЫК И ОФОРМЛЕНИЕ', 'settings.secRemind': 'НАПОМИНАНИЯ', 'settings.secExplore': 'ОТКРОЙ', 'settings.localDataNote': "Твой дневник, прогресс и избранное хранятся только на этом устройстве и не копируются на наши серверы. Если удалишь приложение, они тоже удалятся. Подписка привязана к твоему аккаунту Apple или Google и может быть восстановлена.", 'about.share': 'Поделиться приложением', 'about.rate': 'Оценить',
    'about.instagram': 'Мы в Instagram', 'about.support': 'Поддержка и контакт', 'about.privacy': 'Политика конфиденциальности', 'about.about': 'О приложении', 'about.version': 'Версия',
    'about.shareMsg': 'Stoikos — твой стоический путеводитель. Древняя мудрость, спокойствие сегодня:',
    'about.supportSubject': 'Stoikos — Поддержка',
    'about.desc': 'Stoikos переносит практическую мудрость стоицизма в твою повседневность: ежедневные практики, 164 цитаты, 12 понятий, дыхательное упражнение и ИИ-коуч.',
    'ch.cardName': 'Вызов', 'ch.cardDesc': 'Напиши и оцени свою стоическую максиму',
    'ch.title': 'Вызов', 'ch.subtitle': 'Стоические максимы сообщества',
    'ch.top': 'Популярные', 'ch.new': 'Новые', 'ch.write': '+ Написать',
    'ch.empty': 'Пока нет максим. Будь первым!',
    'ch.writeTitle': 'Напиши свою стоическую максиму', 'ch.placeholder': 'Твоя максима...',
    'ch.authorPlaceholder': 'Имя (необязательно)', 'ch.submit': 'Отправить', 
    'ch.pending': '✓ Принято! Появится после одобрения.',
    'ch.rejected': 'Не одобрено:', 'ch.anon': 'Стоик',
    'ch.hint': 'Самые популярные максимы поднимаются вверх. Топ-10 можно делиться, топ-3 получают призы!',
    'ch.approve': 'Одобрить', 'ch.reject': 'Отклонить', 'ch.adminTitle': 'Очередь одобрения', 'ch.adminEmpty': 'Нет ожидающих максим.',
    'admin.title': '🛠️ Админ', 'admin.hint': 'Пароль администратора для очереди (только владелец).',
    'admin.placeholder': 'Пароль администратора', 'admin.open': 'Открыть очередь',
  },

  // ════════════ FRANÇAIS ════════════
  fr: {
    'notify.morning': "Matin", 'notify.evening': "Soir", 'notify.earlier': "plus tôt", 'notify.later': "plus tard",
    'help.title': "Comment ça marche", 'help.subtitle': "Touche une carte pour voir comment elle fonctionne.", 'help.saved': "✓ Enregistré", 'help.breath.title': "Fleur de respiration", 'help.breath.line': "Un toucher pour commencer, un autre pour finir.", 'help.breath.s1': "Touche la fleur : la séance commence.", 'help.breath.s2': "Inspire quand la fleur s’ouvre, expire quand elle se ferme.", 'help.breath.s3': "Choisis la durée en dessous : 1, 3, 5 min ou ∞. Touche à nouveau pour finir.", 'help.practice.title': "Pratique quotidienne", 'help.practice.line': "La case coche, la ligne explique.", 'help.practice.s1': "Touche la case : exercice fait.", 'help.practice.s2': "Touche la ligne : lis l’exercice.", 'help.practice.s3': "Touché par erreur ? « Annuler » dans la barre en bas.", 'help.programs.title': "Programmes", 'help.programs.line': "Un pas par jour ; le jour suivant s’ouvre ensuite.", 'help.programs.s1': "Choisis un programme et ouvre le jour 1.", 'help.programs.s2': "Lis le texte, fais la pratique, médite la question du soir.", 'help.programs.s3': "Touche « Terminer ce jour » : le jour suivant s’ouvre.", 'help.coach.title': "Coach", 'help.coach.line': "Écris ce qui te traverse ; il répond avec un regard stoïcien.", 'help.coach.s1': "Écris, ou touche une des suggestions.", 'help.coach.s2': "Le badge en haut indique tes questions restantes.", 'help.coach.s3': "Le coach est une IA, pas une thérapie.", 'help.wisdom.title': "Sagesse", 'help.wisdom.line': "Fais glisser la roue ou touche un nom.", 'help.wisdom.s1': "Choisis Philosophe ou Humeur.", 'help.wisdom.s2': "Fais glisser la roue ou touche un nom : la liste est filtrée.", 'help.wisdom.s3': "♡ pour garder, ↗ pour partager en belle carte.", 'help.journal.title': "Journal", 'help.journal.line': "Quelques phrases sur la question du soir ; enregistré tout seul.", 'help.journal.s1': "Réponds à la question du soir sur l’écran Pratique.", 'help.journal.s2': "Ce que tu écris est enregistré tout seul ; « Historique → » ouvre les anciens.", 'help.journal.s3': "Réglages → Tes données → « Exporter mon journal ».", 'tip.label': "Astuce", 'tip.gotIt': "Compris", 'tip.once': "Cette astuce ne s’affiche qu’une fois.", 'tip.home': "Touche la fleur une fois : la respiration commence. Touche à nouveau pour finir.", 'tip.practice': "La case : fait. La ligne : lire l’exercice.", 'tip.wisdom': "Fais glisser la roue du doigt ou touche un nom.", 'tip.programs': "Termine un jour et le suivant s’ouvre. « Là où tu t’es arrêté·e » sur l’accueil te mène au bon jour.",
    'coach.thinkingA11y': "Le coach réfléchit", 
    'journal.view': "Voir →", 'journal.rowHint': "Tes réflexions du journal et des programmes, par date.",
    'font.title': "Police", 'size.title': "Taille du texte", 'size.normal': "Normale", 'size.large': "Grande", 'font.klasik': "Classique", 'font.kitap': "Livre", 'font.yumusak': "Douce", 'font.klasikD': "Antique, gravée dans la pierre", 'font.kitapD': "Pour la lecture longue", 'font.yumusakD': "Arrondie, chaleureuse",
    'theme.title': "Apparence", 'theme.auto': "Automatique", 'theme.autoD': "Égée le jour, Bleu nuit le soir", 'theme.ege': "Égée", 'theme.egeD': "Crème et bleu de mer", 'theme.zeytin': "Olive", 'theme.zeytinD': "Crème et vert sauge", 'theme.gece': "Bleu nuit", 'theme.geceD': "Marine, doux pour les yeux", 'theme.classic': "Classique", 'theme.classicD': "Noir et or, l’original", 'theme.pickTitle': "Choisis tes couleurs", 'theme.pickDesc': "Tu pourras changer cela plus tard dans Réglages.",
    'wp.title': "La vie en semaines", 'wp.subtitle': "Memento mori. Chaque point est une semaine.", 'wp.rowHint': "Un fond d’écran memento mori personnel pour ton écran verrouillé.", 'wp.birth': "Naissance", 'wp.life': "Durée de vie", 'wp.years': "{n} ans", 'wp.look': "Aspect", 'wp.theme.gold': "Or", 'wp.theme.marble': "Marbre", 'wp.theme.night': "Nuit", 'wp.theme.parch': "Parchemin", 'wp.numbers': "Afficher les nombres", 'wp.numbersHint': "Désactivé, ton âge et tes semaines conscientes restent cachés ; idéal pour partager.", 'wp.sunday': "Me le rappeler chaque dimanche", 'wp.sundayHint': "Dimanche 20 h 30 : un bref regard sur ta semaine et un rappel pour le renouveler.", 'wp.save': "Enregistrer", 'wp.share': "Partager", 'wp.privacy': "Ta date de naissance reste sur ce téléphone ; elle n’est envoyée nulle part.", 'wp.caption': "Chaque point, une semaine. Celui qui brille : cette semaine.", 'wp.saveHint': "Dans la fenêtre qui s’ouvre, touche « Enregistrer l’image ». Puis dans Photos : Partager → « Utiliser en fond d’écran ».", 'wp.downloaded': "Image téléchargée. Choisis-la dans Réglages → Fond d’écran de ton téléphone.", 'wp.failed': "L’image n’a pas pu être préparée. Tu réessaies ?", 'wp.shareText': "Chaque point, une semaine. ✦ Stoikos · https://stoikos.app", 'wp.denied': "L’autorisation des notifications n’a pas été donnée. Tu peux l’activer pour Stoikos dans les réglages du téléphone.", 'wp.months': "Janvier,Février,Mars,Avril,Mai,Juin,Juillet,Août,Septembre,Octobre,Novembre,Décembre", 'wp.prevMonth': "Mois précédent", 'wp.nextMonth': "Mois suivant", 'wp.prevYear': "Année précédente", 'wp.nextYear': "Année suivante", 'wp.intent': "Le but n’est pas d’effrayer, mais de voir ce que vaut aujourd’hui.", 'wp.stat': "{lived} / {total} semaines", 'wp.statActive': " · {n} en conscience", 'wp.captionRing': "Points cerclés : semaines vécues en conscience.",
    'tabs.home': 'Accueil', 'tabs.practice': 'Pratique', 'tabs.coach': 'Coach', 'tabs.wisdom': 'Sagesse', 'tabs.progress': 'Progrès',
    'unit.min': 'min',

    'setup.tagline': 'Votre guide de vie stoïcien',
    
    
    
    

    
    
    
    'home.quoteLabel': 'CITATION DU JOUR',
    'home.streak': 'SÉRIE QUOTIDIENNE',
    'together.title': 'Respirer ensemble', 'together.soon': 'dans {n} min', 'together.live': 'Maintenant', 'together.cardBody': 'Ce soir à 21 h, une minute ensemble avec tout le monde.', 'together.cardLive': 'On respire ensemble en ce moment. Rejoins-les.', 'together.yesterday': '{n} personnes étaient là hier.', 'together.remind': 'Me le rappeler', 'together.reminded': 'Rappel activé', 'together.join': 'Rejoindre', 'together.later': 'Pas ce soir', 'together.tapStart': 'Touche pour commencer', 'together.nowCount': 'personnes respirent avec toi en ce moment', 'together.todayCount': 'personnes ont respiré ensemble ce soir', 'together.alone': 'Chaque soir à 21 h, ensemble.', 'together.doneWith': 'Ce soir, tu as respiré une minute avec {n} personnes.', 'together.doneSolo': 'Tu as respiré une minute.', 'together.evening': 'Soir {n}', 'together.again': 'Demain à 21 h, à nouveau.', 'together.setTitle': 'Respirer ensemble', 'together.setHint': 'Chaque soir à 20 h 58 : deux minutes plus tard, une minute de respiration avec tout le monde.', 'together.lights': 'Chaque lumière est une personne qui respire avec toi en ce moment.', 'together.offline': 'Impossible d’obtenir le nombre. Tu peux respirer quand même.',
    'stoa.welcome': 'Bienvenue dans le Portique.', 'stoa.memberNo': 'Membre n°', 'stoa.founder': 'Membre fondateur', 'stoa.joined': 'Tu as rejoint une conversation commencée il y a 2 300 ans sous un portique d’Athènes.', 'stoa.start': 'Commencer', 'stoa.pulseMany': 'Aujourd’hui au Portique : {n} personnes ont pratiqué · dans {c} pays', 'stoa.pulseFew': 'Aujourd’hui au Portique : des personnes de {c} pays ont pratiqué', 'stoa.today': 'Aujourd’hui au Portique', 'stoa.breath': 'ont respiré', 'stoa.program': 'ont fini un jour de programme', 'stoa.journal': 'ont écrit une réflexion', 'stoa.early': 'Le Portique se construit. Tu es parmi les premiers.', 'stoa.countriesN': 'dans {n} pays', 'stoa.more': 'et {n} autres pays', 'stoa.privacy': 'Qui a fait quoi n’est pas conservé ; seulement des totaux.', 'stoa.weekTop': 'Citation la plus aimée cette semaine', 'stoa.savedBy': '{n} personnes ont enregistré cette citation', 'stoa.savedYou': 'Toi et {n} autres l’avez enregistrée', 'stoa.memberRow': 'Ton adhésion au Portique', 'stoa.pulseA11y': 'Aujourd’hui au Portique, détails',
    'home.greetMorn': 'Bonjour, un début paisible.', 'home.greetEve': 'Bonsoir, ralentis un peu.',
    'home.resume': 'REPRENDS OÙ TU EN ÉTAIS', 'home.startJourney': 'COMMENCE UN PARCOURS', 'home.openStep': "Ouvrir l'étape du jour →", 'home.startProgram': 'Commencer →', 'home.moodLink': '{n} citations sur « {theme} » →', 'home.practiceShort': '{done}/{total} exercices', 'home.coachShort': 'Écris ce qui te préoccupe',
    'home.continuity': 'CONTINUITÉ',
    'home.breathDone': 'Bravo', 'home.breathTitle': 'Arrête-toi un instant', 
    

    'onb.intro': "Sagesse antique, le calme d'aujourd'hui.", 'onb.langPrompt': 'Choisis ta langue',
    'practice.calmCount': 'Pratiques faites aujourd’hui : {n}.', 'practice.foldDone': '{n}/{total} faits', 'practice.writing': 'En cours d’écriture…', 'practice.savedDevice': 'Enregistré sur ton appareil', 'practice.sendCoach': 'Envoyer au coach', 'practice.sentCoach': 'Envoyé au coach', 'practice.sendRetry': 'Échec de l’envoi · Réessayer', 'practice.consentAsk': 'Ton coach peut-il lire ces réflexions pour mieux te connaître ?', 'practice.consentYes': 'Oui, il peut lire', 'practice.consentNo': 'Non, garder sur mon appareil', 'practice.consentOnce': 'Nous ne demandons qu’une fois ; tu peux changer cela dans Réglages → Tes données.', 'settings.journalCoach': 'Le coach peut lire mon journal',
    'onb.next': 'Suivant', 'onb.begin': 'Commencer', 'onb.skip': 'Passer',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Passer l’introduction", 'intro.todayDay': "{title} · Jour {n} · 1 min", 'intro.todayTomorrow': "Aujourd’hui est vécu. Le jour {n} s’ouvre demain.",
    'fb.hold': "Maintiens et inspire", 'fb.inhale': "Inspire…", 'fb.release': "Relâche et expire lentement",
    'fb.exhale': "Expire lentement…", 'fb.idle': "Pose ton doigt sur le cercle", 'fb.short': "Maintiens un peu plus longtemps",
    'fb.together': "Faisons-le ensemble", 'fb.question': "Quelle est la seule chose entre tes mains aujourd’hui ?", 'fb.questionSub': "Inutile de l’écrire. Garde-le en tête.",
    'fb.continue': "Continuer", 'fb.skip': "Passer pour l’instant", 'fb.a11y': "Cercle de respiration",
    'fb.a11yHint': "Touche pour respirer une fois ensemble",
    'onb.p1t': 'Pratique quotidienne', 'onb.p1d': "Intention du matin, réflexion du soir. De courts exercices, des notes dans ton journal, ton progrès en vue.",
    'onb.p2t': 'Coach stoïcien', 'onb.p2d': "Écris ce que tu as en tête ; un coach IA qui pense comme les stoïciens t'écoute sans juger. Quelques questions gratuites, illimité avec Plus.",
    'onb.p3t': 'Sagesse & Souffle', 'onb.p3d': '164 citations (par philosophe ou humeur), 12 concepts et une fleur de respiration qui s’ouvre d’une touche — fais une pause.',
    'onb.p4t': 'Rappels en douceur', 'onb.remind': 'Activer les rappels', 'onb.remindOn': '✓ Activé',
    'home.breathHold': "Retiens", 'breath.rhythm': "Rythme respiratoire", 'breath.calm': "Calme", 'breath.sleep': "Sommeil", 'breath.box': "Carré", 'breath.calmD': "Inspire 4,5 · expire 4,5", 'breath.sleepD': "Inspire 4 · retiens 7 · expire 8", 'breath.boxD': "Inspire 4 · retiens 4 · expire 4 · retiens 4", 'home.breathTap': 'Touche pour commencer', 'home.breathStop': 'Touche pour terminer', 'home.breathCount': '{n} respirations', 'home.breathMin': '{n} min', 'home.breathNoLimit': 'Sans limite', 'home.breathIn': 'Inspire', 'home.breathOut': 'Expire',

    'practice.allDone': '✦ Toutes les pratiques terminées — bravo !',
    'practice.calmTitle': "Commence la journée avec intention.",
    'practice.calmTitleEve': 'Termine la journée dans le calme.',
    'practice.readMore': 'Lire la suite →', 'practice.closeSub': "Tu n'as pas à tout faire aujourd'hui.",
    'practice.morningTag': 'MATIN', 'practice.morningTitle': 'Commencer la journée',
    'practice.eveningTag': 'SOIR', 'practice.eveningTitle': 'Clore la journée',
    'practice.yesterdayTag': 'HIER, TU AS ÉCRIT', 'practice.yesterdayAsk': 'Et aujourd’hui ?', 'health.title': 'Enregistrer dans {app}', 'health.hint': 'Ajoute les séances de respiration de plus d’une minute à tes minutes de pleine conscience dans {app}. Écriture seule : aucune donnée de santé n’est lue.', 'health.askBody': 'Ajouter ces minutes de respiration à tes minutes de pleine conscience dans {app} ? Nous écrivons seulement, nous ne lisons jamais tes données de santé.', 'health.allow': 'Oui, ajouter', 'health.notNow': 'Pas maintenant', 'health.denied': 'Accès à {app} refusé. Tu peux l’activer dans les réglages de ton téléphone.', 'practice.journalTag': 'RÉFLEXION QUOTIDIENNE', 'practice.journalHistory': 'Historique →', 'practice.journalConsentNote': 'Activé : une note n’est envoyée au service de coach IA (à l’étranger) que lorsque tu touches « Envoyer au coach ». Désactivé : elle reste seulement sur ton appareil.', 'journal.monthStats': 'Jours d’écriture : {d} · Mots : {w}', 'journal.topWords': 'Mots les plus fréquents', 'journal.title': 'Tes réflexions', 'journal.subtitle': 'Les notes que tu t’es laissées les jours passés.', 'journal.empty': 'Pas encore de réflexion. Laisse une note depuis l’écran Pratique.',
    'practice.journalPlaceholder': "Écris tes pensées du jour ici...",
    'practice.conceptTag': 'CONCEPT DU JOUR',
    'practice.segToday': "Aujourd’hui", 'practice.segPrograms': "Programmes", 'practice.programsIntro': "Des parcours de sept jours : chaque jour une lecture, une pratique et une question du soir.", 'practice.allJourneys': "Tous les parcours · {n}", 'practice.tracesLink': "Traces {n} / {total} →", 'sieve.focusHint': "Touche-en un : ce sera ton pas du jour.", 'sieve.focusTag': "Le pas du jour", 'sieve.focusSet': "Il t’attend dans Pratique. Commence par lui aujourd’hui.", 'practice.focusTitle': "Le pas du jour", 'practice.focusFrom': "Du Tamis stoïcien", 'practice.focusDone': "Fait", 'practice.focusRemove': "Retirer", 
    'practice.toastDone': "{name} : fait",
    'practice.toastUndone': "{name} : décoché",
    'practice.undoShort': "Annuler",
    'practice.doneToday': "Fait aujourd'hui",
    'practice.unmark': "Décocher",
    'practice.markA11y': "{name}, marquer comme fait",
    'practice.openA11y': "{name}, ouvrir l'exercice",
    'practice.close': "Fermer",
    'practice.complete': '✓ Marquer comme fait',
    

    'coach.title': 'Coach stoïcien', 'coach.active': 'À tes côtés', 'coach.subtitle': "Avec la sagesse d'Épictète, sans hâte",
    'coach.newChat': 'Nouvelle conversation', 'coach.send': 'Envoyer',
    'coach.topics': 'ON POURRAIT AUSSI PARLER DE', 'coach.inputLabel': "ÉCRIS CE QUI TE TRAVERSE", 'coach.placeholder': "Pas de hâte, quand tu es prêt…",
    'coach.connError': "Une erreur de connexion s'est produite. Réessaie.",
    'coach.weekLeft': '{n} questions cette semaine', 'coach.weekLast': 'Dernière question cette semaine', 'coach.resetsOn': 'Renouvelé {day}', 'coach.lastWarning': 'Dernière question cette semaine — reprise {day}.', 'coach.weekEndedTitle': 'Tu as utilisé les {n} questions de la semaine.', 'coach.weekEndedBody': 'Reprise {day}. Ton coach se souvient de votre échange ; vous reprendrez là où vous vous étiez arrêtés.', 'coach.plusCta': 'Conversation illimitée · Essaie Plus 14 jours gratuits', 'coach.whileWaiting': 'EN ATTENDANT', 'coach.writeReflection': 'Écrire une réflexion', 'coach.continueProgram': 'Reprendre ton programme',
    'sieve.entryTitle': "L'esprit encombré ?", 'sieve.entrySub': "Le Tamis stoïcien · 30 secondes", 'sieve.name': "Le Tamis stoïcien", 'sieve.step': "{n} / 3", 'sieve.close': "Fermer", 'sieve.writeTitle': "Qu'as-tu en tête ?", 'sieve.writeBody': "Écris court. Cinq choses au plus. Ce que tu écris ici ne quitte pas ton téléphone.", 'sieve.inputLabel': "Une chose en tête", 'sieve.placeholder': "ex. la réunion de demain", 'sieve.add': "Ajouter", 'sieve.remove': "Retirer", 'sieve.emptyHint': "Tu ne sais pas quoi écrire ? Une tâche de demain, ce que pense quelqu'un, une facture… Écris ce qui vient en premier.", 'sieve.examples': "Essayer avec des exemples →", 'sieve.examplesList': "L'issue de la réunion de demain|Ce que les autres pensent de moi|Préparer ma présentation|La hausse du loyer", 'sieve.count': "{n} / 5", 'sieve.toSort': "Passer au tamis", 'sieve.sortTitle': "Qu'est-ce qui dépend de toi ?", 'sieve.sortBody': "Touche une pierre, puis choisis sa place. Ou fais-la glisser vers une zone en bas.", 'sieve.mine': "Dépend de moi", 'sieve.notMine': "Ne dépend pas de moi", 'sieve.zoneIn': "Dépend de moi", 'sieve.zoneOut': "Ne dépend pas de moi", 'sieve.zoneInHint': "Ce que tu peux faire reste ici.", 'sieve.zoneOutHint': "Ce que tu lâches se dissout ici.", 'sieve.released': "Lâché : {n}", 'sieve.more': "+{n} de plus", 'sieve.emptyField': "Le tamis est vide.", 'sieve.clearTitle': "Tu as lâché prise.", 'sieve.clearSub': "Maintenant, concentre-toi seulement sur ceci.", 'sieve.clearNone': "Aujourd'hui, une seule chose dépend de toi : lâcher prise.", 'sieve.coach': "En parler au coach", 'sieve.coachNote': "Sélection : {n}. Ils vont dans la zone de message du coach ; c'est toi qui décides d'envoyer.", 'sieve.coachDraft': "Je sors du Tamis stoïcien. Ce qui dépend de moi : {list}. Comment me concentrer là-dessus ?", 'sieve.save': "Enregistrer dans mes réflexions", 'sieve.saved': "Ajouté à tes réflexions", 'sieve.again': "Tamiser à nouveau", 'sieve.done': "Terminé", 'sieve.jLet': "Ce que j'ai lâché", 'sieve.stoneHint': "Touche, puis choisis sa place", 'sieve.letTitle': "Ce que tu as lâché", 'sieve.letHint': "Du mal à lâcher quelque chose ? Coche-le, il ira aussi au coach.", 'sieve.coachDraftLet': "Je sors du Tamis stoïcien. Ce que j'ai du mal à lâcher : {let}. Comment le lâcher ?", 'sieve.coachDraftBoth': "Je sors du Tamis stoïcien. Ce qui dépend de moi : {list}. Ce que j'ai du mal à lâcher : {let}. Comment m'y prendre ?", 'tip.sieve': "Note brièvement ce qui t'occupe. Puis une seule question pour chaque point : est-ce que ça dépend de toi ?", 'tip.sieveSort': "Touche une pierre et choisis « Dépend de moi » ou « Ne dépend pas de moi ». Ou fais-la glisser vers une zone en bas.", 'tip.coach': "Écris ici ce que tu as en tête, ou choisis un sujet plus haut. Le coach se souvient de vos échanges.", 'tip.progress': "Respiration, exercice ou réflexion : chacun compte pour ta journée. Les réglages sont sous ⚙ en haut à droite.",
    'coach.remaining': '{n} questions gratuites restantes', 'coach.quotaEnded': 'Questions gratuites épuisées',
    'coach.disclaimer': "Le coach est une IA. Pour générer les réponses, tes messages passent par notre serveur vers Anthropic (Claude). Ce n'est pas une thérapie ; en cas d'urgence, appelle le numéro d'urgence local.",
    'coach.resetTitle': "Effacer la conversation ?", 'coach.resetMsg': "La conversation de cet écran sera supprimée. Ce dont le coach se souvient à ton sujet s'efface séparément : Réglages → Réinitialiser la mémoire du coach.",
    'coach.tooFast': 'Tu vas vite. Prends un moment — laisse les mots se poser.',
    'coach.dailyLimit': "Tu as atteint la limite du jour. Je serai là demain.",
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'POUR ALLER PLUS LOIN',
    'paywall.price': '$6,99 / mois',
    'paywall.frequency': '14 jours gratuits, puis chaque mois',
    'paywall.frequencyAnnual': '14 jours gratuits, puis chaque année',
    'paywall.planMonthly': 'Mensuel',
    'paywall.planAnnual': 'Annuel',
    'paywall.priceAnnual': '$49,99 / an',
    'paywall.perMonth': '$4,17 / mois',
    'paywall.save': "40% d'économie",
    'paywall.body': "Cette partie s'ouvre avec Stoikos Plus.",
    'paywall.f1': 'Le coach stoïcien — une conversation continue qui se souvient de toi',
    'paywall.f2': 'Tous les programmes — des parcours guidés sur plusieurs jours',
    'paywall.f3': 'Les concepts lus à voix haute',
    'paywall.f4': "Un nouveau programme chaque mois",
    'paywall.stillFree': 'Les citations, concepts, philosophes, la respiration et la pratique quotidienne restent gratuits — toujours.',
    'paywall.termsNote': "En démarrant l'essai, j'accepte la Politique de confidentialité et les Conditions d'utilisation.",
    'paywall.cta': 'ESSAYER GRATUITEMENT',
    'paywall.soon': 'BIENTÔT',
    'paywall.close': 'Pas maintenant',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Débloquer avec Plus',

    'wisdom.title': "Enseignements antiques, vie d'aujourd'hui.", 
    'wisdom.tabQuotes': 'Citations', 'wisdom.tabConcepts': 'Concepts', 'wisdom.tabPhilosophers': 'Philosophes', 'wisdom.philoContribution': 'Apport au stoïcisme', 'wisdom.all': 'Tous',
    'wisdom.more': 'Lire plus →', 'wisdom.exampleLabel': 'EXEMPLE', 'wisdom.practiceLabel': 'EN PRATIQUE', 'wisdom.close': 'Fermer',

    'settings.title': 'Réglages', 'settings.subtitle': 'Gère tes préférences ici.', 'progress.title': "Ton chemin se construit en silence.", 'progress.subtitle': "Les chiffres ne sont pas une course — juste la trace du chemin parcouru.",
    'progress.streak': "JOURS D'AFFILÉE", 'progress.streakUnit': 'jours',
    'progress.thisWeek': 'CETTE SEMAINE', 
    'progress.totalMoments': 'MOMENTS AU TOTAL',
    'trace.title': 'Traces', 'trace.sub': 'Une pièce pour chaque programme terminé.', 'trace.tag': 'Chemin parcouru', 'trace.lockedTag': 'Pas encore parcouru', 'trace.soonTag': 'Bientôt', 'trace.coinTitle': 'Pièce : {name}', 'trace.walked': 'Tu as parcouru ce chemin le {date}.', 'trace.walkedNoDate': 'Tu as parcouru ce chemin.', 'trace.lockedBody': 'Cette pièce sera à toi au septième jour de « {name} ».', 'trace.soonBody': 'Ce programme ouvre bientôt. Sa place t’attend ici.', 'trace.goProgram': 'Aller au programme →', 'trace.viewProgram': 'Revoir le programme', 'trace.close': 'Fermer', 'trace.sealTag': 'Septième jour accompli', 'trace.added': 'Ajoutée à tes Traces · {date}', 'trace.continue': 'Continuer', 'trace.next': 'Ensuite : {name} →', 'trace.reflectFirst': 'D’abord écrire sur cette semaine', 'trace.seeAll': 'Voir mes Traces', 'trace.replayA11y': 'Rejouer le sceau', 'trace.earnedA11y': '{name}, obtenue', 'trace.lockedA11y': '{name}, pas encore parcouru', 'trace.soonA11y': '{name}, bientôt', 'trace.m.control': 'Le gouvernail. Tu ne choisis pas la mer ; tu tiens la barre.', 'trace.m.calm': 'La lampe. Dehors le vent ; dedans la flamme reste calme.', 'trace.m.anger': 'L’arc tendu. La flèche attend ; le délai t’appartient.', 'trace.m.regard': 'Le masque. Joue ton rôle ; les applaudissements regardent le public.', 'trace.m.time': 'Le cadran solaire. L’ombre avance ; aujourd’hui ne vient qu’une fois.', 'trace.m.grief': 'La branche et la feuille. La feuille tombe ; la branche s’en souvient.', 'trace.m.enough': 'L’épi de blé. Un épi, un pain. Assez.', 'trace.m.work': 'Le rayon et l’abeille. L’abeille fait son travail sans attendre d’applaudissements.', 'trace.m.patience': 'La figue. Une figue ne mûrit pas en une heure.', 'trace.m.criticism': 'L’enclume. Le marteau frappe ; l’enclume demeure.', 'trace.m.mortality': 'Le coquelicot. Il vit peu ; c’est pourquoi il est si rouge.', 'trace.m.uncertainty': 'La boussole. Tu ne connais pas la route ; tu gardes le cap.', 'trace.m.people': 'Le pont. Les deux rives restent séparées ; ce qui les relie, c’est toi qui le bâtis.', 'trace.m.body': 'La feuille de chêne. La branche qui résiste un peu au vent chaque jour ne se brise pas dans la tempête.', 'trace.m.newstart': 'Le soleil levant. Il se lève chaque matin ; il n’attend pas janvier.', 'trace.share': "Recommander à quelqu’un", 'trace.shareHint': "Partage la carte de cette pièce", 'trace.shareTag': "J’ai parcouru ce chemin", 'trace.shareInvite': "Il pourrait t’aider aussi.", 'trace.shareMsg': "J’ai terminé le programme de sept jours « {name} » sur Stoikos. Il pourrait t’aider aussi : https://stoikos.app", 'trace.shareNote': "Seule cette carte est partagée. Ce que tu as écrit reste sur ton téléphone.", 'trace.shareBtn': "Partager", 'trace.shareBack': "Retour",
    'progress.reflectionSub': "Les jours vides font aussi partie du chemin. Tu es revenu aujourd'hui — cela suffit.",
    'progress.emptyTitle': "Ton chemin laissera une trace ici.", 'progress.emptyBody': "Termine une séance de respiration ou un court exercice et il apparaîtra ici : combien de jours d'affilée, ta semaine et ce vers quoi tu reviens le plus. Tout reste sur cet appareil.",
    'progress.emptyBreath': "Respirer une minute", 'progress.emptyPractice': "Choisir un exercice",
    
    'progress.last7': '7 DERNIERS JOURS', 'progress.exBreakdown': 'DÉTAIL DES EXERCICES', 'progress.breathRow': 'Respiration',
    'progress.motivQuote': "Ce qui compte n'est pas combien de temps tu vis, mais comme tu vis.",
    'progress.motivAuthor': '— Sénèque',
    
    'progress.cancel': 'Annuler', 'progress.reset': 'Réinitialiser',
    'progress.langLabel': 'Langue',
    
    
    
    
    
    'notify.title': 'Rappels en douceur',
    'notify.webOnly': "Les rappels fonctionnent dans l'application mobile. Les navigateurs ne peuvent pas envoyer de notifications programmées.",
    'notify.hint': "Un rappel doux le matin et le soir. C’est toi qui choisis les heures.",
    
    'notify.denied': "L'autorisation de notification a été refusée. Tu peux l'activer dans les réglages du téléphone.",
    'programs.title': 'Programmes',
    'programs.subtitle': 'Parcours stoïciens de plusieurs jours',
    
    'programs.day': 'Jour',
    'programs.dayOf': 'Jour {n}/{total}',
    'programs.progress': '{done}/{total} jours',
    'programs.start': 'Commencer',
    'programs.continue': 'Continuer',
    'programs.review': 'Revoir',
    'programs.complete': '✓ Terminer ce jour',
    'programs.undo': '↩ Annuler',
    'programs.done': 'Terminé', 'programs.opensTomorrow': "S’ouvre demain", 'programs.tomorrowNote': "S’ouvre demain. Laisse à la pratique d’aujourd’hui le temps d’être vécue.",
    'programs.finished': '✦ Tu as terminé ce parcours !',
    'programs.reflectPrompt': "Qu'est-ce qui a changé en toi cette semaine ?",
    'programs.reflectHint': "Passe si tu veux — ce n'est pas obligatoire.",
    'programs.reflectPlaceholder': 'Quelques phrases suffisent…',
    'programs.reflectNote': 'Reste uniquement sur ton appareil.',
    'programs.reflectSave': 'Enregistrer dans le journal',
    'programs.reflectSkip': "Passer pour l'instant",
    'programs.reflectSaved': '✓ Écrit dans tes Réflexions',
    'programs.journalHeader': '{program} — réflexion de clôture',
    'programs.nextUp': 'Ensuite',
    'programs.allDone': 'Tu as terminé tous les parcours.',
    'programs.allDoneBody': "Un nouveau programme arrive chaque mois. D’ici là, la vraie pratique continue : de petites choses répétées chaque jour. Refaire un voyage déjà terminé, c’est aussi un chemin.", 'programs.soonTag': "Bientôt", 'programs.soonOn': "Disponible le {date}", 'programs.monthly': "Un nouveau programme chaque mois", 'programs.newTag': "Nouveau",
    'programs.toPractice': 'Aller à la pratique quotidienne',
    'programs.restart': '↻ Recommencer ce parcours',
    'programs.restartConfirm': 'Tu es sûr ? Touche encore — ta progression sera remise à zéro.',
    'about.terms': 'Conditions d’utilisation', 'about.manageSub': 'Gérer l’abonnement', 'data.backup': "Enregistrer une sauvegarde", 'data.restore': "Restaurer une sauvegarde", 'data.backupNote': "La sauvegarde enregistre ton journal dans un seul fichier (Fichiers, iCloud Drive, e-mail…). Sur un nouveau téléphone ou après une réinstallation, choisis ce fichier pour le récupérer. Rien de ce qui est écrit n’est effacé ; les notes du même jour sont ajoutées à la fin.", 'data.backupFailed': "La sauvegarde n’a pas pu être enregistrée. Réessaie.", 'data.restoreDone': "Réflexions de {n} jours restaurées.", 'data.restoreNothing': "Toutes les réflexions de cette sauvegarde sont déjà dans ton journal.", 'data.restoreFailed': "Ce fichier n’est pas une sauvegarde Stoikos ou n’a pas pu être lu. Rien n’a changé.", 'data.deleteAll': 'Supprimer toutes mes données', 'data.export': "Exporter mon journal", 'data.exportTitle': "Stoikos — Mes réflexions", 'data.exportEmpty': "Il n’y a pas encore de réflexion à exporter. Ce que tu écris dans le journal de l’écran Pratique s’accumule ici.", 'data.deleteAllMsg': 'Ton journal, ta progression, tes favoris et tes réglages sur cet appareil, ainsi que la mémoire du coach sur le serveur, seront supprimés définitivement. C’est irréversible. Ton abonnement n’est pas concerné.', 'data.deleteAllDone': 'Toutes tes données ont été supprimées.', 'data.deleteAllFailed': 'Suppression impossible : vérifie ta connexion et réessaie. Rien n’a été supprimé.',
    'programs.todayPractice': 'Pratique du jour', 'programs.eveningAsk': 'Question du soir',
    'home.allPrograms': 'Tous les programmes →',
    'memory.resetBtn': 'Réinitialiser la mémoire du coach', 'onboarding.replayBtn': 'Revoir l’introduction',
    'memory.resetTitle': 'Réinitialiser la mémoire',
    'memory.resetMsg': 'Tout ce que le coach retient de toi sera supprimé.',
    'memory.resetDone': 'La mémoire du coach a été effacée. Il repartira de zéro.',
    'memory.resetFailed': 'Échec de l\'effacement — vérifie ta connexion et réessaie.',
    'share.button': 'Partager',
    'wisdom.favorites': 'Favoris',
    'a11y.favAdd': "Ajouter aux favoris", 'a11y.favRemove': "Retirer des favoris", 'a11y.share': "Partager",
    'a11y.wheel': "Filtre : {v}. Balaie vers le haut ou le bas pour changer.",
    'wisdom.attribution': 'Les citations sont des adaptations simplifiées inspirées de sources stoïciennes antiques.',
    'mood.title': 'Qu’as-tu en tête aujourd’hui ?', 'mood.hint': 'Touche pour choisir', 'wisdom.segAuthor': 'Philosophe', 'wisdom.segMood': 'Humeur', 'wisdom.countLabel': 'citations', 'wisdom.empty': 'Aucune citation pour cette sélection.', 'wisdom.emptyFav': 'Pas encore de favoris. Touche le cœur d’une citation.',
    'mood.kaygi': 'Anxiété', 'mood.ofke': 'Colère', 'mood.yas': 'Deuil', 'mood.kabul': 'Acceptation', 'mood.kontrol': 'Contrôle',
    'mood.ic-huzur': 'Paix', 'mood.cesaret': 'Courage', 'mood.sukran': 'Gratitude', 'mood.sadelik': 'Simplicité',
    'mood.rowDesc': 'Citations stoïciennes selon ton humeur',
    'about.section': 'SUPPORT & À PROPOS', 'settings.dataSection': 'TES DONNÉES', 'settings.secLook': 'LANGUE ET APPARENCE', 'settings.secRemind': 'RAPPELS', 'settings.secExplore': 'DÉCOUVRIR', 'settings.localDataNote': "Ton journal, ta progression et tes favoris sont stockés uniquement sur cet appareil et ne sont pas sauvegardés sur nos serveurs. Si tu supprimes l’app, ils sont supprimés aussi. Ton abonnement est lié à ton compte Apple ou Google et peut être restauré.", 'about.share': "Partager l'app", 'about.rate': 'Noter',
    'about.instagram': 'Suivre sur Instagram', 'about.support': 'Support & contact', 'about.privacy': 'Confidentialité', 'about.about': 'À propos', 'about.version': 'Version',
    'about.shareMsg': "Stoikos — ton guide de vie stoïcien. Sagesse antique, le calme d'aujourd'hui :",
    'about.supportSubject': 'Stoikos — Support',
    'about.desc': "Stoikos apporte la sagesse pratique de la philosophie stoïcienne dans ton quotidien : pratiques quotidiennes, 164 citations, 12 concepts, un exercice de respiration et un coach IA.",
    'ch.cardName': 'Défi', 'ch.cardDesc': 'Écris & vote ta propre maxime stoïcienne',
    'ch.title': 'Défi', 'ch.subtitle': 'Les maximes stoïciennes de la communauté',
    'ch.top': 'Mieux notées', 'ch.new': 'Nouvelles', 'ch.write': '+ Écrire',
    'ch.empty': "Pas encore de maximes. Sois le premier !",
    'ch.writeTitle': 'Écris ta maxime stoïcienne', 'ch.placeholder': 'Ta propre maxime...',
    'ch.authorPlaceholder': 'Nom (optionnel)', 'ch.submit': 'Envoyer', 
    'ch.pending': '✓ Reçue ! Elle apparaîtra une fois approuvée.',
    'ch.rejected': 'Non approuvée :', 'ch.anon': 'Un stoïcien',
    'ch.hint': 'Les maximes les plus aimées montent en haut. Top 10 partageables, top 3 gagnent des prix !',
    'ch.approve': 'Approuver', 'ch.reject': 'Rejeter', 'ch.adminTitle': "File d'approbation", 'ch.adminEmpty': 'Aucune maxime en attente.',
    'admin.title': '🛠️ Admin', 'admin.hint': "Mot de passe admin pour la file d'approbation (propriétaire uniquement).",
    'admin.placeholder': 'Mot de passe admin', 'admin.open': "Ouvrir la file d'approbation",
  },

  // ════════════ ESPAÑOL ════════════
  es: {
    'notify.morning': "Mañana", 'notify.evening': "Noche", 'notify.earlier': "antes", 'notify.later': "más tarde",
    'help.title': "Cómo se usa", 'help.subtitle': "Toca una tarjeta para ver cómo funciona.", 'help.saved': "✓ Guardado", 'help.breath.title': "Flor de respiración", 'help.breath.line': "Un toque empieza, otro termina.", 'help.breath.s1': "Toca la flor: empieza la sesión.", 'help.breath.s2': "Inhala cuando la flor se abre, exhala cuando se cierra.", 'help.breath.s3': "Elige la duración debajo: 1, 3, 5 min o ∞. Toca de nuevo para terminar.", 'help.practice.title': "Práctica diaria", 'help.practice.line': "La casilla marca, la fila explica.", 'help.practice.s1': "Toca la casilla: ejercicio hecho.", 'help.practice.s2': "Toca la fila: lee el ejercicio.", 'help.practice.s3': "¿Tocaste por error? «Deshacer» en la barra de abajo.", 'help.programs.title': "Programas", 'help.programs.line': "Un paso al día; el siguiente se abre después.", 'help.programs.s1': "Elige un programa y abre el día 1.", 'help.programs.s2': "Lee, haz la práctica, piensa en la pregunta de la noche.", 'help.programs.s3': "Toca «Completar este día» y se abre el siguiente.", 'help.coach.title': "Coach", 'help.coach.line': "Escribe lo que llevas dentro; responde con una mirada estoica.", 'help.coach.s1': "Escribe o toca una de las sugerencias.", 'help.coach.s2': "La insignia de arriba muestra tus preguntas restantes.", 'help.coach.s3': "El coach es una IA, no una terapia.", 'help.wisdom.title': "Sabiduría", 'help.wisdom.line': "Desliza la rueda o toca un nombre.", 'help.wisdom.s1': "Elige Filósofo o Estado de ánimo.", 'help.wisdom.s2': "Desliza la rueda o toca un nombre: la lista se filtra.", 'help.wisdom.s3': "♡ para guardar, ↗ para compartir como una tarjeta bonita.", 'help.journal.title': "Diario", 'help.journal.line': "Unas frases sobre la pregunta de la noche; se guarda solo.", 'help.journal.s1': "Responde a la pregunta de la noche en la pantalla Práctica.", 'help.journal.s2': "Lo que escribes se guarda solo; «Historial →» abre los anteriores.", 'help.journal.s3': "Ajustes → Tus datos → «Exportar mi diario».", 'tip.label': "Consejo", 'tip.gotIt': "Entendido", 'tip.once': "Este consejo se muestra solo una vez.", 'tip.home': "Toca la flor una vez: empieza la respiración. Toca de nuevo para terminar.", 'tip.practice': "La casilla: hecho. La fila: leer el ejercicio.", 'tip.wisdom': "Desliza la rueda con el dedo o toca un nombre.", 'tip.programs': "Al terminar un día se abre el siguiente. «Donde lo dejaste» en el inicio te lleva al día correcto.",
    'coach.thinkingA11y': "El coach está pensando", 
    'journal.view': "Ver →", 'journal.rowHint': "Tus reflexiones del diario y de los programas, por fecha.",
    'font.title': "Tipografía", 'size.title': "Tamaño del texto", 'size.normal': "Normal", 'size.large': "Grande", 'font.klasik': "Clásica", 'font.kitap': "Libro", 'font.yumusak': "Suave", 'font.klasikD': "Antigua, tallada en piedra", 'font.kitapD': "Para leer largo rato", 'font.yumusakD': "Redondeada, cercana",
    'theme.title': "Apariencia", 'theme.auto': "Automático", 'theme.autoD': "Egeo de día, Azul noche por la tarde", 'theme.ege': "Egeo", 'theme.egeD': "Crema y azul mar", 'theme.zeytin': "Oliva", 'theme.zeytinD': "Crema y verde salvia", 'theme.gece': "Azul noche", 'theme.geceD': "Azul marino, descansa la vista", 'theme.classic': "Clásico", 'theme.classicD': "Negro y oro, el original", 'theme.pickTitle': "Elige tus colores", 'theme.pickDesc': "Puedes cambiarlo luego en Ajustes.",
    'wp.title': "La vida en semanas", 'wp.subtitle': "Memento mori. Cada punto es una semana.", 'wp.rowHint': "Un fondo memento mori personal para tu pantalla de bloqueo.", 'wp.birth': "Nacimiento", 'wp.life': "Vida", 'wp.years': "{n} años", 'wp.look': "Aspecto", 'wp.theme.gold': "Oro", 'wp.theme.marble': "Mármol", 'wp.theme.night': "Noche", 'wp.theme.parch': "Pergamino", 'wp.numbers': "Mostrar números", 'wp.numbersHint': "Desactivado, tu edad y tus semanas conscientes no se ven; ideal para compartir.", 'wp.sunday': "Recordármelo cada domingo", 'wp.sundayHint': "Domingo 20:30: un breve repaso de tu semana y un recordatorio para renovarlo.", 'wp.save': "Guardar", 'wp.share': "Compartir", 'wp.privacy': "Tu fecha de nacimiento se queda solo en este teléfono; no se envía a ningún sitio.", 'wp.caption': "Cada punto, una semana. El que brilla: esta semana.", 'wp.saveHint': "En la ventana que se abre, toca «Guardar imagen». Luego en Fotos: Compartir → «Usar como fondo».", 'wp.downloaded': "Imagen descargada. Elígela en Ajustes → Fondo de pantalla de tu teléfono.", 'wp.failed': "No se pudo preparar la imagen. ¿Lo intentas otra vez?", 'wp.shareText': "Cada punto, una semana. ✦ Stoikos · https://stoikos.app", 'wp.denied': "No se dio permiso de notificaciones. Puedes activarlo para Stoikos en los ajustes del teléfono.", 'wp.months': "Enero,Febrero,Marzo,Abril,Mayo,Junio,Julio,Agosto,Septiembre,Octubre,Noviembre,Diciembre", 'wp.prevMonth': "Mes anterior", 'wp.nextMonth': "Mes siguiente", 'wp.prevYear': "Año anterior", 'wp.nextYear': "Año siguiente", 'wp.intent': "No se trata de asustar, sino de ver lo que vale hoy.", 'wp.stat': "{lived} / {total} semanas", 'wp.statActive': " · {n} conscientes", 'wp.captionRing': "Anillos: las semanas vividas con conciencia.",
    'tabs.home': 'Inicio', 'tabs.practice': 'Práctica', 'tabs.coach': 'Coach', 'tabs.wisdom': 'Sabiduría', 'tabs.progress': 'Progreso',
    'unit.min': 'min',

    'setup.tagline': 'Tu guía de vida estoica',
    
    
    
    

    
    
    
    'home.quoteLabel': 'CITA DEL DÍA',
    'together.title': 'Respirar juntos', 'together.soon': 'en {n} min', 'together.live': 'Ahora', 'together.cardBody': 'Esta noche a las 21:00, un minuto junto a todos.', 'together.cardLive': 'Ahora mismo se respira juntos. Únete.', 'together.yesterday': 'Ayer se unieron {n} personas.', 'together.remind': 'Recordármelo', 'together.reminded': 'Recordatorio activo', 'together.join': 'Unirme', 'together.later': 'Esta noche no', 'together.tapStart': 'Toca para empezar', 'together.nowCount': 'personas respiran contigo ahora mismo', 'together.todayCount': 'personas respiraron juntas esta noche', 'together.alone': 'Cada noche a las 21:00, juntos.', 'together.doneWith': 'Esta noche respiraste un minuto junto a {n} personas.', 'together.doneSolo': 'Respiraste un minuto.', 'together.evening': 'Noche {n}', 'together.again': 'Mañana a las 21:00, otra vez.', 'together.setTitle': 'Respirar juntos', 'together.setHint': 'Cada noche a las 20:58: dos minutos después, un minuto de respiración con todos.', 'together.lights': 'Cada luz es una persona que respira contigo ahora mismo.', 'together.offline': 'No se pudo obtener la cifra. Puedes respirar igualmente.',
    'stoa.welcome': 'Bienvenido a la Stoa.', 'stoa.memberNo': 'Miembro n.º', 'stoa.founder': 'Miembro fundador', 'stoa.joined': 'Te has unido a una conversación que empezó hace 2.300 años bajo un pórtico de Atenas.', 'stoa.start': 'Empezar', 'stoa.pulseMany': 'Hoy en la Stoa: {n} personas practicaron · desde {c} países', 'stoa.pulseFew': 'Hoy en la Stoa: personas de {c} países practicaron', 'stoa.today': 'Hoy en la Stoa', 'stoa.breath': 'respiraron', 'stoa.program': 'terminaron un día de programa', 'stoa.journal': 'escribieron una reflexión', 'stoa.early': 'La Stoa se está construyendo. Eres de los primeros.', 'stoa.countriesN': 'desde {n} países', 'stoa.more': 'y {n} países más', 'stoa.privacy': 'No se guarda quién hizo qué; solo totales.', 'stoa.weekTop': 'La cita más querida de la semana', 'stoa.savedBy': '{n} personas guardaron esta cita', 'stoa.savedYou': 'Tú y {n} más la guardaron', 'stoa.memberRow': 'Tu membresía en la Stoa', 'stoa.pulseA11y': 'Hoy en la Stoa, detalles',
    'home.streak': 'RACHA DIARIA',
    'home.greetMorn': 'Buenos días, un comienzo sereno.', 'home.greetEve': 'Buenas tardes, ve más despacio.',
    'home.resume': 'DONDE LO DEJASTE', 'home.startJourney': 'EMPIEZA UN CAMINO', 'home.openStep': 'Abrir el paso de hoy →', 'home.startProgram': 'Empezar →', 'home.moodLink': '{n} citas sobre {theme} →', 'home.practiceShort': '{done}/{total} ejercicios', 'home.coachShort': 'Escribe lo que te preocupa',
    'home.continuity': 'CONTINUIDAD',
    'home.breathDone': 'Bien hecho', 'home.breathTitle': 'Detente un momento', 
    

    'onb.intro': 'Sabiduría antigua, la calma de hoy.', 'onb.langPrompt': 'Elige tu idioma',
    'practice.calmCount': 'Prácticas hechas hoy: {n}.', 'practice.foldDone': '{n}/{total} hechas', 'practice.writing': 'Escribiendo…', 'practice.savedDevice': 'Guardado en tu dispositivo', 'practice.sendCoach': 'Enviar al coach', 'practice.sentCoach': 'Enviado al coach', 'practice.sendRetry': 'No se envió · Reintentar', 'practice.consentAsk': '¿Quieres que tu coach lea estas reflexiones para conocerte mejor?', 'practice.consentYes': 'Sí, que las lea', 'practice.consentNo': 'No, que queden en mi dispositivo', 'practice.consentOnce': 'Lo preguntamos una vez; puedes cambiarlo en Ajustes → Tus datos.', 'settings.journalCoach': 'El coach puede leer mi diario',
    'onb.next': 'Siguiente', 'onb.begin': 'Empezar', 'onb.skip': 'Saltar',
    // Açılış (Eşik + Bugün satırı) ve İlk nefes — 30 Kasım 2026
    'intro.skip': "Saltar la introducción", 'intro.todayDay': "{title} · Día {n} · 1 min", 'intro.todayTomorrow': "Hoy ya lo viviste. El día {n} se abre mañana.",
    'fb.hold': "Mantén pulsado e inspira", 'fb.inhale': "Inspira…", 'fb.release': "Ahora suelta y espira despacio",
    'fb.exhale': "Espira despacio…", 'fb.idle': "Apoya el dedo en el círculo", 'fb.short': "Mantén un poco más",
    'fb.together': "Hagámoslo juntos", 'fb.question': "¿Qué es lo único que está en tus manos hoy?", 'fb.questionSub': "No hace falta escribirlo. Tenlo presente.",
    'fb.continue': "Continuar", 'fb.skip': "Omitir por ahora", 'fb.a11y': "Círculo de respiración",
    'fb.a11yHint': "Toca para respirar una vez juntos",
    'onb.p1t': 'Práctica diaria', 'onb.p1d': 'Intención matutina, reflexión nocturna. Breves ejercicios, notas en tu diario, sigue tu progreso.',
    'onb.p2t': 'Coach estoico', 'onb.p2d': "Escribe lo que llevas dentro; un coach de IA que piensa como los estoicos te escucha sin juzgar. Algunas preguntas gratis, ilimitado con Plus.",
    'onb.p3t': 'Sabiduría y Respiración', 'onb.p3d': '164 citas (por filósofo o ánimo), 12 conceptos y una flor de respiración que se abre con un toque — detente un momento.',
    'onb.p4t': 'Recordatorios suaves', 'onb.remind': 'Activar recordatorios', 'onb.remindOn': '✓ Activado',
    'home.breathHold': "Sostén", 'breath.rhythm': "Ritmo de respiración", 'breath.calm': "Calma", 'breath.sleep': "Dormir", 'breath.box': "Caja", 'breath.calmD': "Inhala 4,5 · exhala 4,5", 'breath.sleepD': "Inhala 4 · sostén 7 · exhala 8", 'breath.boxD': "Inhala 4 · sostén 4 · exhala 4 · sostén 4", 'home.breathTap': 'Toca para empezar', 'home.breathStop': 'Toca para terminar', 'home.breathCount': '{n} respiraciones', 'home.breathMin': '{n} min', 'home.breathNoLimit': 'Sin límite', 'home.breathIn': 'Inhala', 'home.breathOut': 'Exhala',

    'practice.allDone': '✦ Todas las prácticas completadas — ¡bien hecho!',
    'practice.calmTitle': 'Comienza el día con intención.',
    'practice.calmTitleEve': 'Cierra el día con calma.',
    'practice.readMore': 'Seguir leyendo →', 'practice.closeSub': 'No tienes que hacerlo todo hoy.',
    'practice.morningTag': 'MAÑANA', 'practice.morningTitle': 'Empezar el día',
    'practice.eveningTag': 'TARDE', 'practice.eveningTitle': 'Cerrar el día',
    'practice.yesterdayTag': 'AYER ESCRIBISTE', 'practice.yesterdayAsk': '¿Y hoy?', 'health.title': 'Guardar en {app}', 'health.hint': 'Añade las sesiones de respiración de más de un minuto a tus minutos de atención plena en {app}. Solo escritura: no se lee ninguno de tus datos de salud.', 'health.askBody': '¿Añadir estos minutos de respiración a tus minutos de atención plena en {app}? Solo escribimos; nunca leemos tus datos de salud.', 'health.allow': 'Sí, añadir', 'health.notNow': 'Ahora no', 'health.denied': 'No se concedió acceso a {app}. Puedes activarlo en los ajustes del teléfono.', 'practice.journalTag': 'REFLEXIÓN DIARIA', 'practice.journalHistory': 'Historial →', 'practice.journalConsentNote': 'Si está activado, una nota se envía al servicio de coach IA (en el extranjero) solo cuando tocas «Enviar al coach». Si está desactivado, queda solo en tu dispositivo.', 'journal.monthStats': 'Días con nota: {d} · Palabras: {w}', 'journal.topWords': 'Palabras más usadas', 'journal.title': 'Tus reflexiones', 'journal.subtitle': 'Notas que te dejaste en días pasados.', 'journal.empty': 'Aún no hay reflexiones. Deja una nota desde la pantalla de Práctica.',
    'practice.journalPlaceholder': 'Escribe aquí los pensamientos de hoy...',
    'practice.conceptTag': 'CONCEPTO DEL DÍA',
    'practice.segToday': "Hoy", 'practice.segPrograms': "Programas", 'practice.programsIntro': "Recorridos de siete días: cada día una lectura, una práctica y una pregunta de la noche.", 'practice.allJourneys': "Todos los recorridos · {n}", 'practice.tracesLink': "Huellas {n} / {total} →", 'sieve.focusHint': "Toca uno: será tu paso de hoy.", 'sieve.focusTag': "El paso de hoy", 'sieve.focusSet': "Te espera en Práctica. Empieza hoy por ahí.", 'practice.focusTitle': "El paso de hoy", 'practice.focusFrom': "Del Tamiz estoico", 'practice.focusDone': "Hecho", 'practice.focusRemove': "Quitar", 
    'practice.toastDone': "{name}: hecho",
    'practice.toastUndone': "{name}: desmarcado",
    'practice.undoShort': "Deshacer",
    'practice.doneToday': "Hecho hoy",
    'practice.unmark': "Desmarcar",
    'practice.markA11y': "{name}, marcar como hecho",
    'practice.openA11y': "{name}, abrir ejercicio",
    'practice.close': "Cerrar",
    'practice.complete': '✓ Marcar como hecho',
    

    'coach.title': 'Coach estoico', 'coach.active': 'Contigo', 'coach.subtitle': 'Con la sabiduría de Epicteto, sin prisa',
    'coach.newChat': 'Nueva conversación', 'coach.send': 'Enviar',
    'coach.topics': 'TAMBIÉN PODRÍAMOS HABLAR DE', 'coach.inputLabel': 'ESCRIBE LO QUE SIENTES', 'coach.placeholder': 'Sin prisa, cuando estés listo…',
    'coach.connError': 'Ocurrió un error de conexión. Inténtalo de nuevo.',
    'coach.weekLeft': '{n} preguntas esta semana', 'coach.weekLast': 'Última pregunta de la semana', 'coach.resetsOn': 'Se renueva el {day}', 'coach.lastWarning': 'Última pregunta de la semana — vuelve a abrirse el {day}.', 'coach.weekEndedTitle': 'Usaste las {n} preguntas de esta semana.', 'coach.weekEndedBody': 'Vuelve a abrirse el {day}. Tu coach recuerda lo que hablaron; seguirán donde lo dejaron.', 'coach.plusCta': 'Conversación ilimitada · Prueba Plus gratis 14 días', 'coach.whileWaiting': 'MIENTRAS ESPERAS', 'coach.writeReflection': 'Escribir una reflexión', 'coach.continueProgram': 'Seguir tu programa',
    'sieve.entryTitle': "¿Mente revuelta?", 'sieve.entrySub': "El Tamiz estoico · 30 segundos", 'sieve.name': "El Tamiz estoico", 'sieve.step': "{n} / 3", 'sieve.close': "Cerrar", 'sieve.writeTitle': "¿Qué tienes en mente?", 'sieve.writeBody': "Escribe breve. Hasta cinco cosas. Lo que escribes aquí no sale de tu teléfono.", 'sieve.inputLabel': "Algo en tu mente", 'sieve.placeholder': "p. ej. la reunión de mañana", 'sieve.add': "Añadir", 'sieve.remove': "Quitar", 'sieve.emptyHint': "¿No sabes qué escribir? Una tarea de mañana, lo que alguien piensa, una factura… Escribe lo primero que llegue.", 'sieve.examples': "Probar con ejemplos →", 'sieve.examplesList': "Cómo saldrá la reunión de mañana|Lo que los demás piensan de mí|Preparar mi presentación|La subida del alquiler", 'sieve.count': "{n} / 5", 'sieve.toSort': "Pasar por el tamiz", 'sieve.sortTitle': "¿Qué depende de ti?", 'sieve.sortBody': "Toca una piedra y elige su lugar. O arrástrala a una zona de abajo.", 'sieve.mine': "Depende de mí", 'sieve.notMine': "No depende de mí", 'sieve.zoneIn': "Depende de mí", 'sieve.zoneOut': "No depende de mí", 'sieve.zoneInHint': "Lo que puedes hacer se queda aquí.", 'sieve.zoneOutHint': "Lo que sueltas se deshace aquí.", 'sieve.released': "Soltado: {n}", 'sieve.more': "+{n} más", 'sieve.emptyField': "El tamiz está vacío.", 'sieve.clearTitle': "Lo has soltado.", 'sieve.clearSub': "Ahora céntrate solo en esto.", 'sieve.clearNone': "Hoy solo una cosa depende de ti: soltar.", 'sieve.coach': "Hablarlo con el coach", 'sieve.coachNote': "Seleccionados: {n}. Van al cuadro de mensaje del coach; enviarlo depende de ti.", 'sieve.coachDraft': "Vengo del Tamiz estoico. Lo que depende de mí: {list}. ¿Cómo puedo centrarme en esto?", 'sieve.save': "Guardar en mis reflexiones", 'sieve.saved': "Añadido a tus reflexiones", 'sieve.again': "Volver a tamizar", 'sieve.done': "Listo", 'sieve.jLet': "Lo que solté", 'sieve.stoneHint': "Toca y luego elige su lugar", 'sieve.letTitle': "Lo que soltaste", 'sieve.letHint': "¿Te cuesta soltar algo? Márcalo y también irá al coach.", 'sieve.coachDraftLet': "Vengo del Tamiz estoico. Lo que me cuesta soltar: {let}. ¿Cómo puedo soltarlo?", 'sieve.coachDraftBoth': "Vengo del Tamiz estoico. Lo que depende de mí: {list}. Lo que me cuesta soltar: {let}. ¿Cómo lo afronto?", 'tip.sieve': "Anota en pocas palabras lo que te ronda. Luego, para cada cosa, una pregunta: ¿depende de ti?", 'tip.sieveSort': "Toca una piedra y elige «Depende de mí» o «No depende de mí». O arrástrala a una zona de abajo.", 'tip.coach': "Escribe aquí lo que tienes en mente o elige un tema arriba. El coach recuerda tus conversaciones.", 'tip.progress': "Respiración, ejercicio o reflexión: cada uno cuenta para tu día. Los ajustes están en ⚙, arriba a la derecha.",
    'coach.remaining': 'Te quedan {n} preguntas gratuitas', 'coach.quotaEnded': 'Preguntas gratuitas agotadas',
    'coach.disclaimer': "El coach es una IA. Para generar respuestas, tus mensajes se envían a través de nuestro servidor a Anthropic (Claude). No es terapia; en una emergencia, llama al número de emergencias local.",
    'coach.resetTitle': "¿Borrar el chat?", 'coach.resetMsg': "Se borrará la conversación de esta pantalla. Lo que el coach recuerda de ti se borra aparte en Ajustes → Reiniciar memoria del coach.",
    'coach.tooFast': 'Vas deprisa. Tómate un momento — deja que las palabras asienten.',
    'coach.dailyLimit': 'Has alcanzado el límite de hoy. Mañana estaré aquí de nuevo.',
    'paywall.title': 'Stoikos Plus',
    'paywall.subtitle': 'PARA IR MÁS HONDO',
    'paywall.price': '$6,99 / mes',
    'paywall.frequency': '14 días gratis, luego cada mes',
    'paywall.frequencyAnnual': '14 días gratis, luego cada año',
    'paywall.planMonthly': 'Mensual',
    'paywall.planAnnual': 'Anual',
    'paywall.priceAnnual': '$49,99 / año',
    'paywall.perMonth': '$4,17 / mes',
    'paywall.save': 'Ahorra 40%',
    'paywall.body': 'Esta parte se abre con Stoikos Plus.',
    'paywall.f1': 'El coach estoico — una conversación continua que te recuerda',
    'paywall.f2': 'Todos los programas — recorridos guiados de varios días',
    'paywall.f3': 'Los conceptos narrados en voz alta',
    'paywall.f4': "Un programa nuevo cada mes",
    'paywall.stillFree': 'Las citas, conceptos, filósofos, la respiración y la práctica diaria siguen siendo gratis — siempre.',
    'paywall.termsNote': 'Al iniciar la prueba, acepto la Política de privacidad y los Términos de servicio.',
    'paywall.cta': 'PROBAR GRATIS',
    'paywall.soon': 'PRÓXIMAMENTE',
    'paywall.close': 'Ahora no',
    'plus.badge': 'PLUS',
    'plus.unlock': 'Desbloquear con Plus',

    'wisdom.title': 'Enseñanzas antiguas, la vida de hoy.', 
    'wisdom.tabQuotes': 'Citas', 'wisdom.tabConcepts': 'Conceptos', 'wisdom.tabPhilosophers': 'Filósofos', 'wisdom.philoContribution': 'Aporte al estoicismo', 'wisdom.all': 'Todas',
    'wisdom.more': 'Leer más →', 'wisdom.exampleLabel': 'EJEMPLO', 'wisdom.practiceLabel': 'EN LA PRÁCTICA', 'wisdom.close': 'Cerrar',

    'settings.title': 'Ajustes', 'settings.subtitle': 'Gestiona tus preferencias aquí.', 'progress.title': 'Tu camino se construye en silencio.', 'progress.subtitle': 'Los números no son una carrera — solo el rastro del camino que recorriste.',
    'progress.streak': 'DÍAS SEGUIDOS', 'progress.streakUnit': 'días',
    'progress.thisWeek': 'ESTA SEMANA', 
    'progress.totalMoments': 'MOMENTOS TOTALES',
    'trace.title': 'Huellas', 'trace.sub': 'Una moneda por cada programa que terminas.', 'trace.tag': 'Camino recorrido', 'trace.lockedTag': 'Aún no recorrido', 'trace.soonTag': 'Pronto', 'trace.coinTitle': 'Moneda: {name}', 'trace.walked': 'Recorriste este camino el {date}.', 'trace.walkedNoDate': 'Recorriste este camino.', 'trace.lockedBody': 'Esta moneda será tuya el séptimo día de «{name}».', 'trace.soonBody': 'Este programa abre pronto. Su lugar te espera aquí.', 'trace.goProgram': 'Ir al programa →', 'trace.viewProgram': 'Volver a ver el programa', 'trace.close': 'Cerrar', 'trace.sealTag': 'Séptimo día completado', 'trace.added': 'Añadida a tus Huellas · {date}', 'trace.continue': 'Continuar', 'trace.next': 'Siguiente: {name} →', 'trace.reflectFirst': 'Antes, escribir sobre esta semana', 'trace.seeAll': 'Ver mis Huellas', 'trace.replayA11y': 'Repetir el sello', 'trace.earnedA11y': '{name}, obtenida', 'trace.lockedA11y': '{name}, aún no recorrido', 'trace.soonA11y': '{name}, pronto', 'trace.m.control': 'El timón. No eliges el mar; sostienes el timón.', 'trace.m.calm': 'La lámpara. Fuera sopla el viento; dentro la llama sigue en calma.', 'trace.m.anger': 'El arco tenso. La flecha espera; la demora es tuya.', 'trace.m.regard': 'La máscara. Haz tu papel; el aplauso es cosa del público.', 'trace.m.time': 'El reloj de sol. La sombra avanza; el hoy llega una sola vez.', 'trace.m.grief': 'Rama y hoja. La hoja cae; la rama la recuerda.', 'trace.m.enough': 'La espiga. Una espiga, un pan. Basta.', 'trace.m.work': 'Panal y abeja. La abeja hace su trabajo sin esperar aplausos.', 'trace.m.patience': 'El higo. Un higo no madura en una hora.', 'trace.m.criticism': 'El yunque. El martillo golpea; el yunque permanece.', 'trace.m.mortality': 'La amapola. Vive poco; por eso es tan roja.', 'trace.m.uncertainty': 'La brújula. No conoces el camino; mantienes el rumbo.', 'trace.m.people': 'El puente. Las orillas siguen separadas; lo que las une lo construyes tú.', 'trace.m.body': 'La hoja de roble. La rama que resiste un poco al viento cada día no se quiebra en la tormenta.', 'trace.m.newstart': 'El sol naciente. Sale cada mañana; no espera a enero.', 'trace.share': "Recomendárselo a alguien", 'trace.shareHint': "Comparte la tarjeta de esta moneda", 'trace.shareTag': "Recorrí este camino", 'trace.shareInvite': "Quizá te ayude a ti también.", 'trace.shareMsg': "Terminé el programa de siete días «{name}» en Stoikos. Quizá te ayude a ti también: https://stoikos.app", 'trace.shareNote': "Solo se comparte esta tarjeta. Lo que escribiste se queda en tu teléfono.", 'trace.shareBtn': "Compartir", 'trace.shareBack': "Volver",
    'progress.reflectionSub': 'Los días vacíos también son parte del camino. Hoy volviste — con eso basta.',
    'progress.emptyTitle': "Tu camino dejará huella aquí.", 'progress.emptyBody': "Termina una sesión de respiración o un ejercicio corto y aparecerá aquí: cuántos días seguidos, tu semana y a qué vuelves más. Todo se queda en este dispositivo.",
    'progress.emptyBreath': "Respirar un minuto", 'progress.emptyPractice': "Elegir un ejercicio",
    
    'progress.last7': 'ÚLTIMOS 7 DÍAS', 'progress.exBreakdown': 'DESGLOSE DE EJERCICIOS', 'progress.breathRow': 'Respiración',
    'progress.motivQuote': 'No importa cuánto vivas, sino qué tan bien.',
    'progress.motivAuthor': '— Séneca',
    
    'progress.cancel': 'Cancelar', 'progress.reset': 'Reiniciar',
    'progress.langLabel': 'Idioma',
    
    
    
    
    
    'notify.title': 'Recordatorios suaves',
    'notify.webOnly': 'Los recordatorios funcionan en la aplicación móvil. Los navegadores no pueden enviar notificaciones programadas.',
    'notify.hint': "Un toque suave por la mañana y por la noche. Tú eliges la hora.",
    
    'notify.denied': 'Se denegó el permiso de notificaciones. Puedes activarlo en los ajustes del teléfono.',
    'programs.title': 'Programas',
    'programs.subtitle': 'Recorridos estoicos de varios días',
    
    'programs.day': 'Día',
    'programs.dayOf': 'Día {n}/{total}',
    'programs.progress': '{done}/{total} días',
    'programs.start': 'Empezar',
    'programs.continue': 'Continuar',
    'programs.review': 'Repasar',
    'programs.complete': '✓ Completar este día',
    'programs.undo': '↩ Deshacer',
    'programs.done': 'Completado', 'programs.opensTomorrow': "Se abre mañana", 'programs.tomorrowNote': "Se abre mañana. Dale tiempo a la práctica de hoy para vivirla.",
    'programs.finished': '✦ ¡Completaste este recorrido!',
    'programs.reflectPrompt': '¿Qué cambió en ti esta semana?',
    'programs.reflectHint': 'Sáltatelo si quieres — no es obligatorio.',
    'programs.reflectPlaceholder': 'Bastan unas pocas frases…',
    'programs.reflectNote': 'Se queda solo en tu dispositivo.',
    'programs.reflectSave': 'Guardar en el diario',
    'programs.reflectSkip': 'Saltar por ahora',
    'programs.reflectSaved': '✓ Escrito en tus Reflexiones',
    'programs.journalHeader': '{program} — reflexión de cierre',
    'programs.nextUp': 'A continuación',
    'programs.allDone': 'Has completado todos los recorridos.',
    'programs.allDoneBody': "Cada mes llega un programa nuevo. Mientras tanto, la práctica de verdad continúa: cosas pequeñas repetidas cada día. Volver a recorrer un viaje ya terminado también es un camino.", 'programs.soonTag': "Próximamente", 'programs.soonOn': "Disponible el {date}", 'programs.monthly': "Un programa nuevo cada mes", 'programs.newTag': "Nuevo",
    'programs.toPractice': 'Ir a la práctica diaria',
    'programs.restart': '↻ Volver a empezar este recorrido',
    'programs.restartConfirm': '¿Seguro? Toca otra vez — tu progreso se reiniciará.',
    'about.terms': 'Condiciones de uso', 'about.manageSub': 'Gestionar suscripción', 'data.backup': "Guardar una copia", 'data.restore': "Restaurar copia", 'data.backupNote': "La copia guarda tu diario en un solo archivo (Archivos, iCloud Drive, correo…). En un teléfono nuevo o tras reinstalar, elige ese archivo para recuperarlo. No se borra nada de lo escrito; las notas del mismo día se añaden al final.", 'data.backupFailed': "No se pudo guardar la copia. Inténtalo de nuevo.", 'data.restoreDone': "Reflexiones de {n} días restauradas.", 'data.restoreNothing': "Todas las reflexiones de esta copia ya están en tu diario.", 'data.restoreFailed': "Este archivo no es una copia de Stoikos o no se pudo leer. No se ha cambiado nada.", 'data.deleteAll': 'Eliminar todos mis datos', 'data.export': "Exportar mi diario", 'data.exportTitle': "Stoikos — Mis reflexiones", 'data.exportEmpty': "Todavía no hay reflexiones para exportar. Lo que escribas en el diario de la pantalla Práctica se reúne aquí.", 'data.deleteAllMsg': 'Tu diario, tu progreso, tus favoritos y tus ajustes en este dispositivo, y la memoria del coach en el servidor, se eliminarán para siempre. No se puede deshacer. Tu suscripción no se ve afectada.', 'data.deleteAllDone': 'Se eliminaron todos tus datos.', 'data.deleteAllFailed': 'No se pudo eliminar: revisa tu conexión e inténtalo de nuevo. No se eliminó nada.',
    'programs.todayPractice': 'Práctica de hoy', 'programs.eveningAsk': 'Pregunta para la noche',
    'home.allPrograms': 'Todos los programas →',
    'memory.resetBtn': 'Reiniciar memoria del coach', 'onboarding.replayBtn': 'Ver la introducción de nuevo',
    'memory.resetTitle': 'Reiniciar memoria',
    'memory.resetMsg': 'Se eliminará todo lo que el coach recuerda sobre ti.',
    'memory.resetDone': 'La memoria del coach se ha borrado. Empezará de cero.',
    'memory.resetFailed': 'No se pudo borrar — revisa tu conexión e inténtalo de nuevo.',
    'share.button': 'Compartir',
    'wisdom.favorites': 'Favoritos',
    'a11y.favAdd': "Añadir a favoritos", 'a11y.favRemove': "Quitar de favoritos", 'a11y.share': "Compartir",
    'a11y.wheel': "Filtro: {v}. Desliza arriba o abajo para cambiar.",
    'wisdom.attribution': 'Las citas son adaptaciones simplificadas inspiradas en fuentes estoicas antiguas.',
    'mood.title': '¿Qué tienes en mente hoy?', 'mood.hint': 'Toca para elegir', 'wisdom.segAuthor': 'Filósofo', 'wisdom.segMood': 'Ánimo', 'wisdom.countLabel': 'citas', 'wisdom.empty': 'No hay citas para esta selección.', 'wisdom.emptyFav': 'Aún no tienes favoritas. Toca el corazón de una cita.',
    'mood.kaygi': 'Ansiedad', 'mood.ofke': 'Ira', 'mood.yas': 'Duelo', 'mood.kabul': 'Aceptación', 'mood.kontrol': 'Control',
    'mood.ic-huzur': 'Paz', 'mood.cesaret': 'Valor', 'mood.sukran': 'Gratitud', 'mood.sadelik': 'Sencillez',
    'mood.rowDesc': 'Citas estoicas según cómo te sientes',
    'about.section': 'SOPORTE Y ACERCA DE', 'settings.dataSection': 'TUS DATOS', 'settings.secLook': 'IDIOMA Y APARIENCIA', 'settings.secRemind': 'RECORDATORIOS', 'settings.secExplore': 'DESCUBRE', 'settings.localDataNote': "Tu diario, tu progreso y tus favoritos se guardan solo en este dispositivo y no se copian en nuestros servidores. Si borras la app, también se borran. Tu suscripción está vinculada a tu cuenta de Apple o Google y puede restaurarse.", 'about.share': 'Compartir la app', 'about.rate': 'Valorar',
    'about.instagram': 'Síguenos en Instagram', 'about.support': 'Soporte y contacto', 'about.privacy': 'Privacidad', 'about.about': 'Acerca de', 'about.version': 'Versión',
    'about.shareMsg': 'Stoikos — tu guía de vida estoica. Sabiduría antigua, la calma de hoy:',
    'about.supportSubject': 'Stoikos — Soporte',
    'about.desc': 'Stoikos lleva la sabiduría práctica de la filosofía estoica a tu día a día: prácticas diarias, 164 citas, 12 conceptos, un ejercicio de respiración y un coach de IA.',
    'ch.cardName': 'Reto', 'ch.cardDesc': 'Escribe y vota tu propia máxima estoica',
    'ch.title': 'Reto', 'ch.subtitle': 'Las máximas estoicas de la comunidad',
    'ch.top': 'Mejor valoradas', 'ch.new': 'Nuevas', 'ch.write': '+ Escribir',
    'ch.empty': '¡Aún no hay máximas. Sé el primero!',
    'ch.writeTitle': 'Escribe tu máxima estoica', 'ch.placeholder': 'Tu propia máxima...',
    'ch.authorPlaceholder': 'Nombre (opcional)', 'ch.submit': 'Enviar', 
    'ch.pending': '✓ ¡Recibida! Aparecerá una vez aprobada.',
    'ch.rejected': 'No aprobada:', 'ch.anon': 'Un estoico',
    'ch.hint': '¡Las máximas más votadas suben arriba. El top 10 se puede compartir, el top 3 gana premios!',
    'ch.approve': 'Aprobar', 'ch.reject': 'Rechazar', 'ch.adminTitle': 'Cola de aprobación', 'ch.adminEmpty': 'No hay máximas pendientes.',
    'admin.title': '🛠️ Admin', 'admin.hint': 'Contraseña de admin para la cola de aprobación (solo el propietario).',
    'admin.placeholder': 'Contraseña de admin', 'admin.open': 'Abrir cola de aprobación',
  },
};

// ─── Context ──────────────────────────────────────────────
interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  ready: boolean;
}

const LanguageContext = createContext<LangCtx>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
  ready: false,
});

function detectDeviceLang(): Lang {
  try {
    const codes = Localization.getLocales().map((l) => l.languageCode);
    for (const c of codes) {
      if (c && LANGUAGES.some((l) => l.code === c)) return c as Lang;
    }
  } catch {}
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(LANG_STORAGE);
      if (stored && LANGUAGES.some((l) => l.code === stored)) {
        setLangState(stored as Lang);
      } else {
        setLangState(detectDeviceLang());
      }
      setReady(true);
    })();
  }, []);

  // Web: tarayıcı yerel kuralları (büyük harf, tireleme, ekran okuyucu) sayfa diline bakar.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(LANG_STORAGE, l);
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let s = UI[lang][key] ?? UI.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return s;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, ready }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
