import {
  FACING_LABELS,
  LAND_TYPE_LABELS,
  LISTING_MODE_LABELS,
  PROPERTY_TYPE_LABELS,
} from './i18n';
import type { Property } from '../types/crm';

export type OfflineAdLanguage = 'my' | 'en' | 'bilingual';
export type OfflineAdTone = 'professional' | 'urgent' | 'friendly';

interface OfflineAdTemplateInput {
  property: Property;
  language: OfflineAdLanguage;
  tone: OfflineAdTone;
  agencyName: string;
  contactName: string;
  contactPhone: string;
  variationIndex?: number;
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(n);
}

function cleanText(val: string | undefined | null): string {
  return (val ?? '').trim();
}

function buildLocationText(property: Property): string {
  const parts = [cleanText(property.ward), cleanText(property.township), cleanText(property.mapAddress)].filter(
    Boolean
  );
  return parts.join('၊ ');
}

function buildLocationTextEn(property: Property): string {
  const parts = [cleanText(property.ward), cleanText(property.township), cleanText(property.mapAddress)].filter(
    Boolean
  );
  return parts.join(', ');
}

function buildAreaTextMy(property: Property): string {
  const area = cleanText(property.areaSize);
  const sqft = cleanText(property.squareFeet);
  const parts: string[] = [];
  if (area) parts.push(area);
  if (sqft && !area.toLowerCase().includes(sqft.toLowerCase())) {
    parts.push(/sqft|ပေ|ဧက/i.test(sqft) ? sqft : `${sqft} sqft`);
  }
  if (property.bedrooms > 0) {
    parts.push(`အိပ်ခန်း ${property.bedrooms} ခန်း`);
  }
  return parts.join(' · ');
}

function buildAreaTextEn(property: Property): string {
  const area = cleanText(property.areaSize);
  const sqft = cleanText(property.squareFeet);
  const parts: string[] = [];
  if (area) parts.push(area);
  if (sqft && !area.toLowerCase().includes(sqft.toLowerCase())) {
    parts.push(/sqft/i.test(sqft) ? sqft : `${sqft} sqft`);
  }
  if (property.bedrooms > 0) {
    parts.push(`${property.bedrooms} Bedrooms`);
  }
  return parts.join(' · ');
}

function buildPriceTextMy(property: Property): string {
  if (property.priceLakhs <= 0) {
    return property.listingMode === 'rent' ? 'ညှိနှိုင်း (၁ လ)' : 'ညှိနှိုင်းဈေး';
  }
  const base = `${formatNumber(property.priceLakhs)} သိန်း${property.listingMode === 'rent' ? ' / လ' : ''}`;
  const perSqft = cleanText(property.pricePerSqft);
  if (!perSqft) return base;
  const perSqftLabel = /^[0-9,.\s]+$/.test(perSqft) ? `${perSqft} သိန်း/sqft` : perSqft;
  return `${base} (${perSqftLabel})`;
}

function buildPriceTextEn(property: Property): string {
  if (property.priceLakhs <= 0) {
    return 'Negotiable (Contact for price)';
  }
  const base = `${formatNumber(property.priceLakhs)} Lakhs MMK${property.listingMode === 'rent' ? ' / month' : ''}`;
  const perSqft = cleanText(property.pricePerSqft);
  if (!perSqft) return base;
  const perSqftLabel = /^[0-9,.\s]+$/.test(perSqft) ? `${perSqft} Lakhs/sqft` : perSqft;
  return `${base} (${perSqftLabel})`;
}

function extractTownshipTag(township: string): string {
  const englishMatch = township.match(/\(([A-Za-z\s]+)\)/);
  const base = englishMatch ? englishMatch[1] : township.replace(/[^A-Za-z0-9]/g, '');
  const compact = base.replace(/\s+/g, '');
  return compact ? `#${compact}` : '';
}

function buildBurmeseAd(input: OfflineAdTemplateInput): string {
  const { property, tone, agencyName, contactName, contactPhone } = input;
  const idx = Math.abs(input.variationIndex ?? 0) % 3;

  const propTypeMy = PROPERTY_TYPE_LABELS[property.propertyType].my;
  const modeMy = LISTING_MODE_LABELS[property.listingMode].my;
  const townshipShort = cleanText(property.township) || 'နေရာကောင်း';
  const codeSuffix = cleanText(property.propertyCode) ? ` (ID: ${cleanText(property.propertyCode)})` : '';

  const headlines: Record<OfflineAdTone, string[]> = {
    professional: [
      `🏡 ${townshipShort} ရှိ အဆင့်မြင့် ${propTypeMy} ${modeMy}${codeSuffix}`,
      `✨ စိတ်ချယုံကြည်စွာ ဝယ်ယူ/ငှားရမ်းနိုင်မည့် ${propTypeMy} ${modeMy}${codeSuffix}`,
      `🏛️ နေရာကောင်း၊ အချက်အလက်တိကျသော ${propTypeMy} ${modeMy}${codeSuffix}`,
    ],
    urgent: [
      `🔥 အမြန်${property.listingMode === 'rent' ? 'ငှား' : 'ရောင်း'}မည် — ${townshipShort} ရှိ ဈေးတန် ${propTypeMy}${codeSuffix}`,
      `⚡ လက်မလွှတ်သင့်သော အထူးတန် ${propTypeMy} ${modeMy}${codeSuffix}`,
      `💥 ရှားပါးနေရာကောင်း ${propTypeMy} (အမြန်ဆက်သွယ်ပါ)${codeSuffix}`,
    ],
    friendly: [
      `🌟 မိသားစုနှင့်အတူ အေးချမ်းပျော်ရွှင်စွာ နေထိုင်နိုင်မည့် ${propTypeMy}${codeSuffix}`,
      `🏡 စိတ်ကူးထဲက နေရာလေး — ${townshipShort} ရှိ ${propTypeMy} ${modeMy}${codeSuffix}`,
      `💫 နေရာကောင်းလေး ရှာနေသူများအတွက် ${propTypeMy} ${modeMy}${codeSuffix}`,
    ],
  };

  const intros: Record<OfflineAdTone, string> = {
    professional: `${cleanText(property.title)} — ပိုင်ဆိုင်မှုနှင့် အချက်အလက်များ ခိုင်မာတိကျပြီး စိတ်ချလက်ချ ရွေးချယ်နိုင်သည့် ${propTypeMy} ဖြစ်ပါသည်။`,
    urgent: `${cleanText(property.title)} — ဈေးနှုန်းတန်ပြီး အချိန်မရွေး အရောင်းအဝယ် ပြီးမြောက်နိုင်သော အခွင့်အရေးကောင်း ဖြစ်ပါသည်။`,
    friendly: `${cleanText(property.title)} — သွားလာရေးလွယ်ကူပြီး နေထိုင်ရန် အလွန်သင့်တော်သော ${propTypeMy} လေးကို မိတ်ဆက်ပေးပါရစေရှင်/ခင်ဗျာ။`,
  };

  const bullets: string[] = [];
  const location = buildLocationText(property);
  if (location) {
    bullets.push(`📍 တည်နေရာ — ${location}`);
  }
  bullets.push(`🏠 အမျိုးအစား — ${propTypeMy} (${modeMy})`);

  const area = buildAreaTextMy(property);
  if (area) {
    bullets.push(`📐 အကျယ်အဝန်း — ${area}`);
  }

  if (property.landType) {
    bullets.push(`📄 မြေအမျိုးအစား — ${LAND_TYPE_LABELS[property.landType].my}`);
  }

  if (property.facing) {
    bullets.push(`🧭 အလှည့် — ${FACING_LABELS[property.facing].my}`);
  }

  bullets.push(`💰 ဈေးနှုန်း — ${buildPriceTextMy(property)}`);

  const desc = cleanText(property.description);
  if (desc) {
    bullets.push(`✨ အထူးအချက်အလက်များ — ${desc}`);
  }

  const ctas: Record<OfflineAdTone, string> = {
    professional:
      'အသေးစိတ်အချက်အလက်များ သိရှိလိုပါက သို့မဟုတ် ကိုယ်တိုင်လာရောက် ကြည့်ရှုလိုပါက အောက်ပါဖုန်းနံပါတ်သို့ ဆက်သွယ်စုံစမ်းနိုင်ပါသည်။',
    urgent:
      'နေရာကောင်း ဈေးတန်လေးမို့ အမြန်ဆုံး ဖုန်းဆက်ပြီး ကြည့်ရှုဖို့ ချိန်းဆိုလိုက်ပါနော်!',
    friendly:
      'စိတ်ဝင်စားလို့ လာရောက်ကြည့်ရှုချင်တယ်ဆိုရင် Page Messenger သို့မဟုတ် ဖုန်း/Viber မှ အချိန်မရွေး မေးမြန်းနိုင်ပါတယ်နော်။',
  };

  const agencyLine = contactName
    ? `🏢 ${agencyName || 'ဆန်းသစ်မြေ အိမ်ခြံမြေ'} (${contactName})`
    : `🏢 ${agencyName || 'ဆန်းသစ်မြေ အိမ်ခြံမြေ'}`;
  const phoneLine = `📞 ${contactPhone || '[ဖုန်းနံပါတ် / Viber ထည့်ရန်]'}`;

  const townshipTag = extractTownshipTag(property.township);
  const modeTag = property.listingMode === 'rent' ? '#အိမ်အငှား' : '#အိမ်ခြံမြေအရောင်း';
  const tags = ['#MyanmarRealEstate', '#YangonProperty', modeTag, townshipTag]
    .filter(Boolean)
    .join(' ');

  return [
    headlines[tone][idx],
    '',
    intros[tone],
    '',
    ...bullets,
    '',
    ctas[tone],
    agencyLine,
    phoneLine,
    '',
    tags,
  ].join('\n');
}

function buildEnglishAd(input: OfflineAdTemplateInput): string {
  const { property, tone, agencyName, contactName, contactPhone } = input;
  const idx = Math.abs(input.variationIndex ?? 0) % 3;

  const propTypeEn = PROPERTY_TYPE_LABELS[property.propertyType].en;
  const modeEn = LISTING_MODE_LABELS[property.listingMode].en;
  const townshipShort = cleanText(property.township) || 'Prime Location';
  const codeSuffix = cleanText(property.propertyCode) ? ` [ID: ${cleanText(property.propertyCode)}]` : '';

  const headlines: Record<OfflineAdTone, string[]> = {
    professional: [
      `🏡 Prime ${propTypeEn} ${modeEn} in ${townshipShort}${codeSuffix}`,
      `✨ Well-Presented ${propTypeEn} ${modeEn} — ${townshipShort}${codeSuffix}`,
      `🏛️ Verified Listing: ${propTypeEn} ${modeEn} in ${townshipShort}${codeSuffix}`,
    ],
    urgent: [
      `🔥 Hot Deal! ${propTypeEn} ${modeEn} in ${townshipShort}${codeSuffix}`,
      `⚡ Must-See Value: ${propTypeEn} ${modeEn} (${townshipShort})${codeSuffix}`,
      `💥 Limited Availability — ${propTypeEn} ${modeEn} in ${townshipShort}${codeSuffix}`,
    ],
    friendly: [
      `🌟 Find Your Next Space — ${propTypeEn} ${modeEn} in ${townshipShort}${codeSuffix}`,
      `🏡 Warm & Welcoming ${propTypeEn} ${modeEn} at ${townshipShort}${codeSuffix}`,
      `💫 Ready to Explore? Lovely ${propTypeEn} in ${townshipShort}${codeSuffix}`,
    ],
  };

  const intros: Record<OfflineAdTone, string> = {
    professional: `${cleanText(property.title)} — A solid opportunity offering dependable ownership, practical layout, and strong long-term value.`,
    urgent: `${cleanText(property.title)} — Priced attractively for a swift transaction. Schedule your viewing before it is taken!`,
    friendly: `${cleanText(property.title)} — Conveniently situated and thoughtfully ready for comfortable living or smart investment.`,
  };

  const bullets: string[] = [];
  const location = buildLocationTextEn(property);
  if (location) {
    bullets.push(`📍 Location: ${location}`);
  }
  bullets.push(`🏠 Type: ${propTypeEn} (${modeEn})`);

  const area = buildAreaTextEn(property);
  if (area) {
    bullets.push(`📐 Size & Layout: ${area}`);
  }

  if (property.landType) {
    bullets.push(`📄 Ownership / Land Type: ${LAND_TYPE_LABELS[property.landType].en}`);
  }

  if (property.facing) {
    bullets.push(`🧭 Facing: ${FACING_LABELS[property.facing].en}`);
  }

  bullets.push(`💰 Price: ${buildPriceTextEn(property)}`);

  const desc = cleanText(property.description);
  if (desc) {
    bullets.push(`✨ Highlights: ${desc}`);
  }

  const ctas: Record<OfflineAdTone, string> = {
    professional: 'Contact us today for complete details or to arrange a private viewing.',
    urgent: 'Reach out right away by phone or Viber to lock in a viewing appointment!',
    friendly: 'Feel free to send us a message or call anytime — we would be happy to show you around.',
  };

  const agencyLine = contactName
    ? `🏢 ${agencyName || 'San Thit Myay Real Estate'} (${contactName})`
    : `🏢 ${agencyName || 'San Thit Myay Real Estate'}`;
  const phoneLine = `📞 ${contactPhone || '[Phone / Viber Number]'}`;

  const townshipTag = extractTownshipTag(property.township);
  const modeTag = property.listingMode === 'rent' ? '#PropertyForRent' : '#PropertyForSale';
  const tags = ['#MyanmarRealEstate', '#YangonProperty', modeTag, townshipTag]
    .filter(Boolean)
    .join(' ');

  return [
    headlines[tone][idx],
    '',
    intros[tone],
    '',
    ...bullets,
    '',
    ctas[tone],
    agencyLine,
    phoneLine,
    '',
    tags,
  ].join('\n');
}

export function buildOfflineAdCopy(input: OfflineAdTemplateInput): string {
  if (input.language === 'my') {
    return buildBurmeseAd(input);
  }
  if (input.language === 'en') {
    return buildEnglishAd(input);
  }
  return `${buildBurmeseAd(input)}\n\n━━━━━━━━━━\n\n${buildEnglishAd(input)}`;
}
