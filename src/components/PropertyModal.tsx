import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  COPY,
  FACING_LABELS,
  LAND_TYPE_LABELS,
  LISTING_MODE_LABELS,
  MYANMAR_TOWNSHIPS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../lib/i18n';
import type { StoredPropertyPhoto } from '../lib/photoStore';
import {
  FACING_DIRECTIONS,
  FIELD_LIMITS,
  LAND_TYPES,
  LISTING_MODES,
  PROPERTY_CATEGORIES,
  PROPERTY_STATUSES,
  validatePropertyInput,
} from '../lib/validation';
import type { Language, Property, PropertyInput } from '../types/crm';
import { CameraCapturePanel } from './CameraCapturePanel';
import { PropertyLocationPicker } from './PropertyMapView';

interface PropertyModalProps {
  open: boolean;
  lang: Language;
  isOnline: boolean;
  initialProperty: Property | null;
  initialPhotos: StoredPropertyPhoto[];
  onClose: () => void;
  onSubmit: (data: PropertyInput, photos: StoredPropertyPhoto[]) => Promise<void>;
}

function emptyPropertyForm(): PropertyInput {
  return {
    title: '',
    propertyType: 'condo',
    landType: '',
    facing: '',
    listingMode: 'sale',
    priceLakhs: 0,
    township: '',
    areaSize: '',
    squareFeet: '',
    pricePerSqft: '',
    bedrooms: 2,
    sellerName: '',
    sellerPhone: '',
    status: 'available',
    description: '',
    latitude: 0,
    longitude: 0,
    mapAddress: '',
    photoCount: 0,
  };
}

export const PropertyModal: React.FC<PropertyModalProps> = ({
  open,
  lang,
  isOnline,
  initialProperty,
  initialPhotos,
  onClose,
  onSubmit,
}) => {
  const t = COPY[lang];
  const [form, setForm] = useState<PropertyInput>(emptyPropertyForm);
  const [photos, setPhotos] = useState<StoredPropertyPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialProperty) {
      setForm({
        title: initialProperty.title,
        propertyType: initialProperty.propertyType,
        landType: initialProperty.landType ?? '',
        facing: initialProperty.facing ?? '',
        listingMode: initialProperty.listingMode,
        priceLakhs: initialProperty.priceLakhs,
        township: initialProperty.township,
        areaSize: initialProperty.areaSize,
        squareFeet: initialProperty.squareFeet ? String(initialProperty.squareFeet) : '',
        pricePerSqft: initialProperty.pricePerSqft ? String(initialProperty.pricePerSqft) : '',
        bedrooms: initialProperty.bedrooms,
        sellerName: initialProperty.sellerName,
        sellerPhone: initialProperty.sellerPhone,
        status: initialProperty.status,
        description: initialProperty.description,
        latitude: Number(initialProperty.latitude ?? 0),
        longitude: Number(initialProperty.longitude ?? 0),
        mapAddress: initialProperty.mapAddress ?? '',
        photoCount: Number(initialProperty.photoCount ?? initialPhotos.length),
      });
      setPhotos(initialPhotos);
    } else {
      setForm(emptyPropertyForm());
      setPhotos([]);
    }
  }, [open, initialProperty, initialPhotos]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errCode = validatePropertyInput(form);
    if (errCode) {
      setError(errCode === 'TITLE_REQUIRED' ? t.validationTitle : t.validationTownship);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ ...form, photoCount: photos.length }, photos);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {initialProperty ? t.edit : t.addProperty}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Camera & Property Photos */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <CameraCapturePanel lang={lang} photos={photos} onChange={setPhotos} />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">{t.fieldPropTitle} *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.PROPERTY_TITLE_MAX}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={
                lang === 'my'
                  ? 'ဥပမာ - ဗဟန်း ရွှေတောင်ကြား 3BR ကွန်ဒို'
                  : 'e.g., Bahan Golden Valley 3BR Condo'
              }
              className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldListingMode}</label>
              <select
                value={form.listingMode}
                onChange={(e) =>
                  setForm((f) => ({ ...f, listingMode: e.target.value as PropertyInput['listingMode'] }))
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              >
                {LISTING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {LISTING_MODE_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldPropertyInterest}</label>
              <select
                value={form.propertyType}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    propertyType: e.target.value as PropertyInput['propertyType'],
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              >
                {PROPERTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {PROPERTY_TYPE_LABELS[cat][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldLandType}</label>
              <select
                value={form.landType}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    landType: e.target.value as PropertyInput['landType'],
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              >
                <option value="">{t.landTypeNone}</option>
                {LAND_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {LAND_TYPE_LABELS[lt][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldFacing}</label>
              <select
                value={form.facing}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    facing: e.target.value as PropertyInput['facing'],
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              >
                <option value="">{t.facingNone}</option>
                {FACING_DIRECTIONS.map((dir) => (
                  <option key={dir} value={dir}>
                    {FACING_LABELS[dir][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">{t.fieldStatus}</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as PropertyInput['status'] }))
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              >
                {PROPERTY_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {PROPERTY_STATUS_LABELS[st][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldPrice}</label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.BUDGET_MAX}
                step="any"
                value={form.priceLakhs || ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priceLakhs: Number(e.target.value) || 0 }))
                }
                placeholder="4500"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldTownship} *</label>
              <input
                type="text"
                required
                list="property-townships"
                maxLength={FIELD_LIMITS.TOWNSHIP_MAX}
                value={form.township}
                onChange={(e) => setForm((f) => ({ ...f, township: e.target.value }))}
                placeholder="ဗဟန်း (Bahan)"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
              <datalist id="property-townships">
                {MYANMAR_TOWNSHIPS.map((tw) => (
                  <option key={tw} value={tw} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldSquareFeet}</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.SQUARE_FEET_MAX}
                value={form.squareFeet}
                onChange={(e) => setForm((f) => ({ ...f, squareFeet: e.target.value }))}
                placeholder={lang === 'my' ? 'ဥပမာ 2400 / 40x60 / 2.5 ဧက' : 'e.g. 2,400 sqft'}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">
                  {t.fieldPricePerSqft}
                </label>
                {(() => {
                  const parsedSqft = Number(
                    form.squareFeet.replace(/,/g, '').match(/\d+(\.\d+)?/)?.[0] ?? 0
                  );
                  return form.priceLakhs > 0 && parsedSqft > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          pricePerSqft: `${Number((f.priceLakhs / parsedSqft).toFixed(2))} ${t.lakhsUnit}`,
                        }))
                      }
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      {t.autoCalc}
                    </button>
                  ) : null;
                })()}
              </div>
              <input
                type="text"
                maxLength={FIELD_LIMITS.PRICE_PER_SQFT_MAX}
                value={form.pricePerSqft}
                onChange={(e) => setForm((f) => ({ ...f, pricePerSqft: e.target.value }))}
                placeholder={lang === 'my' ? 'ဥပမာ 2.5 သိန်း / 250,000 ကျပ်' : 'e.g. 2.5 Lakhs / 250k MMK'}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldArea}</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.AREA_SIZE_MAX}
                value={form.areaSize}
                onChange={(e) => setForm((f) => ({ ...f, areaSize: e.target.value }))}
                placeholder="40 x 60 ပေ / 1,650 sqft"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldBedrooms}</label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.BEDROOMS_MAX}
                value={form.bedrooms}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bedrooms: Number(e.target.value) || 0 }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Street Address + Map Pin Picker */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                {lang === 'my' ? 'လမ်းလိပ်စာ / အနီးအနား အထင်ကရ' : 'Street Address / Landmark'}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.MAP_ADDRESS_MAX}
                value={form.mapAddress}
                onChange={(e) => setForm((f) => ({ ...f, mapAddress: e.target.value }))}
                placeholder={
                  lang === 'my'
                    ? 'ဥပမာ - ရွှေတောင်ကြားလမ်း၊ ဗဟန်းမြို့နယ်'
                    : 'e.g., Golden Valley Rd, Bahan Township'
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>

            <PropertyLocationPicker
              lang={lang}
              latitude={form.latitude}
              longitude={form.longitude}
              isOnline={isOnline}
              onChange={(lat, lng) => setForm((f) => ({ ...f, latitude: lat, longitude: lng }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldSellerName}</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                value={form.sellerName}
                onChange={(e) => setForm((f) => ({ ...f, sellerName: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{t.fieldSellerPhone}</label>
              <input
                type="tel"
                maxLength={FIELD_LIMITS.PHONE_MAX}
                value={form.sellerPhone}
                onChange={(e) => setForm((f) => ({ ...f, sellerPhone: e.target.value }))}
                placeholder="09-xxxxxxxxx"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">{t.fieldDescription}</label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.PROPERTY_DESC_MAX}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? '...' : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
