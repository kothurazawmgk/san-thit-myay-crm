import type { CustomerInput, FollowupInput, PropertyInput, TeamMemberInput } from '../types/crm';
import { addDaysISO, getTodayISO } from './validation';

export interface SampleDataset {
  teamMembers: Array<{ key: string; data: TeamMemberInput }>;
  customers: Array<{ key: string; data: CustomerInput }>;
  properties: Array<{ key: string; recordedByKey?: string; data: PropertyInput }>;
  followups: Array<{
    customerKey: string;
    propertyKey: string;
    data: Omit<FollowupInput, 'customerId' | 'customerName' | 'propertyId'>;
  }>;
}

export function buildMyanmarSampleData(): SampleDataset {
  const today = getTodayISO();
  const yesterday = addDaysISO(-1);
  const inTwoDays = addDaysISO(2);
  const inFiveDays = addDaysISO(5);

  return {
    teamMembers: [
      {
        key: 'member_thura',
        data: {
          name: 'ကိုသူရ',
          phone: '09-795001122',
          email: '',
          role: 'admin',
          status: 'active',
          linkedUid: '',
          notes: 'ဗဟန်းနှင့် မြောက်ဒဂုံ အရောင်းတာဝန်ခံ',
        },
      },
      {
        key: 'member_may',
        data: {
          name: 'မေသဇင်',
          phone: '09-450112233',
          email: '',
          role: 'agent',
          status: 'active',
          linkedUid: '',
          notes: 'မရမ်းကုန်းနှင့် ကမာရွတ် အကျိုးဆောင်',
        },
      },
    ],
    properties: [
      {
        key: 'prop_condo_bahan',
        recordedByKey: 'member_thura',
        data: {
          title: 'Golden Valley Residence — 3BR Condo (1,680 sqft)',
          propertyCode: 'STM-BHN-001',
          propertyType: 'condo',
          landType: 'grant',
          facing: 'east',
          listingMode: 'sale',
          priceLakhs: 4850,
          commissionRate: '2%',
          township: 'ဗဟန်း (Bahan)',
          ward: 'ရွှေတောင်ကြား ၁ ရပ်ကွက်',
          areaSize: '1,680 sqft',
          squareFeet: '1,680',
          pricePerSqft: '2.89 သိန်း',
          bedrooms: 3,
          sellerName: 'ဦးအောင်မင်းသူ',
          sellerPhone: '09-5142881',
          status: 'available',
          description: 'ရွှေတောင်ကြားအနီး၊ 24hr Backup Generator၊ ရေကူးကန်နှင့် ကားပါကင်ပါဝင်သည်။ ပိုင်ရှင်တိုက်ရိုက် ညှိနှိုင်းနိုင်သည်။',
          recordedBy: 'ကိုသူရ',
          recordedByMemberId: '',
          latitude: 0,
          longitude: 0,
          mapAddress: '',
          photoCount: 0,
        },
      },
      {
        key: 'prop_villa_mayangone',
        recordedByKey: 'member_may',
        data: {
          title: 'မရမ်းကုန်း ၇ မိုင် ၂ ထပ် လုံးချင်းအိမ် (RC)',
          propertyCode: 'STM-MYG-002',
          propertyType: 'villa',
          landType: 'freehold',
          facing: 'south',
          listingMode: 'sale',
          priceLakhs: 12500,
          commissionRate: '2%',
          township: 'မရမ်းကုန်း (Mayangone)',
          ward: '၇ မိုင် ရပ်ကွက်',
          areaSize: '50 x 70 ပေ',
          squareFeet: '3,500',
          pricePerSqft: '3.57 သိန်း',
          bedrooms: 5,
          sellerName: 'ဒေါ်သီတာလွင်',
          sellerPhone: '09-798234110',
          status: 'available',
          description: 'ဘိုးဘွားပိုင်မြေ၊ ကျွန်းပါကေးခင်းပြီး၊ ခြံကျယ် ကား ၄ စီးရပ်နိုင်သည်။',
          recordedBy: 'မေသဇင်',
          recordedByMemberId: '',
          latitude: 0,
          longitude: 0,
          mapAddress: '',
          photoCount: 0,
        },
      },
      {
        key: 'prop_land_northdagon',
        recordedByKey: 'member_thura',
        data: {
          title: 'မြောက်ဒဂုံ ၃၅ ရပ်ကွက် ဂရန်အမည်ပေါက် မြေကွက်',
          propertyCode: 'STM-NDG-003',
          propertyType: 'land',
          landType: 'grant_owner_name',
          facing: 'north',
          listingMode: 'sale',
          priceLakhs: 2150,
          commissionRate: '3%',
          township: 'မြောက်ဒဂုံ (North Dagon)',
          ward: '၃၅ ရပ်ကွက်',
          areaSize: '40 x 60 ပေ',
          squareFeet: '2,400',
          pricePerSqft: '0.9 သိန်း',
          bedrooms: 0,
          sellerName: 'ဦးကျော်ဇေယျ',
          sellerPhone: '09-421098765',
          status: 'reserved',
          description: 'ကွန်ကရစ်လမ်းမေးတင်၊ နှစ် ၆၀ ဂရန်အမည်ပေါက် အရှုပ်အရှင်းကင်းသည်။',
          recordedBy: 'ကိုသူရ',
          recordedByMemberId: '',
          latitude: 0,
          longitude: 0,
          mapAddress: '',
          photoCount: 0,
        },
      },
    ],
    customers: [
      {
        key: 'cust_thura',
        data: {
          name: 'ဦးသူရအောင်',
          phone: '09-795112340',
          email: 'thura.aung@example.com',
          secondaryContact: 'Viber: 09-795112340',
          clientType: 'buyer',
          stage: 'negotiation',
          budgetLakhs: 5000,
          preferredTownship: 'ဗဟန်း (Bahan)',
          ward: 'ရွှေတောင်ကြား ၁ ရပ်ကွက်',
          propertyInterest: 'condo',
          source: 'facebook',
          nextFollowupDate: today,
          notes: 'ဗဟန်းနှင့် ရန်ကင်းတစ်ဝိုက် 3BR ကွန်ဒို ရှာနေသည်။ Golden Valley Residence ကို စိတ်ဝင်စားပြီး ဈေးညှိနှိုင်းရန် ချိန်းထားသည်။',
        },
      },
      {
        key: 'cust_su_myat',
        data: {
          name: 'ဒေါ်စုမြတ်နိုး',
          phone: '09-450887123',
          email: 'sumyat.noe@example.com',
          secondaryContact: 'Viber: 09-450887123',
          clientType: 'investor',
          stage: 'site_visit',
          budgetLakhs: 2500,
          preferredTownship: 'မြောက်ဒဂုံ (North Dagon)',
          ward: '၃၅ ရပ်ကွက်',
          propertyInterest: 'land',
          source: 'referral',
          nextFollowupDate: yesterday,
          notes: 'ဂရန်အမည်ပေါက် 40x60 မြေကွက် ရင်းနှီးမြှုပ်နှံရန် စုံစမ်းထားသည်။ ၃၅ နှင့် ၃၆ ရပ်ကွက် ဦးစားပေး။',
        },
      },
      {
        key: 'cust_min_khant',
        data: {
          name: 'ကိုမင်းခန့်ကျော်',
          phone: '09-962334109',
          email: 'minkhant.kyaw@example.com',
          secondaryContact: 'Telegram: @minkhant_ygn',
          clientType: 'buyer',
          stage: 'contacted',
          budgetLakhs: 13000,
          preferredTownship: 'မရမ်းကုန်း (Mayangone)',
          ward: '၇ မိုင် ရပ်ကွက်',
          propertyInterest: 'villa',
          source: 'phone',
          nextFollowupDate: inTwoDays,
          notes: 'မိသားစုနေထိုင်ရန် ၇ မိုင် သို့မဟုတ် ၈ မိုင်တစ်ဝိုက် ခြံဝန်းကျယ် လုံးချင်းအိမ် ရှာနေသည်။',
        },
      },
      {
        key: 'cust_hnin_wai',
        data: {
          name: 'မနှင်းဝေလွင်',
          phone: '09-254009812',
          email: 'hninwai.lwin@example.com',
          secondaryContact: '',
          clientType: 'tenant',
          stage: 'new',
          budgetLakhs: 18,
          preferredTownship: 'ကမာရွတ် (Kamayut)',
          ward: 'လှည်းတန်း ၃ ရပ်ကွက်',
          propertyInterest: 'apartment',
          source: 'walk_in',
          nextFollowupDate: inFiveDays,
          notes: 'လှည်းတန်းအနီး ၁ လ ၁၅-၁၈ သိန်းဝန်းကျင် Fully Furnished ကွန်ဒို/တိုက်ခန်း ၁ နှစ်စာချုပ် ငှားရမ်းလိုသည်။',
        },
      },
    ],
    followups: [
      {
        customerKey: 'cust_thura',
        propertyKey: 'prop_condo_bahan',
        data: {
          channel: 'call',
          dueDate: today,
          status: 'pending',
          summary: 'Golden Valley 3BR ကွန်ဒို ပိုင်ရှင်ဈေးနှုန်း ၄,၇၅၀ သိန်း အကြောင်းပြန်ရန်',
          outcomeNote: '',
        },
      },
      {
        customerKey: 'cust_su_myat',
        propertyKey: 'prop_land_northdagon',
        data: {
          channel: 'site_visit',
          dueDate: yesterday,
          status: 'pending',
          summary: 'မြောက်ဒဂုံ ၃၅ ရပ်ကွက် မြေကွက် ကွင်းဆင်းပြသပြီး ဂရန်မိတ္တူပေးပို့ရန်',
          outcomeNote: '',
        },
      },
      {
        customerKey: 'cust_min_khant',
        propertyKey: 'prop_villa_mayangone',
        data: {
          channel: 'viber',
          dueDate: inTwoDays,
          status: 'pending',
          summary: '၇ မိုင် RC ၂ ထပ်အိမ် ဓာတ်ပုံများနှင့် ကြမ်းခင်းအကျယ်အဝန်း Viber ပို့ပေးရန်',
          outcomeNote: '',
        },
      },
    ],
  };
}
