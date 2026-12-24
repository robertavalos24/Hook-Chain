import { useEffect, useState } from 'react';
import { shrinkPhoto } from './shrinkPhoto';
import { readReply, whyNotSaved } from './studioSave';

export interface PhotoUpload {
  /** Whether the studio's photo storage takes photos. Null until it has said so. */
  isOn: boolean | null;
  /** While a photo is on its way. */
  isBusy: boolean;
  /**
   * Puts a photo from this device into the storage. Answers its link, or in `problem` why that didn't work.
   * `onReady` gets the photo itself as soon as it can be shown.
   */
  send: (file: File, onReady?: (photo: string) => void) => Promise<{ url: string; problem: string }>;
}

/** Photos taken or chosen on this device. Without the storage, a photo is added by its link. */
export function usePhotoUpload(): PhotoUpload {
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [underWay, setUnderWay] = useState(0);

  useEffect(() => {
    void readReply(fetch('/api/admin/upload-photo/status')).then(({ ok, body }) => setIsOn(ok && body.enabled === true));
  }, []);

  const send: PhotoUpload['send'] = async (file, onReady) => {
    setUnderWay((now) => now + 1);
    try {
      const dataUrl = await shrinkPhoto(file);
      onReady?.(dataUrl);
      const reply = await readReply(
        fetch('/api/admin/upload-photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }) })
      );
      if (reply.ok && reply.body.url) return { url: String(reply.body.url), problem: '' };
      return { url: '', problem: whyNotSaved(reply, 'The photo didn’t upload. Check your connection and try again.') };
    } catch (error: any) {
      return { url: '', problem: error.message }; // this device can't read the file
    } finally {
      setUnderWay((now) => now - 1);
    }
  };

  return { isOn, isBusy: underWay > 0, send };
}
