import React, { useCallback, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  Camera,
  Crosshair,
  ExternalLink,
  MapPin,
  Navigation,
  Pencil,
  WifiOff,
} from 'lucide-react';
import {
  COPY,
  formatLakhs,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../lib/i18n';
import type { StoredPropertyPhoto } from '../lib/photoStore';
import type { Language, Property, PropertyCategory } from '../types/crm';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_YANGON_CENTER = { lat: 16.8409, lng: 96.1735 };
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const FALLBACK_CATEGORY_IMAGE: Partial<Record<PropertyCategory, string>> = {
  condo: '/src/assets/images/property_yangon_condo_1797309611721.jpg',
  villa: '/src/assets/images/property_bahan_villa_1797309514873.jpg',
  land: '/src/assets/images/property_land_plot_1797309516011.jpg',
};

export function hasCoordinates(prop: { latitude: number; longitude: number }): boolean {
  return (
    Number.isFinite(prop.latitude) &&
    Number.isFinite(prop.longitude) &&
    (Math.abs(prop.latitude) > 0.0001 || Math.abs(prop.longitude) > 0.0001)
  );
}

interface PropertyMarkerItemProps {
  property: Property;
  lang: Language;
  coverUrl?: string;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onEdit: () => void;
}

const PropertyMarkerItem: React.FC<PropertyMarkerItemProps> = ({
  property,
  lang,
  coverUrl,
  isSelected,
  onSelect,
  onClose,
  onEdit,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const t = COPY[lang];

  const pinColors =
    property.status === 'available'
      ? { bg: '#047857', border: '#064e3b', glyph: '#ffffff' }
      : property.status === 'reserved'
      ? { bg: '#d97706', border: '#92400e', glyph: '#ffffff' }
      : { bg: '#64748b', border: '#334155', glyph: '#ffffff' };

  const previewImg = coverUrl || FALLBACK_CATEGORY_IMAGE[property.propertyType];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: property.latitude, lng: property.longitude }}
        onClick={onSelect}
        title={property.title}
      >
        <Pin
          background={pinColors.bg}
          borderColor={pinColors.border}
          glyphColor={pinColors.glyph}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={270}>
          <div className="space-y-2 p-0.5 text-slate-900">
            {previewImg && (
              <img
                src={previewImg}
                alt={property.title}
                referrerPolicy="no-referrer"
                className="w-full h-28 object-cover rounded-lg bg-slate-100"
              />
            )}
            <div>
              <p className="text-xs font-semibold text-slate-900 leading-snug">
                {property.title}
              </p>
              <p className="text-sm font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                {formatLakhs(property.priceLakhs, lang)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {property.township} · {PROPERTY_TYPE_LABELS[property.propertyType][lang]}
              </p>
              {property.mapAddress && (
                <p className="text-[11px] text-slate-600 mt-0.5">{property.mapAddress}</p>
              )}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${property.latitude},${property.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-medium hover:bg-emerald-800"
              >
                <Navigation className="w-3 h-3" />
                <span>{lang === 'my' ? 'လမ်းညွှန်' : 'Directions'}</span>
              </a>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>{t.edit}</span>
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface PropertyMapViewProps {
  lang: Language;
  properties: Property[];
  propertyPhotosMap: Record<string, StoredPropertyPhoto[]>;
  isOnline: boolean;
  onEditProperty: (property: Property) => void;
  onPinPropertyLocation: (
    propertyId: string,
    lat: number,
    lng: number,
    mapAddress: string
  ) => Promise<void>;
}

export const PropertyMapView: React.FC<PropertyMapViewProps> = ({
  lang,
  properties,
  propertyPhotosMap,
  isOnline,
  onEditProperty,
  onPinPropertyLocation,
}) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [pinningPropertyId, setPinningPropertyId] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState(DEFAULT_YANGON_CENTER);

  const pinnedProperties = useMemo(
    () => properties.filter((p) => hasCoordinates(p)),
    [properties]
  );

  const pinningProperty = useMemo(
    () => properties.find((p) => p.id === pinningPropertyId) ?? null,
    [properties, pinningPropertyId]
  );

  const handleMapClick = useCallback(
    async (ev: MapMouseEvent) => {
      if (!pinningProperty || !ev.detail.latLng) return;
      const { lat, lng } = ev.detail.latLng;
      await onPinPropertyLocation(pinningProperty.id, lat, lng, pinningProperty.mapAddress);
      setSelectedPropertyId(pinningProperty.id);
      setPinningPropertyId(null);
      setMapCenter({ lat, lng });
    },
    [pinningProperty, onPinPropertyLocation]
  );

  const captureGpsForProperty = (prop: Property) => {
    setGpsStatus(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus(
        lang === 'my'
          ? 'ဤစက်တွင် GPS မရရှိနိုင်ပါ။'
          : 'GPS geolocation is not available on this device.'
      );
      return;
    }
    setGpsStatus(lang === 'my' ? 'GPS တည်နေရာ ရယူနေသည်...' : 'Capturing GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        await onPinPropertyLocation(prop.id, lat, lng, prop.mapAddress);
        setMapCenter({ lat, lng });
        setSelectedPropertyId(prop.id);
        setPinningPropertyId(null);
        setGpsStatus(
          lang === 'my'
            ? `တည်နေရာ သိမ်းဆည်းပြီး (${lat}, ${lng})`
            : `Location saved (${lat}, ${lng})`
        );
      },
      () => {
        setGpsStatus(
          lang === 'my'
            ? 'GPS ခွင့်ပြုချက် မရရှိပါ။ Map ပေါ်တွင် ကိုယ်တိုင်နှိပ်ပြီး Pin ချနိုင်ပါသည်။'
            : 'GPS permission denied. Tap directly on the map to drop a pin.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Interactive Map Canvas (8 cols) */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {pinningProperty ? (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {lang === 'my'
                  ? `Map ပေါ်တွင် နှိပ်ပြီး "${pinningProperty.title}" အတွက် Pin ချပါ`
                  : `Tap anywhere on the map to drop pin for "${pinningProperty.title}"`}
              </span>
            ) : (
              <span>
                {lang === 'my'
                  ? `Pin ချထားသော အိမ်ခြံမြေ ${pinnedProperties.length} / ${properties.length}`
                  : `${pinnedProperties.length} of ${properties.length} properties pinned on map`}
              </span>
            )}
          </div>
          {pinningProperty && (
            <button
              type="button"
              onClick={() => setPinningPropertyId(null)}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline cursor-pointer"
            >
              {COPY[lang].cancel}
            </button>
          )}
        </div>

        {gpsStatus && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
            {gpsStatus}
          </div>
        )}

        {!isOnline || !MAPS_API_KEY ? (
          <div className="h-[400px] lg:h-[520px] bg-slate-50 dark:bg-slate-950/60 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <WifiOff className="w-8 h-8 text-amber-600 dark:text-amber-400" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {!isOnline
                ? lang === 'my'
                  ? 'Offline ဖြစ်နေသောကြောင့် Map Tiles မပြနိုင်သေးပါ'
                  : 'Map tiles are unavailable while offline'
                : lang === 'my'
                ? 'Google Maps API Key မတွေ့ရှိသေးပါ'
                : 'Google Maps API key not configured'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              {lang === 'my'
                ? 'Offline ဖြစ်နေချိန်တွင်ပင် ညာဘက်စာရင်းမှ "GPS ယူရန်" ခလုတ်ဖြင့် အိမ်တည်နေရာ Latitude/Longitude ကို ကြိုတင်သိမ်းဆည်းထားနိုင်ပြီး အွန်လိုင်းပြန်ရသည်နှင့် Map ပေါ်တွင် အလိုအလျောက် ပြသပေးပါမည်။'
                : 'You can still capture and save live GPS coordinates offline from the property list — pins will appear automatically on Google Maps once back online.'}
            </p>
          </div>
        ) : (
          <div className="w-full h-[420px] lg:h-[540px]">
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['marker']}
              language={lang === 'my' ? 'my' : 'en'}
              region="MM"
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={mapCenter}
                defaultZoom={12}
                gestureHandling="greedy"
                onClick={(ev) => void handleMapClick(ev)}
                internalUsageAttributionIds={ATTRIBUTION_IDS}
                style={{ width: '100%', height: '100%' }}
              >
                {pinnedProperties.map((prop) => (
                  <PropertyMarkerItem
                    key={prop.id}
                    property={prop}
                    lang={lang}
                    coverUrl={propertyPhotosMap[prop.id]?.[0]?.dataUrl}
                    isSelected={selectedPropertyId === prop.id}
                    onSelect={() => setSelectedPropertyId(prop.id)}
                    onClose={() => setSelectedPropertyId(null)}
                    onEdit={() => onEditProperty(prop)}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          </div>
        )}
      </div>

      {/* Right 4 cols: Property Location & Quick Pin List */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'my' ? 'အိမ်ခြံမြေ တည်နေရာစာရင်း' : 'Property Locations'}
          </h3>
        </div>

        {properties.length === 0 ? (
          <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
            {COPY[lang].noPropertiesTitle}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
            {properties.map((prop) => {
              const pinned = hasCoordinates(prop);
              const photos = propertyPhotosMap[prop.id] ?? [];
              const isPinTarget = pinningPropertyId === prop.id;

              return (
                <li
                  key={prop.id}
                  className={`p-4 space-y-2.5 transition-colors ${
                    isPinTarget ? 'bg-emerald-50/70 dark:bg-emerald-950/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {prop.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {prop.township} · {formatLakhs(prop.priceLakhs, lang)} ·{' '}
                        {PROPERTY_STATUS_LABELS[prop.status][lang]}
                      </p>
                    </div>
                    {photos.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 shrink-0">
                        <Camera className="w-3 h-3" />
                        {photos.length}
                      </span>
                    )}
                  </div>

                  {pinned ? (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      <span className="truncate">
                        {prop.latitude.toFixed(5)}, {prop.longitude.toFixed(5)}
                      </span>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${prop.latitude},${prop.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 shrink-0"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Maps</span>
                      </a>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {lang === 'my' ? 'တည်နေရာ Pin မချရသေးပါ' : 'No map pin set yet'}
                    </p>
                  )}

                  {prop.status !== 'sold' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isOnline && MAPS_API_KEY && (
                        <button
                          type="button"
                          onClick={() => setPinningPropertyId(isPinTarget ? null : prop.id)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isPinTarget
                              ? 'bg-emerald-700 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          <span>
                            {isPinTarget
                              ? lang === 'my'
                                ? 'Map ကိုနှိပ်ပါ...'
                                : 'Tap Map...'
                              : lang === 'my'
                              ? 'Map တွင် Pin ချ'
                              : 'Pin on Map'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => captureGpsForProperty(prop)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>{lang === 'my' ? 'GPS ယူရန်' : 'Use GPS'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProperty(prop)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3 h-3" />
                        <span>{lang === 'my' ? 'ပုံ/ပြင်' : 'Photos/Edit'}</span>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

interface PropertyLocationPickerProps {
  lang: Language;
  latitude: number;
  longitude: number;
  isOnline: boolean;
  onChange: (lat: number, lng: number) => void;
}

export const PropertyLocationPicker: React.FC<PropertyLocationPickerProps> = ({
  lang,
  latitude,
  longitude,
  isOnline,
  onChange,
}) => {
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const pinned = hasCoordinates({ latitude, longitude });

  const handleCaptureGps = () => {
    setGpsMsg(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsMsg(lang === 'my' ? 'GPS မရရှိနိုင်ပါ။' : 'GPS unavailable.');
      return;
    }
    setGpsMsg(lang === 'my' ? 'GPS တည်နေရာ ရှာနေသည်...' : 'Getting GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lng);
        setGpsMsg(null);
      },
      () => {
        setGpsMsg(
          lang === 'my'
            ? 'GPS ခွင့်ပြုချက် မရရှိပါ။ Map ပေါ်တွင် နှိပ်ပြီး ရွေးချယ်ပါ။'
            : 'GPS denied. Tap directly on the map.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {lang === 'my' ? 'Map တည်နေရာ Pin (နှိပ်ပြီးရွေးနိုင်)' : 'Map Location Pin (Tap to set)'}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCaptureGps}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{lang === 'my' ? 'လက်ရှိ GPS ယူရန်' : 'Use Current GPS'}</span>
          </button>
          {pinned && (
            <button
              type="button"
              onClick={() => onChange(0, 0)}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 underline cursor-pointer"
            >
              {lang === 'my' ? 'ဖယ်ရှား' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      {gpsMsg && <p className="text-xs text-slate-600 dark:text-slate-300">{gpsMsg}</p>}

      {pinned && (
        <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
          GPS: {latitude.toFixed(6)}, {longitude.toFixed(6)}
        </p>
      )}

      {isOnline && MAPS_API_KEY ? (
        <div className="w-full h-[210px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language={lang === 'my' ? 'my' : 'en'}
            region="MM"
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={pinned ? { lat: latitude, lng: longitude } : DEFAULT_YANGON_CENTER}
              defaultZoom={pinned ? 15 : 12}
              gestureHandling="greedy"
              onClick={(ev) => {
                if (!ev.detail.latLng) return;
                onChange(
                  Number(ev.detail.latLng.lat.toFixed(6)),
                  Number(ev.detail.latLng.lng.toFixed(6))
                );
              }}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              {pinned && (
                <AdvancedMarker position={{ lat: latitude, lng: longitude }}>
                  <Pin background="#047857" borderColor="#064e3b" glyphColor="#ffffff" />
                </AdvancedMarker>
              )}
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div className="px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
          {lang === 'my'
            ? 'Offline ဖြစ်နေသော်လည်း "လက်ရှိ GPS ယူရန်" ဖြင့် တည်နေရာကို သိမ်းဆည်းထားနိုင်ပါသည်။'
            : 'Offline — you can still save coordinates using "Use Current GPS".'}
        </div>
      )}
    </div>
  );
};
