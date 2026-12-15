/**
 * Offline-First IndexedDB Property Photo Store
 * Keeps compressed house/property photos on-device so agents can snap & view
 * multiple high-resolution photos offline without bloating Firestore documents.
 */

export interface StoredPropertyPhoto {
  id: string;
  dataUrl: string;
  capturedAtMs: number;
  caption?: string;
}

const DB_NAME = 'santhitmyay_property_photos_db';
const DB_VERSION = 1;
const STORE_NAME = 'property_photos';

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'propertyId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getPropertyPhotos(propertyId: string): Promise<StoredPropertyPhoto[]> {
  try {
    const db = await openPhotoDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(propertyId);
      req.onsuccess = () => {
        const record = req.result as { propertyId: string; photos: StoredPropertyPhoto[] } | undefined;
        resolve(Array.isArray(record?.photos) ? record.photos : []);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePropertyPhotos(
  propertyId: string,
  photos: StoredPropertyPhoto[]
): Promise<void> {
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (photos.length === 0) {
        store.delete(propertyId);
      } else {
        store.put({ propertyId, photos });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage failures gracefully
  }
}

export async function deletePropertyPhotos(propertyId: string): Promise<void> {
  await savePropertyPhotos(propertyId, []);
}

export async function getAllPropertyPhotoMap(): Promise<Record<string, StoredPropertyPhoto[]>> {
  try {
    const db = await openPhotoDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const result: Record<string, StoredPropertyPhoto[]> = {};
        const rows = req.result as Array<{ propertyId: string; photos: StoredPropertyPhoto[] }>;
        for (const row of rows) {
          if (row?.propertyId && Array.isArray(row.photos)) {
            result[row.propertyId] = row.photos;
          }
        }
        resolve(result);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export function compressImageFile(file: File, maxDimension = 1280, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export function captureVideoFrame(video: HTMLVideoElement, maxDimension = 1280, quality = 0.84): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  let width = video.videoWidth;
  let height = video.videoHeight;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}
