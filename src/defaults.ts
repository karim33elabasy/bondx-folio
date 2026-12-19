// Palettes, instruction texts, limits and the demo site config.

export interface Palette { id: string; name: string; bg: string; accent: string; }

export const PALETTES: Palette[] = [
  { id: 'midnight', name: 'Midnight Violet', bg: '#0B0E1A', accent: '#7C5CFF' },
  { id: 'emerald', name: 'Emerald Noir', bg: '#06140F', accent: '#10D9A0' },
  { id: 'bordeaux', name: 'Bordeaux Gold', bg: '#1A0A10', accent: '#D4A94F' },
  { id: 'cobalt', name: 'Cobalt Bold', bg: '#0A1638', accent: '#3D7BFF' },
  { id: 'coral', name: 'Coral Light', bg: '#FFF6F1', accent: '#FF5A47' },
  { id: 'teal', name: 'Teal Ink', bg: '#062A30', accent: '#2DE0C8' },
];

export interface Limits {
  instructions: number;
  beforeafter: number;
  portfolio: number;
  videos: number;
  frames: number;
  /** Longest video, in seconds. Longer videos use their first part. */
  videoSec: number;
  /** Biggest video file the browser will take, in MB (checked before it is read). */
  videoMB: number;
  /** Photos in a photo slideshow (used instead of a video). */
  photos: number;
  imageKB: number;
  storageMB: number;
  /** Extra pages besides the home page. */
  pages: number;
  /** Builder sections per page. */
  sections: number;
  /** Elements inside one builder section. */
  items: number;
}

export const DEFAULT_LIMITS: Limits = {
  instructions: 20,
  beforeafter: 15,
  portfolio: 30,
  videos: 1,
  frames: 360,
  videoSec: 60,
  videoMB: 300,
  photos: 12,
  imageKB: 300,
  storageMB: 50,
  pages: 3,
  sections: 8,
  items: 12,
};

/** Images are compressed to about imageKB in the browser; the server allows this much slack on top. */
export const IMAGE_SLACK = 1.5;
/** A video segment is about 3 to 4MB. */
export const MAX_SEGMENT_BYTES = 6 * 1024 * 1024;
/** Promo video for the start page (admin only). KV values are capped at 25MiB. */
export const MAX_PROMO_BYTES = 24 * 1024 * 1024;

export interface Instruction { id: string; title: string; body: string; }

export const INSTRUCTIONS: Record<'ar' | 'en', Instruction[]> = {
  ar: [
    { id: 'extraction', title: 'بعد خلع السنة', body: 'اضغط على الشاش لمدة نص ساعة ومتتكلمش كتير.\nمتتمضمضش ولا تتف أول ٢٤ ساعة.\nحط تلج من بره على الخد ١٠ دقايق وارتاح ١٠ دقايق، أول يوم بس.\nكل أكل طري وبارد أو فاتر، وابعد عن السخن والشفاطة.\nممنوع التدخين ٤٨ ساعة على الأقل.\nمن تاني يوم اتمضمض بمية وملح دافية بعد الأكل.\nلو النزيف مش بيقف أو الوجع بيزيد بعد ٣ أيام، كلمنا على طول.' },
    { id: 'filling', title: 'بعد الحشو', body: 'لو الحشو أبيض تقدر تاكل بعد ما البنج يروح.\nلو الحشو فضي استنى ساعتين قبل الأكل التقيل.\nاستنى البنج يروح قبل ما تاكل علشان متعضش خدك أو لسانك.\nحساسية خفيفة للسخن والساقع طبيعية أول أسبوع.\nلو حاسس إن العضة عالية أو في وجع مستمر، كلمنا نظبطها.' },
    { id: 'implant', title: 'بعد الزراعة', body: 'حط تلج من بره ١٠ دقايق كل ساعة أول يوم.\nخد الأدوية في مواعيدها بالظبط وكمّل المضاد الحيوي.\nكل أكل طري وبارد أول ٣ أيام، وامضغ في الناحية التانية.\nممنوع التدخين خالص لحد ما الزرعة تلتحم.\nنضف أسنانك عادي بالراحة، وابعد عن مكان الجرح أول يومين.\nورم بسيط طبيعي لحد ٣ أيام. لو زاد أو جالك سخونية كلمنا.\nمتنساش معاد فك الغرز والمتابعة.' },
    { id: 'whitening', title: 'بعد التبييض', body: 'أول ٤٨ ساعة ابعد عن الأكل والشرب الملوّن: الشاي والقهوة والكولا والبنجر والصوصات.\nممنوع التدخين ٤٨ ساعة.\nحساسية خفيفة طبيعية، استعمل معجون للأسنان الحساسة.\nاشرب المشروبات الملونة بالشفاطة بعد كده علشان النتيجة تعيش أطول.' },
    { id: 'braces', title: 'بعد تركيب التقويم', body: 'وجع خفيف أول ٣ لـ ٥ أيام طبيعي، وتقدر تاخد مسكن عادي.\nابعد عن الأكل الناشف واللزق زي اللبان والكراميل والمكسرات.\nقطّع الأكل حتت صغيرة.\nنضف بعد كل أكلة بالفرشة الخاصة بالتقويم.\nلو سلك بيعوّر حط عليه الشمع اللي اديناهولك.\nلو حاجة اتفكت أو اتكسرت كلمنا نحدد معاد.' },
    { id: 'root-canal', title: 'بعد علاج العصب', body: 'متاكلش على السنة دي لحد ما تركب الطربوش.\nوجع خفيف لما تعض طبيعي أول كام يوم.\nخد المسكن في مواعيده لو احتجته.\nلو الحشو المؤقت وقع أو حصل ورم، كلمنا على طول.\nالسنة بعد العصب محتاجة طربوش علشان متتكسرش، احجز معاده.' },
  ],
  en: [
    { id: 'extraction', title: 'After a tooth extraction', body: 'Bite on the gauze for 30 minutes and keep talking to a minimum.\nDo not rinse or spit for the first 24 hours.\nPut ice on your cheek for 10 minutes on, 10 minutes off, on the first day only.\nEat soft, cool or lukewarm food. Avoid hot food and straws.\nNo smoking for at least 48 hours.\nFrom day two, rinse gently with warm salt water after meals.\nCall us if bleeding does not stop or pain gets worse after 3 days.' },
    { id: 'filling', title: 'After a filling', body: 'With a white filling you can eat once the numbness wears off.\nWith a silver filling, wait 2 hours before chewing hard food.\nWait for the numbness to wear off so you do not bite your cheek or tongue.\nMild sensitivity to hot and cold is normal for the first week.\nIf your bite feels high or pain continues, call us to adjust it.' },
    { id: 'implant', title: 'After an implant', body: 'Apply ice outside for 10 minutes every hour on the first day.\nTake your medicine on time and finish the antibiotic.\nEat soft, cool food for 3 days and chew on the other side.\nDo not smoke until the implant has healed.\nBrush gently as usual, avoiding the area for the first 2 days.\nMild swelling is normal for up to 3 days. Call us if it grows or you get a fever.\nRemember your stitch removal and follow-up visit.' },
    { id: 'whitening', title: 'After whitening', body: 'For 48 hours avoid coloured food and drinks: tea, coffee, cola, beetroot and sauces.\nNo smoking for 48 hours.\nMild sensitivity is normal; use a toothpaste for sensitive teeth.\nUse a straw for coloured drinks afterwards to keep the result longer.' },
    { id: 'braces', title: 'After getting braces', body: 'Mild soreness for 3 to 5 days is normal; a regular painkiller helps.\nAvoid hard and sticky food like gum, caramel and nuts.\nCut food into small pieces.\nClean after every meal with an orthodontic brush.\nIf a wire rubs, cover it with the wax we gave you.\nIf something comes loose or breaks, call us for an appointment.' },
    { id: 'root-canal', title: 'After a root canal', body: 'Do not chew on that tooth until the crown is fitted.\nMild pain when biting is normal for a few days.\nTake a painkiller on schedule if you need it.\nIf the temporary filling falls out or you notice swelling, call us right away.\nA tooth after a root canal needs a crown so it does not break; book that visit.' },
  ],
};

export const SECTION_IDS = ['hero', 'about', 'services', 'beforeafter', 'portfolio', 'testimonials', 'faq', 'hours', 'booking'] as const;
export type SectionId = typeof SECTION_IDS[number];

/** Demo content applied when a doctor starts from an upload or a template. */
export function demoConfig(lang: 'ar' | 'en' = 'ar') {
  return {
    v: 1,
    template: 'clinic',
    lang,
    clinic: {
      name: 'عيادة سمايل لطب الأسنان',
      phone: '',
      whatsapp: '',
      address: 'مدينة نصر، القاهرة',
      logo: '',
      doctor: 'د. يوسف كمال',
      email: '',
      facebook: '', instagram: '', tiktok: '',
    },
    look: { palette: 'midnight', accent: '', speed: 30, smooth: 6, fit: 'auto', quality: 240 },
    video: null as null | object,
    captions: ['ابتسامتك الجديدة تبدأ من هنا', 'تخطيط ديجيتال وعلاج بدقة', 'ابتسامة كاملة في أيام مش شهور', 'احجز كشفك تحت'],
    sections: SECTION_IDS.map(id => ({ id, on: id !== 'beforeafter' && id !== 'portfolio' })),
    hero: {
      eyebrow: 'عرض الشهر ده',
      title: 'أول كشف علينا.',
      sub: 'اللي اتفرجت عليه ده هو بالظبط إزاي بنخطط كل حالة. تعالى شوف خطتك قبل ما تاخد أي قرار.',
      cta: 'احجز زيارتك',
    },
    about: {
      title: 'تعرّف على الدكتور',
      text: 'خبرة أكتر من ١٢ سنة في الزراعة وتجميل الأسنان. قاعدتنا بسيطة: تشوف ابتسامتك النهائية قبل أول جلسة، وتعرف التكلفة كاملة قبل ما تبدأ.',
      team: [
        { name: 'د. يوسف كمال', role: 'الزراعة والتركيبات', photo: '' },
        { name: 'د. ليلى سمير', role: 'التجميل والفينير', photo: '' },
      ],
    },
    services: [
      { name: 'زراعة الأسنان', desc: 'زرعة أصلية + تاج، وضمان مكتوب', price: 'من ١٨٬٠٠٠ جنيه' },
      { name: 'ابتسامة هوليوود', desc: 'فينير إي ماكس أو زيركون', price: 'من ٦٬٥٠٠ جنيه للسنة' },
      { name: 'تبييض الأسنان', desc: 'جلسة واحدة في العيادة', price: 'من ٣٬٥٠٠ جنيه' },
      { name: 'تقويم الأسنان', desc: 'معدن أو سيراميك أو شفاف', price: 'من ٢٥٬٠٠٠ جنيه' },
      { name: 'كشف وتنظيف', desc: 'إزالة جير وتلميع', price: 'من ٨٠٠ جنيه' },
    ],
    beforeafter: [] as { before: string; after: string; title: string }[],
    portfolio: [] as { src: string; cat: string }[],
    testimonials: [
      { text: 'جيت بطقم متحرك وخرجت بأسنان ثابتة. رجعت آكل كل حاجة.', name: 'حسن م.', meta: 'زراعة' },
      { text: 'شفت الخطة على الشاشة الأول، فعرفت بالظبط أنا بدفع في إيه.', name: 'رانيا س.', meta: 'زرعتين' },
      { text: 'كنت بخاف من دكتور الأسنان. مفيش وجع، والعيادة هادية جدًا.', name: 'منى أ.', meta: 'فينير' },
    ],
    faq: [
      { q: 'الكشف الأول بكام؟', a: 'الكشف الأول مجاني في عرض الشهر ده.' },
      { q: 'في تقسيط؟', a: 'أيوه، في تقسيط على العلاجات الكبيرة. اسأل في الزيارة.' },
      { q: 'العلاج بيوجع؟', a: 'بنستخدم بنج موضعي هادي، ومعظم المرضى مش بيحسوا بحاجة.' },
    ],
    hours: { text: 'من السبت للخميس، من ١٢ الضهر لـ ١٠ بالليل', map: true },
    booking: {
      title: 'سيب رقمك، وإحنا نكلمك نحدد المعاد.',
      sub: 'أو ابعتلنا واتساب على طول.',
      interests: ['زراعة الأسنان', 'تجميل وفينير', 'تبييض', 'تقويم', 'كشف / لسه مش متأكد'],
    },
    instructions: {
      public: false,
      items: INSTRUCTIONS[lang].map(x => ({ ...x })),
    },
    pages: [] as any[],
  };
}

export type SiteConfig = ReturnType<typeof demoConfig>;
