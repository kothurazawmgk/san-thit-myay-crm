import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Star, Trash2, Video, X } from 'lucide-react';
import {
  captureVideoFrame,
  compressImageFile,
  type StoredPropertyPhoto,
} from '../lib/photoStore';
import { FIELD_LIMITS } from '../lib/validation';
import type { Language } from '../types/crm';

interface CameraCapturePanelProps {
  lang: Language;
  photos: StoredPropertyPhoto[];
  onChange: (next: StoredPropertyPhoto[]) => void;
}

export const CameraCapturePanel: React.FC<CameraCapturePanelProps> = ({
  lang,
  photos,
  onChange,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const maxPhotos = FIELD_LIMITS.MAX_PHOTOS_PER_PROPERTY;
  const remaining = Math.max(0, maxPhotos - photos.length);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLiveCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const openLiveCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setLiveCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError(
        lang === 'my'
          ? 'Live ကင်မရာ ဖွင့်မရပါ — ဖုန်းကင်မရာ သို့မဟုတ် ပုံရွေးထည့်ရန် ခလုတ်ကို အသုံးပြုပါ။'
          : 'Live camera unavailable — use Device Camera or Upload Photos instead.'
      );
    }
  };

  const snapLivePhoto = () => {
    if (!videoRef.current || remaining <= 0) return;
    const dataUrl = captureVideoFrame(videoRef.current);
    if (!dataUrl) return;
    const nextPhoto: StoredPropertyPhoto = {
      id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      dataUrl,
      capturedAtMs: Date.now(),
    };
    onChange([...photos, nextPhoto]);
    if (photos.length + 1 >= maxPhotos) {
      stopCameraStream();
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || remaining <= 0) return;
    setProcessing(true);
    setCameraError(null);
    try {
      const files = Array.from(fileList).slice(0, remaining);
      const added: StoredPropertyPhoto[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFile(file);
        added.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          capturedAtMs: Date.now(),
        });
      }
      if (added.length > 0) {
        onChange([...photos, ...added]);
      }
    } catch {
      setCameraError(
        lang === 'my' ? 'ဓာတ်ပုံ ဖတ်မရပါ။ ထပ်မံကြိုးစားပါ။' : 'Could not process image file.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const makeCoverPhoto = (index: number) => {
    if (index <= 0 || index >= photos.length) return;
    const copy = [...photos];
    const [chosen] = copy.splice(index, 1);
    onChange([chosen, ...copy]);
  };

  const removePhoto = (id: string) => {
    onChange(photos.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {lang === 'my' ? 'အိမ်/မြေ ဓာတ်ပုံများ (Offline သိမ်းဆည်းမည်)' : 'Property Photos (Saved Offline)'}
        </label>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {photos.length}/{maxPhotos}
        </span>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          disabled={remaining <= 0 || processing}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer disabled:opacity-40"
        >
          <Camera className="w-4 h-4" />
          <span>{lang === 'my' ? 'ကင်မရာဖြင့် ရိုက်ရန်' : 'Take Photo'}</span>
        </button>

        <button
          type="button"
          disabled={remaining <= 0 || processing}
          onClick={() => void openLiveCamera()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
        >
          <Video className="w-4 h-4" />
          <span>{lang === 'my' ? 'Live ကင်မရာ' : 'Live Camera'}</span>
        </button>

        <button
          type="button"
          disabled={remaining <= 0 || processing}
          onClick={() => galleryInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
        >
          <ImagePlus className="w-4 h-4" />
          <span>{lang === 'my' ? 'ပုံရွေးထည့်ရန်' : 'Upload Photos'}</span>
        </button>
      </div>

      {cameraError && (
        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-xl px-3 py-2">
          {cameraError}
        </p>
      )}

      {/* Live Viewfinder */}
      {liveCameraOpen && (
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-700">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full aspect-[4/3] object-cover bg-slate-950"
          />
          <div className="p-3 bg-slate-900 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={stopCameraStream}
              className="min-h-[40px] px-3 rounded-xl bg-slate-800 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{lang === 'my' ? 'ပိတ်ရန်' : 'Close'}</span>
            </button>
            <button
              type="button"
              onClick={snapLivePhoto}
              disabled={remaining <= 0}
              className="min-h-[42px] px-5 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-500 cursor-pointer disabled:opacity-40"
            >
              <Camera className="w-4 h-4" />
              <span>{lang === 'my' ? 'ဓာတ်ပုံရိုက်မည်' : 'Capture Shot'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Thumbnail Grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
            >
              <img
                src={photo.dataUrl}
                alt={`Property photo ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {idx === 0 ? (
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-[10px] font-medium text-white">
                  {lang === 'my' ? 'ပင်မပုံ' : 'Cover'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => makeCoverPhoto(idx)}
                  className="absolute bottom-1 left-1 p-1 rounded bg-slate-900/75 text-white hover:bg-emerald-700 cursor-pointer"
                  title={lang === 'my' ? 'ပင်မပုံအဖြစ်ထားရန်' : 'Set as cover'}
                >
                  <Star className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => removePhoto(photo.id)}
                className="absolute top-1 right-1 p-1 rounded bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                aria-label="Remove photo"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
