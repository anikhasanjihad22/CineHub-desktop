import {useEffect, useState} from 'react';

/** Profile photo stays ONLY on this computer (localStorage, resized to 256px). */
const k = (uid: string) => `avatar:${uid}`;
const EVT = 'cinehub-avatar';

export const getLocalAvatar = (uid?: string | null): string | null => {
  if (!uid) return null;
  try { return localStorage.getItem(k(uid)); } catch { return null; }
};

export const removeLocalAvatar = (uid: string) => {
  try { localStorage.removeItem(k(uid)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVT));
};

export const setLocalAvatarFromFile = (uid: string, file: File): Promise<void> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); return reject(new Error('Canvas unavailable')); }
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      try {
        localStorage.setItem(k(uid), c.toDataURL('image/jpeg', 0.88));
        window.dispatchEvent(new Event(EVT));
        resolve();
      } catch (e) { reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not an image')); };
    img.src = url;
  });

export const useLocalAvatar = (uid?: string | null) => {
  const [src, setSrc] = useState<string | null>(() => getLocalAvatar(uid));
  useEffect(() => {
    const sync = () => setSrc(getLocalAvatar(uid));
    sync();
    window.addEventListener(EVT, sync);
    return () => window.removeEventListener(EVT, sync);
  }, [uid]);
  return src;
};
