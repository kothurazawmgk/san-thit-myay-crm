import React, { useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMMISSION_RATE_LABELS,
  COPY,
  FACING_LABELS,
  formatLakhs,
  LAND_TYPE_LABELS,
  LISTING_MODE_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../lib/i18n';
import type { StoredPropertyPhoto } from '../lib/photoStore';
import { PROPERTY_STATUSES } from '../lib/validation';
import type {
  Customer,
  Language,
  Property,
  PropertyCategory,
  PropertyStatus,
  TeamMember,
} from '../types/crm';
import { hasCoordinates, PropertyMapView } from './PropertyMapView';

interface PropertiesViewProps {
  lang: Language;
  properties: Property[];
  customers: Customer[];
  teamMembers?: TeamMember[];
  propertyPhotosMap: Record<string, StoredPropertyPhoto[]>;
  isOnline: boolean;
  isAdmin?: boolean;
  loading: boolean;
  onAddProperty: () => void;
  onEditProperty: (property: Property) => void;
  onUpdateStatus: (id: string, status: PropertyStatus) => Promise<void>;
  onPinPropertyLocation: (
    propertyId: string,
    lat: number,
    lng: number,
    mapAddress: string
  ) => Promise<void>;
  onDeleteProperty: (id: string) => Promise<void>;
  onGenerateAdCopy: (property: Property) => void;
}

const PROPERTY_IMAGE_MAP: Partial<Record<PropertyCategory, string>> = {
  condo: '/src/assets/images/property_yangon_condo_1797309611721.jpg',
  villa: '/src/assets/images/property_bahan_villa_1797309514873.jpg',
  land: '/src/assets/images/property_land_plot_1797309516011.jpg',
};

const PropertyMedia: React.FC<{
  property: Property;
  lang: Language;
  photos: StoredPropertyPhoto[];
  onOpenGallery: () => void;
}> = ({ property, lang, photos, onOpenGallery }) => {
  const [failed, setFailed] = useState(false);
  const customCover = photos[0]?.dataUrl;
  const imgSrc = customCover || PROPERTY_IMAGE_MAP[property.propertyType];

  if (imgSrc && !failed) {
    return (
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <img
          src={imgSrc}
          alt={`${property.title} — ${property.township}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          onClick={photos.length > 0 ? onOpenGallery : undefined}
          className={`h-full w-full object-cover ${photos.length > 0 ? 'cursor-pointer' : ''}`}
        />
        {photos.length > 0 && (
          <button
            type="button"
            onClick={onOpenGallery}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-mono hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{photos.length}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-5 flex flex-col justify-between text-white">
      <div className="flex items-center justify-between">
        <Building2 className="w-6 h-6 text-emerald-400" />
        <span className="text-xs font-mono text-slate-300">
          {PROPERTY_TYPE_LABELS[property.propertyType][lang]}
        </span>
      </div>
      <div>
        <p className="text-xs text-emerald-300 font-medium">{property.township}</p>
        <p className="mt-1 text-base font-semibold leading-snug line-clamp-2">{property.title}</p>
      </div>
    </div>
  );
};

export const PropertiesView: React.FC<PropertiesViewProps> = ({
  lang,
  properties,
  customers,
  teamMembers = [],
  propertyPhotosMap,
  isOnline,
  isAdmin = false,
  loading,
  onAddProperty,
  onEditProperty,
  onUpdateStatus,
  onPinPropertyLocation,
  onDeleteProperty,
  onGenerateAdCopy,
}) => {
  const t = COPY[lang];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PropertyStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [galleryState, setGalleryState] = useState<{
    title: string;
    photos: StoredPropertyPhoto[];
    index: number;
  } | null>(null);

  const memberNameById = useMemo(
    () => new Map(teamMembers.map((m) => [m.id, m.name])),
    [teamMembers]
  );

  const resolveRecordedBy = (p: Property): string => {
    if (p.recordedByMemberId) {
      const liveName = memberNameById.get(p.recordedByMemberId);
      if (liveName) return liveName;
    }
    return p.recordedBy;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return properties.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      const landLabelMy = p.landType ? LAND_TYPE_LABELS[p.landType].my.toLowerCase() : '';
      const landLabelEn = p.landType ? LAND_TYPE_LABELS[p.landType].en.toLowerCase() : '';
      const facingLabelMy = p.facing ? FACING_LABELS[p.facing].my.toLowerCase() : '';
      const facingLabelEn = p.facing ? FACING_LABELS[p.facing].en.toLowerCase() : '';
      const commissionLabelMy = p.commissionRate
        ? (COMMISSION_RATE_LABELS[p.commissionRate]?.my ?? p.commissionRate).toLowerCase()
        : '';
      const commissionLabelEn = p.commissionRate
        ? (COMMISSION_RATE_LABELS[p.commissionRate]?.en ?? p.commissionRate).toLowerCase()
        : '';
      const recordedByDisplay = (
        (p.recordedByMemberId ? memberNameById.get(p.recordedByMemberId) : undefined) ??
        p.recordedBy
      ).toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.propertyCode.toLowerCase().includes(q) ||
        p.township.toLowerCase().includes(q) ||
        p.ward.toLowerCase().includes(q) ||
        p.mapAddress.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        recordedByDisplay.includes(q) ||
        p.squareFeet.toLowerCase().includes(q) ||
        p.pricePerSqft.toLowerCase().includes(q) ||
        p.commissionRate.toLowerCase().includes(q) ||
        commissionLabelMy.includes(q) ||
        commissionLabelEn.includes(q) ||
        landLabelMy.includes(q) ||
        landLabelEn.includes(q) ||
        facingLabelMy.includes(q) ||
        facingLabelEn.includes(q)
      );
    });
  }, [properties, search, statusFilter, memberNameById]);

  const getMatchedLeadsCount = (prop: Property) =>
    customers.filter(
      (c) =>
        c.stage !== 'lost' &&
        c.stage !== 'closed_won' &&
        c.propertyInterest === prop.propertyType &&
        (c.budgetLakhs <= 0 || prop.priceLakhs <= c.budgetLakhs * 1.15)
    ).length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.propertySearchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* List / Map View Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{lang === 'my' ? 'စာရင်း' : 'List'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{lang === 'my' ? 'မြေပုံ' : 'Map'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.all} ({properties.length})
            </button>
            {PROPERTY_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {PROPERTY_STATUS_LABELS[st][lang]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onAddProperty}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addProperty}</span>
          </button>
        </div>
      </div>

      {/* Map View or List Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === 'map' ? (
        <PropertyMapView
          lang={lang}
          properties={filtered}
          propertyPhotosMap={propertyPhotosMap}
          isOnline={isOnline}
          onEditProperty={onEditProperty}
          onPinPropertyLocation={onPinPropertyLocation}
        />
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-12 text-center space-y-3">
          <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            {t.noPropertiesTitle}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t.noPropertiesDesc}
          </p>
          <button
            type="button"
            onClick={onAddProperty}
            className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addProperty}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((prop) => {
            const matchedCount = getMatchedLeadsCount(prop);
            const isLocked = prop.status === 'sold' && !isAdmin;
            const photos = propertyPhotosMap[prop.id] ?? [];
            const pinned = hasCoordinates(prop);

            return (
              <article
                key={prop.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
              >
                <PropertyMedia
                  property={prop}
                  lang={lang}
                  photos={photos}
                  onOpenGallery={() =>
                    setGalleryState({ title: prop.title, photos, index: 0 })
                  }
                />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {LISTING_MODE_LABELS[prop.listingMode][lang]} ·{' '}
                        {PROPERTY_TYPE_LABELS[prop.propertyType][lang]}
                        {prop.landType ? ` · ${LAND_TYPE_LABELS[prop.landType][lang]}` : ''}
                        {prop.facing ? ` · ${FACING_LABELS[prop.facing][lang]}` : ''}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          prop.status === 'available'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : prop.status === 'reserved'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {PROPERTY_STATUS_LABELS[prop.status][lang]}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {prop.propertyCode && (
                        <p className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 tracking-wide">
                          ID: {prop.propertyCode}
                        </p>
                      )}
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {prop.title}
                      </h3>
                    </div>

                    <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-0.5">
                      <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatLakhs(prop.priceLakhs, lang)}
                      </p>
                      {prop.pricePerSqft && (
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          (
                          {/^[0-9,.\s]+$/.test(prop.pricePerSqft)
                            ? `${prop.pricePerSqft} ${t.lakhsUnit} / sqft`
                            : /sqft|ပေ/i.test(prop.pricePerSqft)
                            ? prop.pricePerSqft
                            : `${prop.pricePerSqft} / sqft`}
                          )
                        </span>
                      )}
                      {prop.commissionRate && (
                        <span className="text-xs font-medium text-amber-700 dark:text-amber-400 tabular-nums">
                          · {t.fieldCommission}:{' '}
                          <span
                            className={
                              prop.commissionRate === 'one_month'
                                ? 'font-semibold'
                                : 'font-mono font-semibold'
                            }
                          >
                            {COMMISSION_RATE_LABELS[prop.commissionRate]?.[lang] ??
                              prop.commissionRate}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center flex-wrap gap-x-2 gap-y-1">
                      <span>{prop.township}</span>
                      {prop.ward && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span>{prop.ward}</span>
                        </>
                      )}
                      {prop.squareFeet && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {/^[0-9,.\s]+$/.test(prop.squareFeet)
                              ? `${prop.squareFeet} ${t.sqftUnit}`
                              : prop.squareFeet}
                          </span>
                        </>
                      )}
                      {prop.areaSize && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono">{prop.areaSize}</span>
                        </>
                      )}
                      {prop.bedrooms > 0 && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {prop.bedrooms} {lang === 'my' ? 'အိပ်ခန်း' : 'BR'}
                          </span>
                        </>
                      )}
                    </div>

                    {(prop.mapAddress || pinned) && (
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                        <span className="inline-flex items-center gap-1 min-w-0 truncate">
                          <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span className="truncate">
                            {prop.mapAddress ||
                              `${prop.latitude.toFixed(4)}, ${prop.longitude.toFixed(4)}`}
                          </span>
                        </span>
                        {pinned && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${prop.latitude},${prop.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium shrink-0"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>{lang === 'my' ? 'မြေပုံ' : 'Map'}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {prop.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {prop.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span className="truncate">{prop.sellerName || '—'}</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                        {t.matchedLeads}: {matchedCount}
                      </span>
                    </div>

                    {resolveRecordedBy(prop) && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {t.fieldRecordedBy}:{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {resolveRecordedBy(prop)}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onGenerateAdCopy(prop)}
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/60 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>{t.generateAdCopyBtn}</span>
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {prop.sellerPhone && (
                          <a
                            href={`tel:${prop.sellerPhone.replace(/[^0-9+]/g, '')}`}
                            className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span className="font-mono">{prop.sellerPhone}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {prop.hasPendingWrites && (
                          <span
                            title={t.syncPending}
                            className="p-1.5 text-amber-600 dark:text-amber-400"
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {!isLocked ? (
                          <>
                            <select
                              aria-label={t.fieldStatus}
                              value={prop.status}
                              onChange={(e) =>
                                void onUpdateStatus(prop.id, e.target.value as PropertyStatus)
                              }
                              className="min-h-[38px] px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                            >
                              {PROPERTY_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {PROPERTY_STATUS_LABELS[st][lang]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => onEditProperty(prop)}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label={t.edit}
                              title={lang === 'my' ? 'ပုံရိုက်/Map/ပြင်ရန်' : 'Photos / Map / Edit'}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 px-2"
                            title={t.lockedSoldNote}
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteProperty(prop.id)}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          aria-label={t.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Gallery Lightbox Modal */}
      {galleryState && galleryState.photos.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          onClick={() => setGalleryState(null)}
        >
          <div
            className="w-full max-w-3xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{galleryState.title}</p>
                <p className="text-xs font-mono text-slate-300">
                  {galleryState.index + 1} / {galleryState.photos.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGalleryState(null)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-slate-900">
              <img
                src={galleryState.photos[galleryState.index].dataUrl}
                alt={`${galleryState.title} photo ${galleryState.index + 1}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain mx-auto"
              />
              {galleryState.photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryState((prev) =>
                        prev
                          ? {
                              ...prev,
                              index:
                                (prev.index - 1 + prev.photos.length) % prev.photos.length,
                            }
                          : null
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-slate-900/75 text-white inline-flex items-center justify-center hover:bg-slate-900 cursor-pointer"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryState((prev) =>
                        prev
                          ? { ...prev, index: (prev.index + 1) % prev.photos.length }
                          : null
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-slate-900/75 text-white inline-flex items-center justify-center hover:bg-slate-900 cursor-pointer"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
