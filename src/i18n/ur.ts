// Urdu dictionary (default language). Simple everyday Urdu, short sentences.
// Placeholders use {name}. Numbers are inserted by code, never written here.
export const ur = {
  "app.name": "بجلی بچت",
  "app.tagline": "بل آنے سے پہلے 200 یونٹ سے اوپر جانے سے بچیں",
  "app.sub": "200 یونٹ سے ایک یونٹ بھی زیادہ ہوا تو بل بہت بڑھ سکتا ہے۔ ہم آپ کو پہلے ہی خبردار کریں گے۔",
  "lang.toggle": "English",
  "lang.toggleLabel": "زبان بدلیں",

  "landing.scan": "اپنے بل کی تصویر لیں",
  "landing.sample": "نمونہ بل آزمائیں",
  "landing.manual": "خود درج کریں",
  "landing.privacy": "آپ کی تصویریں صرف نمبر پڑھنے کے لیے استعمال ہوتی ہیں اور محفوظ نہیں کی جاتیں۔",
  "landing.continue": "اپنے پچھلے بل پر واپس جائیں",
  "landing.how1": "بل کی تصویر لیں یا خود لکھیں",
  "landing.how2": "دیکھیں آپ 200 سے کتنا دور ہیں",
  "landing.how3": "مہینے کے بیچ میٹر پڑھ کر روزانہ کی حد جانیں",

  "nav.bill": "بل",
  "nav.tracker": "میٹر",
  "nav.plan": "پلان",
  "nav.about": "معلومات",
  "nav.main": "مین مینو",

  "common.back": "واپس",
  "common.next": "آگے",
  "common.confirm": "تصدیق کریں",
  "common.cancel": "منسوخ",
  "common.save": "محفوظ کریں",
  "common.delete": "مٹائیں",
  "common.edit": "تبدیل کریں",
  "common.close": "بند کریں",
  "common.units": "یونٹ",
  "common.rs": "روپے",
  "common.approx": "اندازاً",
  "common.projection": "اندازہ",
  "common.sampleBadge": "نمونہ بل (مثال کے لیے)",
  "common.manualInstead": "اس کی بجائے خود درج کریں",
  "common.tryAgain": "دوبارہ کوشش کریں",
  "common.loading": "لوڈ ہو رہا ہے…",
  "common.optional": "اختیاری",
  "common.required": "ضروری",
  "common.checkDisco": "اپنی بجلی کمپنی سے تصدیق کریں",
  "common.asPerReports": "خبروں کے مطابق",
  "common.home": "شروع",

  "steps.label": "مرحلہ {n} از {total}",
  "steps.scan": "تصویر",
  "steps.confirm": "تصدیق",
  "steps.bill": "بل",
  "steps.tracker": "میٹر",
  "steps.plan": "پلان",

  "error.title": "کچھ غلط ہو گیا",
  "error.body": "پریشان نہ ہوں، آپ کا ڈیٹا محفوظ ہے۔ دوبارہ کوشش کریں۔",
  "notFound.title": "یہ صفحہ نہیں ملا",
} as const;

export type DictKey = keyof typeof ur;
export type Dict = Record<DictKey, string>;
