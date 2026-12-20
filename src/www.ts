// bondxtech.net: the company site. About us, how Folio works, contact, in Arabic (/) and English (/en).
// Server-rendered so it reads well without JavaScript; www.js adds the account menu and the contact form.
import type { Env } from './env';
import { adminChats, sendText } from './telegram';
import { err, esc, getSetting, json, now, randomId, readJson, sha256 } from './util';

type Lang = 'ar' | 'en';
interface Contact { whatsapp: string; email: string; telegram: string }

const I: Record<string, string> = {
  film: '<rect x="3" y="6" width="14" height="12" rx="3"/><path d="m17 10 4-2.5v9L17 14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3A8.2 8.2 0 0 0 12 3Z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  wa: '<path d="M21 12a8.5 8.5 0 0 1-9.2 8.5L7 21.5l1-4.1A8.5 8.5 0 1 1 21 12Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  vol: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
};
// Journey steps that have a Bo video in public/bo/<key>.mp4 (the .webp stays as its poster).
const BO_VIDEOS = ['hero', 'hello', 'upload', 'design', 'share', 'booking', 'grow'];
// Journey steps whose image is a full 16:9 scene (the rest are a cut-out Bo pose).
const BO_SCENES = ['hello', 'upload', 'design', 'share', 'booking', 'grow'];

const ico = (n: string, cls = 'bx-ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

const T = {
  ar: {
    title: 'BondX Folio · موقع عيادتك السينمائي في 5 دقايق ببلاش',
    desc: 'ارفع فيديو للعيادة وخد موقع بيتحرك مع السكرول، بحجز بيوصلك على تليجرام وكروت QR لتعليمات ما بعد الزيارة. في 5 دقايق ومن غير كارت بنك.',
    nav: [['#journey', 'رحلتك مع Bo'], ['#features', 'المميزات'], ['#about', 'عن BondX'], ['#faq', 'الأسئلة'], ['#contact', 'تواصل معنا']],
    navLabel: 'التنقل الرئيسي', signin: 'دخول', start: 'ابدأ موقعك ببلاش', langCode: 'EN', langName: 'English', skip: 'روح للمحتوى',
    badge: 'معمول مخصوص لأطباء الأسنان في مصر والعالم العربي',
    h1a: 'موقع عيادتك جاهز', h1b: 'في 5 دقايق',
    boHi: 'أهلًا يا دكتور! أنا Bo، وهاخدك خطوة بخطوة لحد ما موقعك يبقى جاهز.', boGo: 'ابدأ الرحلة مع Bo',
    sub: 'ارفع فيديو قصير للعيادة أو صور من موبايلك، وإحنا نحوّلهم لموقع سينمائي بيتحرك مع السكرول، بحجز بيوصلك على تليجرام وكروت QR لتعليمات ما بعد الزيارة. في 5 دقايق وببلاش.',
    example: 'شوف التصميمات الجاهزة', fine: 'من غير كارت بنك • من غير تسجيل للتجربة • رابط باسم عيادتك:',
    promoTitle: 'جولة جوه العيادة مع كل سكرول', promoKicker: 'فيديو BondX Folio جاي قريب', promoLive: 'جاهز في 5 دقايق',
    scenes: ['الاستقبال', 'غرفة الكشف', 'الأشعة', 'الاستشارة'], sound: 'الصوت',
    probBadge: 'المشكلة', probH: 'مواقع العيادات كلها شبه بعض… والمريض بيقفلها في ثواني',
    probP: 'أغلب الدكاترة يا إما معندهمش موقع أصلًا، يا إما دفعوا كتير في قالب بطيء مش معبّر عن مستوى العيادة.',
    probs: [['01 / التكلفة والوقت', 'تكلفة عالية ووقت طويل', 'شهور مراجعات وتعديلات مالهاش آخر علشان موقع بسيط في الآخر.'], ['02 / شبه بعض', 'نفس القالب عند الكل', 'صور مكررة مش بتوصل للمريض إحساس النضافة والفخامة اللي جوه عيادتك.'], ['03 / حجوزات بتضيع', 'الحجز بيضيع وسط الرسايل', 'المريض مش لاقي زرار واضح للحجز أو رقم واتساب سريع، فيروح لدكتور تاني.']],
    jBadge: 'رحلتك مع Bo', jH: 'Bo معاك من أول خطوة لحد أول حجز', jP: 'ست خطوات بسيطة، وفي كل خطوة Bo بيقولك تعمل إيه بالظبط.',
    journey: [
      ['hello', 'أهلًا يا دكتور', 'أنا Bo، مساعدك في BondX. مش محتاج خبرة ولا مصمم، كل اللي محتاجه موبايلك و5 دقايق.', 'ابدأ من غير تسجيل ومن غير كارت بنك.'],
      ['upload', 'ارفع فيديو العيادة أو صورها', 'صوّر جولة قصيرة جوه العيادة، أو اختار صور قبل وبعد من موبايلك، وأنا أحوّلهم لعرض بيتحرك مع السكرول.', 'فيديو لحد 60 ثانية أو لحد 12 صورة، وبيتجهزوا على جهازك قبل النشر.'],
      ['design', 'ظبّط بيانات عيادتك', 'اكتب اسم العيادة والخدمات، وضيف الدكاترة بصورهم، واختار القالب والألوان. هتشوف كل تغيير قدامك على طول.', 'تلت قوالب جاهزة وباليتات ألوان، ولون مقترح من لوجو عيادتك.'],
      ['share', 'انشر وشارك الرابط', 'موقعك بقى على رابط باسم عيادتك. حطه في بايو إنستجرام وابعته لمرضاك على واتساب.', 'رابط زي dr-name.bondxtech.net يشتغل على أي موبايل.'],
      ['booking', 'استقبل الحجوزات', 'أول ما مريض يحجز من الموقع، هبعتلك اسمه ورقمه والميعاد اللي يناسبه على تليجرام في نفس اللحظة.', 'وكل الحجوزات بتلاقيها في لوحة التحكم بحالتها.'],
      ['grow', 'تابع مرضاك وكبّر عيادتك', 'اطبع كروت QR لتعليمات ما بعد الزيارة، ولما تحب تكبّر عيادتك أكتر فريق BondX جاهز معاك.', 'تعليمات جاهزة للخلع والزراعة والتبييض والتقويم.'],
    ] as [string, string, string, string][],
    stepLbl: 'خطوة', boSays: 'Bo بيقول', guideClose: 'اقفل', guideStart: 'ابدأ دلوقتي',
    featBadge: 'المميزات', featH: 'كل اللي عيادتك محتاجاه… من غير زحمة',
    feats: [['film', 'فيديو بيتحرك مع السكرول', 'المريض ينزل لتحت، الكاميرا تمشي جوه العيادة. يطلع لفوق، الفيديو يرجع بنعومة.'], ['send', 'حجز فوري على تليجرام', 'أي مريض يحجز من الموقع بيوصلك إشعار بالاسم والرقم والميعاد اللي يناسبه.'], ['qr', 'QR لتعليمات ما بعد الزيارة', 'نصوص جاهزة للخلع والزراعة والتبييض والتقويم، بكارت QR جاهز للطباعة.'], ['palette', '6 باليتات ألوان ولوجو عيادتك', 'ثيمات غامقة سينمائية وباليتة فاتحة دافية، ولون مقترح من اللوجو.'], ['layers', 'صفحات وأقسام إضافية', 'ضيف صفحة للزراعة أو الأسعار، أو ابني قسم بعناصر سهلة الترتيب.'], ['phone', 'موبايل أولًا', 'سريع ومظبوط على كل الشاشات، لأن أغلب المرضى بيفتحوا الرابط من واتساب وإنستجرام.']],
    aboutBadge: 'عن BondX', aboutH: 'ليه عملنا BondX Folio ببلاش؟',
    aboutP: 'إحنا فريق بيبني منتجات رقمية حقيقية للعيادات: مواقع مخصصة، وأنظمة حجز، وسوشيال ميديا وإعلانات. بنبدأ معاك بقيمة حقيقية ببلاش، ولو حبيت تكبّر حضور عيادتك أونلاين إحنا جاهزين.',
    vals: [['السرعة', 'من فكرة لموقع حي في دقايق بدل شهور.'], ['الخصوصية', 'الفيديو بيتجهز على جهازك قبل النشر.'], ['النمو', 'أدوات تكسّبك ثقة المريض وحجوزات أكتر.']],
    faqBadge: 'الأسئلة الشائعة', faqH: 'كل إجاباتك بوضوح',
    faqs: [
      ['هو ببلاش فعلًا؟', 'أيوه. موقعك على رابط باسم عيادتك زي dr-name.bondxtech.net، بالحجز على تليجرام وتعليمات الـ QR، ببلاش ومن غير كارت بنك. ولو احتجت دومين خاص أو إعلانات كلّم فريق BondX.'],
      ['هياخد وقت قد إيه؟', 'حوالي 5 دقايق: دقيقة لرفع الفيديو وتجهيزه، و3 دقايق لبيانات العيادة، ودقيقة للنشر.'],
      ['لازم فيديو بكاميرا احترافية؟', 'لأ خالص. موبايلك في إضاءة حلوة وحركة هادية كفاية جدًا. وتقدر تبدأ بتصميم جاهز وتغيّر الفيديو بعدين.'],
      ['الحجوزات بتوصلني إزاي؟', 'على تليجرام أول ما توصل، وكمان بتلاقيها في لوحة التحكم بحالتها: جديد، اتصلت، اتحجز، ملغي.'],
      ['أقدر أعمل أكتر من موقع؟', 'دلوقتي كل حساب ليه موقع واحد ببلاش. لو عندك أكتر من فرع أو عيادة، كلمنا ونظبطلك حل مخصوص.'],
    ],
    contactBadge: 'تواصل مع BondX', contactH: 'عندك سؤال أو محتاج حل مخصوص لعيادتك؟', contactP: 'ابعتلنا رسالة وهنرد عليك بسرعة.', contactDirect: 'أو كلمنا على طول:',
    formH: 'ابعتلنا رسالة',
    f: { name: 'الاسم', phone: 'الموبايل', email: 'الإيميل (اختياري)', topic: 'الموضوع', message: 'رسالتك', namePh: 'د. / الاسم', msgPh: 'اكتبلنا محتاج إيه باختصار…', send: 'ابعت الرسالة', sending: 'بنبعت…', okH: 'وصلتنا رسالتك', ok: 'فريق BondX هيكلمك في أقرب وقت.', errH: 'مقدرناش نبعت الرسالة', need: 'اكتب اسمك ورقمك أو إيميلك.', again: 'ابعت رسالة تانية' },
    topics: [['site', 'موقعي الحالي'], ['more_sites', 'عايز أكتر من موقع'], ['services', 'خدمات BondX للعيادات'], ['other', 'حاجة تانية']],
    ctaH: 'جاهز تشوف عيادتك بشكل مختلف؟', ctaP: 'ابدأ من غير تسجيل، ارفع الفيديو، وخد رابطك ببلاش في دقايق.', ctaBtn: 'ابدأ موقعك ببلاش دلوقتي',
    footP: 'مواقع سينمائية ببلاش لأطباء الأسنان من فريق BondX.', footProduct: 'المنتج', footAccount: 'الحساب', footLang: 'اللغة',
    links: { start: 'ابدأ موقعك', templates: 'التصميمات الجاهزة', signin: 'تسجيل الدخول', dash: 'لوحة التحكم' },
    rights: 'BondX. كل الحقوق محفوظة.',
  },
  en: {
    title: 'BondX Folio · A cinematic clinic website in 5 minutes, free',
    desc: 'Upload a clinic video and get a website that moves as patients scroll, with bookings on Telegram and QR after-visit instructions. Ready in 5 minutes, no card needed.',
    nav: [['#journey', 'Your journey with Bo'], ['#features', 'Features'], ['#about', 'About BondX'], ['#faq', 'FAQ'], ['#contact', 'Contact']],
    navLabel: 'Main navigation', signin: 'Sign in', start: 'Start your site free', langCode: 'ع', langName: 'العربية', skip: 'Skip to content',
    badge: 'Made for dentists in Egypt and the Arab world',
    h1a: 'Your clinic website,', h1b: 'live in 5 minutes',
    boHi: 'Hi doctor! I am Bo, and I will walk you through every step until your website is live.', boGo: 'Start the journey with Bo',
    sub: 'Upload a short clinic video or photos from your phone and BondX Folio turns them into a cinematic website that moves as patients scroll, with instant Telegram bookings and QR after-visit instructions. Five minutes, free.',
    example: 'See ready designs', fine: 'No card • No sign-up to try • A link with your clinic name:',
    promoTitle: 'A clinic tour with every scroll', promoKicker: 'The BondX Folio film is coming soon', promoLive: 'Live in 5 min',
    scenes: ['Reception', 'Treatment room', 'Imaging', 'Consultation'], sound: 'Sound',
    probBadge: 'The problem', probH: 'Most clinic websites look the same, and patients leave in seconds',
    probP: 'Most dentists either have no website at all, or paid a lot for a slow template that does not reflect their clinic.',
    probs: [['01 / COST & TIME', 'Expensive and slow', 'Months of back and forth for a simple website in the end.'], ['02 / GENERIC', 'The same template everywhere', 'Stock photos that never show how clean and premium your clinic really is.'], ['03 / LOST BOOKINGS', 'Bookings lost in messages', 'No clear booking button or quick WhatsApp, so the patient goes to another dentist.']],
    jBadge: 'Your journey with Bo', jH: 'Bo is with you from the first step to the first booking', jP: 'Six simple steps, and at every step Bo tells you exactly what to do.',
    journey: [
      ['hello', 'Hi doctor', 'I am Bo, your BondX assistant. No experience or designer needed, just your phone and 5 minutes.', 'Start without signing up and without a card.'],
      ['upload', 'Upload a clinic video or photos', 'Film a short walk through your clinic, or pick before and after photos from your phone, and I turn them into a show that moves as patients scroll.', 'A video up to 60 seconds or up to 12 photos, prepared on your device before publishing.'],
      ['design', 'Set up your clinic details', 'Add the clinic name and services, add your doctors with their photos, and pick a template and colours. You see every change live.', 'Three ready templates and colour palettes, plus a colour suggested from your logo.'],
      ['share', 'Publish and share your link', 'Your website is live on a link with your clinic name. Put it in your Instagram bio and send it to patients on WhatsApp.', 'A link like dr-name.bondxtech.net that works on any phone.'],
      ['booking', 'Receive bookings', 'The moment a patient books on your website, I send you their name, number and preferred time on Telegram.', 'Every booking is also in your dashboard with its status.'],
      ['grow', 'Follow up and grow your clinic', 'Print QR cards for after-visit instructions, and when you want to grow further, the BondX team is ready to help.', 'Ready instructions for extraction, implants, whitening and braces.'],
    ] as [string, string, string, string][],
    stepLbl: 'STEP', boSays: 'Bo says', guideClose: 'Close', guideStart: 'Start now',
    featBadge: 'Features', featH: 'Everything a modern clinic needs, without the clutter',
    feats: [['film', 'Video that moves as you scroll', 'Scroll down and the camera walks through the clinic. Scroll up and it glides back.'], ['send', 'Instant bookings on Telegram', 'Every booking request reaches you with the name, number and preferred time.'], ['qr', 'QR after-visit instructions', 'Ready texts for extraction, implants, whitening and braces, with a printable QR card.'], ['palette', '6 palettes and your logo', 'Cinematic dark themes and a warm light palette, plus a colour suggested from your logo.'], ['layers', 'Extra pages and sections', 'Add a page for implants or prices, or build a section from easy blocks.'], ['phone', 'Mobile first', 'Fast and polished on every screen, since most patients open the link from WhatsApp and Instagram.']],
    aboutBadge: 'About BondX', aboutH: 'Why is BondX Folio free?',
    aboutP: 'We are a team building real digital products for clinics: custom websites, booking systems, social media and ads. We start with real value for free, and when you want to grow your clinic online, we are ready.',
    vals: [['Speed', 'From idea to a live website in minutes, not months.'], ['Privacy', 'Your video is prepared on your device before publishing.'], ['Growth', 'Tools that earn patient trust and more bookings.']],
    faqBadge: 'FAQ', faqH: 'Straight answers',
    faqs: [
      ['Is it really free?', 'Yes. Your website on a link like dr-name.bondxtech.net, with Telegram bookings and QR instructions, is free with no card. Need your own domain or ads? Talk to the BondX team.'],
      ['How long does it take?', 'About 5 minutes: one to upload and prepare the video, three for your clinic details, and one to publish.'],
      ['Do I need a professional camera?', 'Not at all. A steady phone clip in good light works great. You can also start from a ready design and change the video later.'],
      ['How do bookings reach me?', 'On Telegram the moment they arrive, and in your dashboard with a status: new, called, booked, cancelled.'],
      ['Can I make more than one website?', 'Each account includes one free website for now. Have more branches or clinics? Contact us and we will set up a tailored plan.'],
    ],
    contactBadge: 'Contact BondX', contactH: 'A question, or need a custom solution for your clinic?', contactP: 'Send us a message and we will get back to you quickly.', contactDirect: 'Or reach us directly:',
    formH: 'Send us a message',
    f: { name: 'Name', phone: 'Mobile', email: 'Email (optional)', topic: 'Topic', message: 'Your message', namePh: 'Dr. / your name', msgPh: 'Tell us briefly what you need…', send: 'Send message', sending: 'Sending…', okH: 'Message received', ok: 'The BondX team will contact you soon.', errH: 'We could not send your message', need: 'Add your name and a phone number or email.', again: 'Send another message' },
    topics: [['site', 'My current site'], ['more_sites', 'I need more than one site'], ['services', 'BondX services for clinics'], ['other', 'Something else']],
    ctaH: 'Ready to see your clinic differently?', ctaP: 'Start without signing up, upload your video, and get your free link in minutes.', ctaBtn: 'Start your site free now',
    footP: 'Free cinematic websites for dentists, by the BondX team.', footProduct: 'Product', footAccount: 'Account', footLang: 'Language',
    links: { start: 'Start your site', templates: 'Ready designs', signin: 'Sign in', dash: 'Dashboard' },
    rights: 'BondX. All rights reserved.',
  },
};

function contactLinks(c: Contact, L: typeof T.ar): string {
  const a: string[] = [];
  if (c.whatsapp) a.push(`<a class="bx-btn bx-btn--whatsapp bx-btn--block www-chan" href="https://wa.me/${esc(c.whatsapp)}" target="_blank" rel="noopener">${ico('wa')}<span>WhatsApp</span><span class="bidi-ltr bx-mono">+${esc(c.whatsapp)}</span></a>`);
  if (c.telegram) a.push(`<a class="bx-btn bx-btn--telegram bx-btn--block www-chan" href="https://t.me/${esc(c.telegram)}" target="_blank" rel="noopener">${ico('send')}<span>Telegram</span><span class="bidi-ltr bx-mono">@${esc(c.telegram)}</span></a>`);
  if (c.email) a.push(`<a class="bx-btn bx-btn--outline bx-btn--block www-chan" href="mailto:${esc(c.email)}">${ico('mail')}<span class="bidi-ltr bx-mono">${esc(c.email)}</span></a>`);
  return a.length ? `<div class="bx-stack bx-stack--sm"><p class="bx-small bx-muted">${L.contactDirect}</p>${a.join('')}</div>` : '';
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
  const tplUrl = `${appOrigin}/#tpls`;
  const arrow = '<span class="dir-arrow" aria-hidden="true">→</span>';
  const ph = (n: string) => `${prefix}/img/ph/${n}.svg`;
  const promoHtml = promo
    ? `<div class="www-promo www-promo--video">
        <video class="www-promo__video" id="promoVideo" src="${esc(promo)}" autoplay muted loop playsinline preload="metadata" aria-label="BondX Folio"></video>
        <div class="www-promo__controls"><button class="bx-btn bx-btn--secondary bx-btn--icon bx-btn--sm" type="button" id="soundToggle" aria-label="${L.sound}" aria-pressed="false">${ico('mute', 'bx-ico bx-ico--sm i-mute')}${ico('vol', 'bx-ico bx-ico--sm i-vol')}</button></div>
      </div>`
    : `<div class="www-promo" role="img" aria-label="${esc(L.promoTitle)}">
        <span class="bx-badge www-promo__label"><span class="bx-dot bx-dot--pulse"></span>${L.promoKicker}</span>
        <div class="www-promo__stage" style="--ph:url('${ph('scene-reception')}')">
          <div class="www-promo__chrome">
            <div class="www-promo__bars"><span class="www-promo__dot"></span><span class="www-promo__dot"></span><span class="www-promo__dot"></span><span class="bx-xs bx-mono bx-muted bidi-ltr www-promo__url">dr-name.bondxtech.net</span></div>
            <div class="bx-row bx-row--between" style="align-items:flex-end;">
              <div class="www-promo__title">${L.promoTitle}</div>
              <span class="bx-badge bx-badge--success">${L.promoLive}</span>
            </div>
            <div class="www-promo__frames">${['scene-reception', 'scene-chair', 'scene-imaging', 'scene-lounge'].map((s, i) => `<div class="www-promo__frame"><img src="${ph(s)}" alt="${esc(L.scenes[i])}" loading="lazy"></div>`).join('')}</div>
          </div>
        </div>
      </div>`;

  const boHead = `<span class="bo-av" aria-hidden="true"><img src="/brand/bondx-icon-reverse.svg" alt="" width="22" height="13"></span>`;
  const boMedia = (key: string, alt: string, eager = false) => BO_VIDEOS.includes(key)
    ? `<video class="bo-vid" src="/bo/${key}.mp4" poster="/bo/${key}.webp" muted loop playsinline preload="none" aria-label="${esc(alt)}"></video>`
    : `<img src="/bo/${key}.webp" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;

  const body = `
<a class="www-skip" href="#main">${L.skip}</a>
<div class="bx-offline-banner" role="alert">${lang === 'ar' ? 'انت مش متصل بالإنترنت دلوقتي' : 'You are offline right now'}</div>
<header class="bx-nav">
  <div class="bx-container bx-container--xl bx-nav__inner">
    <a href="${home}" class="bx-brand" aria-label="BondX"><img src="/brand/bondx-logo-color.svg" alt="BondX" width="146" height="28"></a>
    <nav class="bx-nav__links" aria-label="${L.navLabel}">${L.nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
    <div class="bx-nav__actions">
      <a href="${other}" class="bx-lang-btn" hreflang="${lang === 'ar' ? 'en' : 'ar'}" lang="${lang === 'ar' ? 'en' : 'ar'}" aria-label="${L.langName}">${L.langCode}</a>
      <div class="bx-account" id="acct"><a class="bx-btn bx-btn--ghost bx-btn--sm" href="${appOrigin}/?login=1">${L.signin}</a></div>
      <a href="${startUrl}" class="bx-btn bx-btn--primary bx-btn--sm bx-nav__cta">${L.start}</a>
    </div>
  </div>
</header>

<main id="main">
  <section class="bh on-dark">
    <div class="bx-container bx-container--xl bh__grid">
      <div class="bh__text bx-stack bx-stack--lg">
        <span class="bx-badge bx-badge--accent"><span class="bx-dot bx-dot--pulse"></span>${L.badge}</span>
        <h1 class="bh__title">${L.h1a} <span class="kw">${L.h1b}</span></h1>
        <p class="bh__sub">${L.sub}</p>
        <div class="bx-row bh__ctas">
          <a href="${startUrl}" class="bx-btn bx-btn--primary bx-btn--lg">${L.start} ${arrow}</a>
          <a href="#journey" class="bx-btn bx-btn--outline bx-btn--lg">${L.boGo}</a>
        </div>
        <p class="bx-xs bh__fine">${L.fine} <span class="bidi-ltr">dr-name.bondxtech.net</span></p>
      </div>
      <figure class="bh__bo">
        <div class="bo-bubble bo-bubble--hero" role="note">${L.boHi}</div>
        ${BO_VIDEOS.includes('hero') ? `<video class="bh__vid bo-vid" src="/bo/hero.mp4" poster="/bo/hero.webp" width="1100" height="756" autoplay muted loop playsinline aria-label="Bo"></video>` : `<img src="/bo/hero.webp" alt="Bo" width="1100" height="756" fetchpriority="high" decoding="async">`}
      </figure>
    </div>
  </section>

  <section class="bx-container bx-container--xl www-promo-wrap">${promoHtml}</section>

  <section class="www-section bx-container" aria-labelledby="probH">
    <div class="www-section__head"><span class="bx-badge">${L.probBadge}</span><h2 id="probH">${L.probH}</h2><p class="bx-muted">${L.probP}</p></div>
    <div class="bx-grid bx-grid--3">${L.probs.map(([k, h, p]) => `<article class="bx-card www-reveal"><div class="www-step-num">${k}</div><h3>${h}</h3><p class="bx-small bx-muted">${p}</p></article>`).join('')}</div>
  </section>

  <section class="www-section bj" id="journey" aria-labelledby="jH">
    <div class="bx-container">
      <div class="www-section__head"><span class="bx-badge bx-badge--accent">${L.jBadge}</span><h2 id="jH">${L.jH}</h2><p class="bx-muted">${L.jP}</p></div>
      <div class="bj__track">
      <span class="bj__rail" aria-hidden="true"><span class="bj__fill"></span></span>
      <ol class="bj__steps">
        ${L.journey.map(([key, h, say, note], i) => `<li class="bj__step www-reveal" data-key="${key}" data-say="${esc(say)}">
          <div class="bj__media${BO_SCENES.includes(key) ? ' bj__media--scene' : ''}">${boMedia(key, `Bo: ${h}`)}</div>
          <span class="bj__dot" aria-hidden="true">${i + 1}</span>
          <div class="bj__body">
            <span class="bj__num">${L.stepLbl} 0${i + 1}</span>
            <h3>${h}</h3>
            <p class="bo-bubble"><span class="bo-bubble__who">${boHead}${L.boSays}</span>${say}</p>
            <p class="bx-small bx-muted">${esc(note).replace(/(dr-name\.bondxtech\.net)/, '<span class="bidi-ltr">$1</span>')}</p>
            ${i === 0 ? `<a href="${startUrl}" class="bx-btn bx-btn--primary bx-btn--sm">${L.start} ${arrow}</a>` : ''}
          </div>
        </li>`).join('')}
      </ol>
      </div>
    </div>
  </section>

  <section class="www-section bx-container" id="features" aria-labelledby="featH">
    <div class="www-section__head"><span class="bx-badge">${L.featBadge}</span><h2 id="featH">${L.featH}</h2></div>
    <div class="bx-grid bx-grid--3">${L.feats.map(([i, h, p]) => `<article class="bx-card bx-card--interactive www-reveal"><div class="www-feature-ico">${ico(i)}</div><h3>${h}</h3><p class="bx-small bx-muted">${p}</p></article>`).join('')}</div>
  </section>

  <section class="www-section bx-container" id="about" aria-labelledby="aboutH">
    <div class="bx-grid bx-grid--2 www-about">
      <div class="bx-stack"><span class="bx-badge bx-badge--accent" style="width:fit-content;">${L.aboutBadge}</span><h2 id="aboutH" class="www-h2-lg">${L.aboutH}</h2><p class="bx-secondary">${L.aboutP}</p></div>
      <div class="bx-grid www-vals">${L.vals.map(([h, p]) => `<div class="bx-card bx-card--tight www-reveal"><div class="www-val-h">${h}</div><p class="bx-xs bx-muted">${p}</p></div>`).join('')}</div>
    </div>
  </section>

  <section class="www-section bx-container bx-container--md" id="faq" aria-labelledby="faqH">
    <div class="www-section__head"><span class="bx-badge">${L.faqBadge}</span><h2 id="faqH">${L.faqH}</h2></div>
    <div class="bx-accordion">${L.faqs.map(([q, a], i) => `<details class="bx-faq"${i === 0 ? ' open' : ''}><summary class="bx-faq__q"><span>${q}</span><span aria-hidden="true">+</span></summary><div class="bx-faq__a">${esc(a).replace(/(dr-name\.bondxtech\.net)/, '<span class="bidi-ltr">$1</span>')}</div></details>`).join('')}</div>
  </section>

  <section class="www-section bx-container" id="contact" aria-labelledby="contactH">
    <div class="bx-grid bx-grid--2 www-contact">
      <div class="bx-stack bx-stack--lg">
        <div><span class="bx-badge bx-badge--accent" style="margin-bottom:.8rem;">${L.contactBadge}</span><h2 id="contactH" class="www-h2-lg" style="margin-bottom:.6rem;">${L.contactH}</h2><p class="bx-muted">${L.contactP}</p></div>
        ${contactLinks(contact, L)}
      </div>
      <form class="bx-card bx-stack" id="cform" novalidate>
        <h3>${L.formH}</h3>
        <div id="cfields" class="bx-stack">
          <div class="bx-field"><label class="bx-label" for="c-name">${L.f.name} <span class="bx-label__req">*</span></label><input id="c-name" name="name" class="bx-input" required maxlength="80" autocomplete="name" placeholder="${L.f.namePh}"></div>
          <div class="bx-grid bx-grid--2" style="gap:var(--space-3);">
            <div class="bx-field"><label class="bx-label" for="c-phone">${L.f.phone} <span class="bx-label__req">*</span></label><input id="c-phone" name="phone" class="bx-input bidi-ltr" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="010xxxxxxxx"></div>
            <div class="bx-field"><label class="bx-label" for="c-email">${L.f.email}</label><input id="c-email" name="email" class="bx-input bidi-ltr" type="email" maxlength="120" autocomplete="email" placeholder="name@example.com"></div>
          </div>
          <div class="bx-field"><label class="bx-label" for="c-topic">${L.f.topic}</label><select id="c-topic" name="topic" class="bx-select">${L.topics.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
          <div class="bx-field"><label class="bx-label" for="c-msg">${L.f.message}</label><textarea id="c-msg" name="message" class="bx-textarea" maxlength="2000" placeholder="${L.f.msgPh}"></textarea></div>
          <label class="bx-hp" aria-hidden="true">website<input name="website" tabindex="-1" autocomplete="off"></label>
          <div id="cerr" class="bx-alert bx-alert--danger" hidden><div><div class="bx-alert__title">${L.f.errH}</div><p class="bx-small bx-secondary" id="cerrMsg"></p></div></div>
          <button type="submit" class="bx-btn bx-btn--primary bx-btn--block" id="csend">${L.f.send}</button>
        </div>
        <div id="cok" class="bx-alert bx-alert--success" hidden role="status"><div><div class="bx-alert__title">${L.f.okH}</div><p class="bx-small bx-secondary">${L.f.ok}</p><button type="button" class="bx-btn bx-btn--ghost bx-btn--sm" id="cagain" style="margin-top:.5rem">${L.f.again}</button></div></div>
      </form>
    </div>
  </section>

  <section class="bx-container www-final">
    <div class="bc on-dark">
      <div class="bx-stack bx-stack--lg bc__text">
        <h2 class="www-cta-h">${L.ctaH}</h2>
        <p class="bx-secondary" style="max-width:50ch;">${L.ctaP}</p>
        <a href="${startUrl}" class="bx-btn bx-btn--primary bx-btn--lg" style="width:fit-content">${L.ctaBtn} ${arrow}</a>
      </div>
      <img class="bc__bo" src="/bo/cta.webp" alt="" loading="lazy" decoding="async">
    </div>
  </section>
</main>

<aside class="bo-guide" id="boGuide" hidden aria-live="polite">
  ${boHead}
  <p class="bo-guide__say" id="boSay"></p>
  <a class="bx-btn bx-btn--primary bx-btn--sm" href="${startUrl}">${L.guideStart}</a>
  <button class="bo-guide__x" type="button" id="boX" aria-label="${L.guideClose}">×</button>
</aside>

<footer class="bx-footer on-dark">
  <div class="bx-container bx-container--xl">
    <div class="bx-footer__grid">
      <div class="bx-stack bx-stack--sm"><a class="bx-brand" href="${home}"><img src="/brand/bondx-horizontal-reverse.svg" alt="BondX, Clinic Growth Technology" width="190" height="38"></a><p class="bx-xs bx-muted">${L.footP}</p></div>
      <div><strong>${L.footProduct}</strong><div class="bx-footer__links"><a href="${startUrl}">${L.links.start}</a><a href="${tplUrl}">${L.links.templates}</a>${L.nav.slice(0, 2).map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div></div>
      <div><strong>${L.footAccount}</strong><div class="bx-footer__links"><a href="${appOrigin}/?login=1">${L.links.signin}</a><a href="${appOrigin}/dashboard">${L.links.dash}</a><a href="#contact">${L.nav[4][1]}</a></div></div>
      <div><strong>${L.footLang}</strong><div class="bx-footer__links"><a href="${prefix}/" lang="ar">العربية</a><a href="${prefix}/en" lang="en">English</a></div></div>
    </div>
    <div class="bx-row bx-row--between bx-xs bx-dim"><span>© ${new Date().getFullYear()} ${L.rights}</span><span class="bidi-ltr">bondxtech.net</span></div>
  </div>
</footer>
<script id="boot" type="application/json">${JSON.stringify({ lang, app: appOrigin, api: prefix + '/api/contact', t: { need: L.f.need, sending: L.f.sending, send: L.f.send } }).replace(/</g, '\\u003c')}</script>
<script src="/js/www.js?v=4" defer></script>`;

  const page = `<!DOCTYPE html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" class="brand">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.desc)}">
<meta name="theme-color" content="#0A1030">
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
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/bx.css?v=1">
<link rel="stylesheet" href="/css/www.css?v=2">
<link rel="stylesheet" href="/css/brand.css?v=3">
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
