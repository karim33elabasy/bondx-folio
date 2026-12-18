// bondxtech.net: the company site. About us, how Folio works, contact, in Arabic (/) and English (/en).
// Server-rendered so it reads well without JavaScript; www.js adds the account menu and the contact form.
import type { Env } from './env';
import { adminChats, sendText } from './telegram';
import { err, esc, getSetting, json, now, randomId, readJson, sha256 } from './util';

type Lang = 'ar' | 'en';
interface Contact { whatsapp: string; email: string; telegram: string }

const I: Record<string, string> = {
  play: '<path d="M7 5v14l11-7z"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h7v-4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.2 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 21 9.9C21 6 17 3 12 3z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5A6 6 0 1 1 9.5 15.5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  tg: '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
};
const ico = (n: string, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

const T = {
  ar: {
    title: 'BondX · موقع عيادتك بفيديو بيتحرك مع السكرول',
    desc: 'BondX Folio بيعمل لعيادتك موقع بفيديو بيتحرك مع السكرول، وفورم حجز بيوصلك على تليجرام، وتعليمات بعد الزيارة بالـ QR. في 5 دقايق ومن غير كارت بنك.',
    nav: [['#how', 'إزاي بيشتغل'], ['#features', 'المميزات'], ['#about', 'مين إحنا'], ['#faq', 'أسئلة'], ['#contact', 'كلمنا']],
    signin: 'دخول', start: 'ابدأ موقعك ببلاش', menu: 'القايمة', langName: 'English', langCode: 'EN',
    eyebrow: 'BondX Folio · للعيادات',
    h1: ['موقع عيادتك', 'بيحكي قصتها', 'مع كل سكرول'],
    lede: 'ارفع فيديو للعيادة، وخد موقع كامل المريض بيتفرج فيه على شغلك خطوة بخطوة، وفي الآخر يحجز معاك. الحجز بيوصلك على تليجرام على طول.',
    cta2: 'شوف إزاي بيشتغل',
    trust: ['ببلاش', 'من غير كارت بنك', 'جاهز في 5 دقايق'],
    videoSoon: 'فيديو BondX Folio جاي قريب',
    probEyebrow: 'المشكلة', probH: 'أغلب مواقع العيادات شبه بعض، والمريض بيقفلها في ثواني',
    probs: [['eye', 'شكل عادي', 'صور ثابتة وكلام كتير، ومفيش حاجة تشد المريض يكمّل.'], ['coins', 'غالي وبطيء', 'شركة تعملهولك في أسابيع، وكل تعديل صغير بفلوس.'], ['clock', 'الحجز بيضيع', 'المريض يسيب رقمه ومحدش يشوفه غير بعد يومين.']],
    howEyebrow: 'إزاي بيشتغل', howH: '3 خطوات وموقعك شغال',
    steps: [['upload', 'ارفع الفيديو', 'من موبايلك أو الكمبيوتر. الفيديو بيتجهز على جهازك، ومش بيترفع إلا لما تنشر.'], ['edit', 'ظبّط بياناتك', 'اسم العيادة والتليفون، وألوانك ولوجوك. وتقدر تبني سكاشن وصفحات بالسحب والإفلات.'], ['share', 'انشر وشارك', 'خد رابط باسم عيادتك وQR، وابعته على واتساب وابدأ تستقبل الحجوزات.']],
    featEyebrow: 'المميزات', featH: 'كل اللي العيادة محتاجاه في مكان واحد',
    feats: [['film', 'فيديو بالسكرول', 'أول انطباع مختلف: الفيديو بيتحرك مع صباع المريض.'], ['cal', 'حجز بيوصلك فورًا', 'كل حجز بيوصلك على تليجرام بزراير "اتصلت بيه" و"اتحجز".'], ['qr', 'تعليمات بالـ QR', 'تعليمات بعد الخلع والزراعة والتبييض، تطبعها كارت للمريض.'], ['layers', 'صفحات وسكاشن', 'ضيف صفحات وعروض، وابني أي سكشن بالسحب والإفلات.'], ['palette', 'ألوانك ولوجوك', 'باليتات جاهزة، ولون مقترح من لوجو العيادة.'], ['phone', 'معمول للموبايل', 'سريع على أي موبايل، وبالعربي والإنجليزي.']],
    aboutEyebrow: 'مين إحنا', aboutH: 'BondX بتبني أدوات رقمية للعيادات',
    aboutP: 'إحنا فريق BondX. شغلنا إن العيادة تبان صح أونلاين وتوصل لمرضى أكتر: مواقع، وإعلانات، وسوشيال ميديا، وأنظمة حجز وإدارة. BondX Folio أول منتج نفتحه لكل العيادات ببلاش، علشان أي دكتور يبقى عنده موقع محترم في دقايق.',
    aboutList: [['bolt', 'سرعة', 'من الفيديو للموقع المنشور في دقايق مش أسابيع.'], ['shield', 'خصوصية', 'الفيديو بيتجهز على جهازك، وبيانات مرضاك ليك انت بس.'], ['megaphone', 'نمو', 'لو عايز أكتر من موقع: إعلانات وسوشيال وأنظمة، إحنا معاك.']],
    faqEyebrow: 'أسئلة', faqH: 'أسئلة بتتسأل كتير',
    faqs: [
      ['هو ببلاش فعلًا؟', 'أيوه. تعمل موقعك وتنشره وتستقبل الحجوزات من غير ما تدفع حاجة ومن غير كارت بنك.'],
      ['أقدر أعمل كام موقع؟', 'كل حساب ليه موقع واحد دلوقتي. لو عندك أكتر من عيادة أو فرع، كلمنا ونظبطلك.'],
      ['الموقع هيبقى على أي رابط؟', 'على رابط باسم عيادتك زي clinic.bondxtech.net. ولو عايز دومين خاص بيك كلمنا.'],
      ['محتاج فيديو احترافي؟', 'لأ. أي فيديو من موبايلك للعيادة أو لحالة بيشتغل. ولو مفيش فيديو، فيه تصميم جاهز تبدأ بيه.'],
      ['الحجوزات بتوصلني إزاي؟', 'على تليجرام في نفس اللحظة، وكمان بتلاقيها في لوحة التحكم بحالتها.'],
    ],
    contactEyebrow: 'كلمنا', contactH: 'عايز تسأل أو محتاج أكتر من موقع؟',
    contactP: 'سيب رسالتك وفريق BondX هيرد عليك في أقرب وقت.',
    f: { name: 'اسمك', phone: 'رقم الموبايل أو الواتساب', email: 'الإيميل (اختياري)', topic: 'عايز تكلمنا في إيه؟', message: 'رسالتك', send: 'ابعت الرسالة', sending: 'بنبعت…', ok: 'وصلتنا رسالتك ✓ هنكلمك قريب.', need: 'اكتب اسمك ورقمك أو إيميلك.' },
    topics: [['site', 'موقع عيادتي على BondX Folio'], ['more_sites', 'محتاج أكتر من موقع'], ['services', 'إعلانات وسوشيال وأنظمة للعيادة'], ['other', 'حاجة تانية']],
    direct: 'أو كلمنا على طول',
    finalH: 'جاهز تخلّي عيادتك تتشاف صح؟', finalP: 'ابدأ دلوقتي، ببلاش.',
    foot: 'BondX. كل الحقوق محفوظة.', made: 'BondX Folio',
  },
  en: {
    title: 'BondX · A clinic website that tells your story as you scroll',
    desc: 'BondX Folio gives your clinic a website with a video that moves as patients scroll, a booking form that reaches you on Telegram, and after-visit instructions by QR. Ready in 5 minutes, no card needed.',
    nav: [['#how', 'How it works'], ['#features', 'Features'], ['#about', 'About us'], ['#faq', 'FAQ'], ['#contact', 'Contact']],
    signin: 'Sign in', start: 'Start free', menu: 'Menu', langName: 'العربية', langCode: 'ع',
    eyebrow: 'BondX Folio · for clinics',
    h1: ['A clinic website', 'that tells your story', 'with every scroll'],
    lede: 'Upload a video of your clinic and get a full website where patients watch your work step by step, then book with you. Every booking reaches you on Telegram right away.',
    cta2: 'See how it works',
    trust: ['Free', 'No card needed', 'Ready in 5 minutes'],
    videoSoon: 'The BondX Folio film is coming soon',
    probEyebrow: 'The problem', probH: 'Most clinic websites look the same, and patients leave in seconds',
    probs: [['eye', 'Forgettable', 'Static photos and long text, nothing that makes a patient keep going.'], ['coins', 'Slow and costly', 'Weeks with an agency, and every small change costs money.'], ['clock', 'Lost bookings', 'A patient leaves a number and nobody sees it for two days.']],
    howEyebrow: 'How it works', howH: 'Three steps to a live website',
    steps: [['upload', 'Upload a video', 'From your phone or computer. It is prepared on your device and only uploaded when you publish.'], ['edit', 'Add your details', 'Clinic name and phone, your colours and logo. Build sections and pages by drag and drop.'], ['share', 'Publish and share', 'Get a link with your clinic name and a QR code, share it on WhatsApp and take bookings.']],
    featEyebrow: 'Features', featH: 'Everything a clinic needs, in one place',
    feats: [['film', 'Scroll video', 'A first impression that stands out: the video moves with the patient’s finger.'], ['cal', 'Instant bookings', 'Every booking reaches you on Telegram with "Called" and "Booked" buttons.'], ['qr', 'Instructions by QR', 'After-extraction, implant and whitening care, printed as a card for the patient.'], ['layers', 'Pages and sections', 'Add pages and offers, and build any section by drag and drop.'], ['palette', 'Your colours and logo', 'Ready palettes, plus a colour suggested from your logo.'], ['phone', 'Made for phones', 'Fast on any phone, in Arabic and English.']],
    aboutEyebrow: 'About us', aboutH: 'BondX builds digital tools for clinics',
    aboutP: 'We are the BondX team. We help clinics look right online and reach more patients: websites, ads, social media, booking and management systems. BondX Folio is the first product we open to every clinic for free, so any doctor can have a proper website in minutes.',
    aboutList: [['bolt', 'Speed', 'From video to a published website in minutes, not weeks.'], ['shield', 'Privacy', 'Your video is prepared on your device, and your patients’ data is yours.'], ['megaphone', 'Growth', 'Need more than a website? Ads, social and systems, we are with you.']],
    faqEyebrow: 'FAQ', faqH: 'Questions we hear a lot',
    faqs: [
      ['Is it really free?', 'Yes. Build your website, publish it and take bookings without paying and without a card.'],
      ['How many websites can I make?', 'Each account has one website for now. If you have more clinics or branches, contact us and we will set it up.'],
      ['What address will my website have?', 'A link with your clinic name, like clinic.bondxtech.net. For your own domain, contact us.'],
      ['Do I need a professional video?', 'No. Any phone video of your clinic or a case works. No video? Start from a ready design.'],
      ['How do bookings reach me?', 'On Telegram the moment they arrive, and in your dashboard with their status.'],
    ],
    contactEyebrow: 'Contact', contactH: 'Questions, or need more than one website?',
    contactP: 'Leave a message and the BondX team will get back to you soon.',
    f: { name: 'Your name', phone: 'Mobile or WhatsApp', email: 'Email (optional)', topic: 'What is it about?', message: 'Your message', send: 'Send message', sending: 'Sending…', ok: 'Message received ✓ We will be in touch soon.', need: 'Add your name and a phone number or email.' },
    topics: [['site', 'My clinic website on BondX Folio'], ['more_sites', 'I need more than one website'], ['services', 'Ads, social media and systems'], ['other', 'Something else']],
    direct: 'Or reach us directly',
    finalH: 'Ready to show your clinic at its best?', finalP: 'Start now, for free.',
    foot: 'BondX. All rights reserved.', made: 'BondX Folio',
  },
};

function contactLinks(c: Contact, L: typeof T.ar): string {
  const a: string[] = [];
  if (c.whatsapp) a.push(`<a class="chan" href="https://wa.me/${esc(c.whatsapp)}" target="_blank" rel="noopener">${ico('wa')}<span>WhatsApp</span></a>`);
  if (c.telegram) a.push(`<a class="chan" href="https://t.me/${esc(c.telegram)}" target="_blank" rel="noopener">${ico('tg')}<span>Telegram</span></a>`);
  if (c.email) a.push(`<a class="chan" href="mailto:${esc(c.email)}">${ico('mail')}<span dir="ltr">${esc(c.email)}</span></a>`);
  return a.length ? `<div class="direct"><p class="mute">${L.direct}</p><div class="chans">${a.join('')}</div></div>` : '';
}

export async function renderWww(env: Env, url: URL, lang: Lang, appOrigin: string, prefix = ''): Promise<Response> {
  const L = T[lang];
  const [promo, contact] = await Promise.all([
    getSetting<string | null>(env, 'promo_video', null),
    getSetting<Contact>(env, 'contact', { whatsapp: '', email: '', telegram: '' }),
  ]);
  const home = prefix + (lang === 'ar' ? '/' : '/en');
  const other = prefix + (lang === 'ar' ? '/en' : '/');
  const base = `${url.origin}${lang === 'ar' ? '/' : '/en'}`;
  const startUrl = `${appOrigin}/`;
  const video = promo
    ? `<video class="film" src="${esc(promo)}" autoplay muted loop playsinline preload="metadata" aria-label="BondX Folio"></video><button class="film-sound" type="button" data-sound aria-label="sound">${ico('play')}</button>`
    : `<div class="film-ph" aria-hidden="true"><div class="aur a1"></div><div class="aur a2"></div><div class="aur a3"></div>
        <div class="dev"><div class="dev-scr"><div class="dev-vid"></div><div class="dev-cap"><b></b><i></i></div><div class="dev-rail"><i></i><i></i><i></i><i></i></div><div class="dev-btn"></div></div></div>
        <span class="soon">${ico('spark')}${L.videoSoon}</span></div>`;

  const body = `
<a class="skip" href="#main">${lang === 'ar' ? 'روح للمحتوى' : 'Skip to content'}</a>
<header class="nav" id="top"><div class="wrap nav-in">
  <a class="logo" href="${home}" aria-label="BondX"><img src="/brand/logo-dark.png" alt="BondX Folio" width="175" height="30"></a>
  <nav class="links" id="links" aria-label="${L.menu}">${L.nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
  <div class="acts">
    <a class="lang" href="${other}" hreflang="${lang === 'ar' ? 'en' : 'ar'}" lang="${lang === 'ar' ? 'en' : 'ar'}" aria-label="${L.langName}">${ico('globe')}<span>${L.langCode}</span></a>
    <div class="acct" id="acct"><a class="btn ghost sm" href="${appOrigin}/?login=1">${L.signin}</a></div>
    <a class="btn sm start" href="${startUrl}">${L.start}</a>
    <button class="burger" type="button" id="burger" aria-expanded="false" aria-controls="links" aria-label="${L.menu}">${ico('menu', 'ico i-open')}${ico('x', 'ico i-close')}</button>
  </div>
</div></header>

<main id="main">
  <section class="hero"><div class="wrap hero-in">
    <div class="hero-copy">
      <p class="eyebrow">${L.eyebrow}</p>
      <h1>${L.h1.map((l, i) => `<span class="ln" style="--d:${i}">${l}</span>`).join('')}</h1>
      <p class="lede">${L.lede}</p>
      <div class="ctas"><a class="btn lg" href="${startUrl}">${L.start}${ico('arrow', 'ico dir')}</a><a class="btn ghost lg" href="#how">${L.cta2}</a></div>
      <ul class="trust">${L.trust.map(t => `<li>${ico('shield')}${t}</li>`).join('')}</ul>
    </div>
    <div class="stage reveal">${video}</div>
  </div></section>

  <section class="sec prob" aria-labelledby="probH"><div class="wrap">
    <p class="eyebrow">${L.probEyebrow}</p><h2 id="probH">${L.probH}</h2>
    <div class="cards three">${L.probs.map(([i, h, p]) => `<div class="card reveal"><span class="ic muted">${ico(i)}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
  </div></section>

  <section class="sec" id="how" aria-labelledby="howH"><div class="wrap">
    <p class="eyebrow">${L.howEyebrow}</p><h2 id="howH">${L.howH}</h2>
    <ol class="steps">${L.steps.map(([i, h, p], n) => `<li class="step reveal"><span class="num">${n + 1}</span><span class="ic">${ico(i)}</span><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
    <div class="mid-cta"><a class="btn" href="${startUrl}">${L.start}${ico('arrow', 'ico dir')}</a></div>
  </div></section>

  <section class="sec" id="features" aria-labelledby="featH"><div class="wrap">
    <p class="eyebrow">${L.featEyebrow}</p><h2 id="featH">${L.featH}</h2>
    <div class="cards">${L.feats.map(([i, h, p]) => `<div class="card reveal"><span class="ic">${ico(i)}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
  </div></section>

  <section class="sec about" id="about" aria-labelledby="aboutH"><div class="wrap about-in">
    <div><p class="eyebrow">${L.aboutEyebrow}</p><h2 id="aboutH">${L.aboutH}</h2><p class="lede">${L.aboutP}</p></div>
    <ul class="vals">${L.aboutList.map(([i, h, p]) => `<li class="reveal"><span class="ic">${ico(i)}</span><div><h3>${h}</h3><p>${p}</p></div></li>`).join('')}</ul>
  </div></section>

  <section class="sec" id="faq" aria-labelledby="faqH"><div class="wrap narrow">
    <p class="eyebrow">${L.faqEyebrow}</p><h2 id="faqH">${L.faqH}</h2>
    <div class="faq">${L.faqs.map(([q, a]) => `<details><summary>${q}${ico('chev')}</summary><p>${a}</p></details>`).join('')}</div>
  </div></section>

  <section class="sec contact" id="contact" aria-labelledby="contactH"><div class="wrap contact-in">
    <div><p class="eyebrow">${L.contactEyebrow}</p><h2 id="contactH">${L.contactH}</h2><p class="lede">${L.contactP}</p>${contactLinks(contact, L)}</div>
    <form class="cform" id="cform" novalidate>
      <label class="fld"><span>${L.f.name}</span><input name="name" required maxlength="80" autocomplete="name"></label>
      <div class="two">
        <label class="fld"><span>${L.f.phone}</span><input name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" dir="ltr"></label>
        <label class="fld"><span>${L.f.email}</span><input name="email" type="email" maxlength="120" autocomplete="email" dir="ltr"></label>
      </div>
      <label class="fld"><span>${L.f.topic}</span><select name="topic">${L.topics.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label class="fld"><span>${L.f.message}</span><textarea name="message" rows="4" maxlength="2000"></textarea></label>
      <label class="hp" aria-hidden="true">website<input name="website" tabindex="-1" autocomplete="off"></label>
      <p class="fmsg" id="fmsg" role="status" aria-live="polite"></p>
      <button class="btn" type="submit">${ico('send')}<span>${L.f.send}</span></button>
    </form>
  </div></section>

  <section class="sec final"><div class="wrap final-in reveal">
    <h2>${L.finalH}</h2><p class="lede">${L.finalP}</p>
    <a class="btn lg" href="${startUrl}">${L.start}${ico('arrow', 'ico dir')}</a>
  </div></section>
</main>

<footer class="foot"><div class="wrap foot-in">
  <img src="/brand/logo-dark.png" alt="BondX Folio" width="140" height="24">
  <nav>${L.nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}<a href="${other}" lang="${lang === 'ar' ? 'en' : 'ar'}">${L.langName}</a></nav>
  <span class="mute">© ${new Date().getFullYear()} ${L.foot}</span>
</div></footer>
<div id="toast" role="status" aria-live="polite"></div>
<script id="boot" type="application/json">${JSON.stringify({ lang, app: appOrigin, api: prefix + '/api/contact', t: { ok: L.f.ok, need: L.f.need, sending: L.f.sending, send: L.f.send } }).replace(/</g, '\\u003c')}</script>
<script src="/js/www.js?v=1" defer></script>`;

  const page = `<!DOCTYPE html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.desc)}">
<meta name="theme-color" content="#0A1237">
<link rel="canonical" href="${esc(base)}">
<link rel="alternate" hreflang="ar" href="${esc(url.origin)}/">
<link rel="alternate" hreflang="en" href="${esc(url.origin)}/en">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta property="og:url" content="${esc(base)}">
<meta property="og:image" content="${esc(url.origin)}/brand/icon-512.png">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/www.css?v=1">
</head>
<body>${body}</body></html>`;

  const csp = [
    "default-src 'self'", `img-src 'self' data: https:`, `media-src 'self' https:`, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com', "script-src 'self' https://static.cloudflareinsights.com", `connect-src 'self' ${appOrigin} https://cloudflareinsights.com`, "frame-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  return new Response(page, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'content-security-policy': csp,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'content-language': lang,
    },
  });
}

const TOPICS = ['site', 'more_sites', 'services', 'other'];
const TOPIC_AR: Record<string, string> = { site: 'موقع على Folio', more_sites: 'عايز أكتر من موقع', services: 'إعلانات وسوشيال وأنظمة', other: 'حاجة تانية' };

/** POST /api/contact on bondxtech.net. */
export async function handleContact(env: Env, req: Request, url: URL): Promise<Response> {
  if (req.method !== 'POST') return err(405, 'method');
  if (req.headers.get('origin') !== url.origin) return err(403, 'bad_origin');
  const b = await readJson<any>(req, 16 * 1024);
  if (!b) return err(400, 'bad_request');
  if (b.website) return json({ ok: true }); // a bot filled the hidden field
  const lang = b.lang === 'en' ? 'en' : 'ar';
  const name = String(b.name || '').trim().slice(0, 80);
  const phone = String(b.phone || '').replace(/[^\d+ ]/g, '').trim().slice(0, 20);
  const email = String(b.email || '').trim().slice(0, 120);
  const message = String(b.message || '').trim().slice(0, 2000);
  const topic = TOPICS.includes(b.topic) ? b.topic : 'other';
  const bad = (m: string) => err(400, 'bad_input', m);
  if (name.length < 2 || (!phone && !email)) return bad(T[lang].f.need);
  if (phone && !/^\+?\d[\d ]{7,18}$/.test(phone)) return bad(lang === 'en' ? 'That phone number looks wrong.' : 'رقم الموبايل مش مظبوط.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(lang === 'en' ? 'That email looks wrong.' : 'الإيميل مش مظبوط.');

  // At most 5 messages an hour from one address.
  const ip = req.headers.get('cf-connecting-ip') || '';
  const ipHash = ip ? (await sha256('contact:' + ip)).slice(0, 24) : null;
  if (ipHash) {
    const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM contact_messages WHERE ip_hash = ? AND created_at > ?').bind(ipHash, now() - 36e5).first<{ n: number }>();
    if ((r?.n ?? 0) >= 5) return err(429, 'slow_down', lang === 'en' ? 'Too many messages. Try again in an hour.' : 'بعت رسايل كتير. جرّب كمان ساعة.');
  }
  const id = randomId(10);
  await env.DB.prepare('INSERT INTO contact_messages (id, name, phone, email, topic, message, lang, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, name, phone || null, email || null, topic, message || null, lang, ipHash, now()).run();

  // Tell the admins on Telegram. A failure here never loses the message: it is already saved.
  try {
    const chats = await adminChats(env);
    const h = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
    const text = [`<b>رسالة جديدة من bondxtech.net</b>`, `الموضوع: ${TOPIC_AR[topic]}`, `الاسم: ${h(name)}`, phone ? `الموبايل: ${h(phone)}` : '', email ? `الإيميل: ${h(email)}` : '', message ? `\n${h(message)}` : ''].filter(Boolean).join('\n');
    await Promise.all(chats.map(c => sendText(env, c, text, { parse_mode: 'HTML' }).catch(() => undefined)));
  } catch { /* saved anyway */ }
  return json({ ok: true });
}
