import { useEffect, useState } from 'react';
import { normalizePublicImageUrl } from './publicMedia';
import type { ReadyMadeBag } from './firebase';

/**
 * A bag that has left the shop, for a page the catalog has no bag for (old links and Google
 * still lead there). `slug` is '' while the catalog is loading or when it has the bag.
 */
export function usePastBag(slug: string): { bag: ReadyMadeBag | null; looking: boolean } {
  const [found, setFound] = useState<{ slug: string; bag: ReadyMadeBag | null }>({ slug: '', bag: null });

  useEffect(() => {
    if (!slug) return;
    let current = true;
    fetch(`/api/public/past-bag/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch((err) => {
        console.warn('Past bag could not be loaded:', err);
        return null;
      })
      .then((reply) => {
        if (!current) return;
        const bag = reply?.data
          ? { ...reply.data, imageUrl: normalizePublicImageUrl(reply.data.imageUrl), photoUrl: normalizePublicImageUrl(reply.data.photoUrl) }
          : null;
        setFound({ slug, bag });
      });
    return () => {
      current = false;
    };
  }, [slug]);

  const answered = found.slug === slug;
  return { bag: slug && answered ? found.bag : null, looking: Boolean(slug) && !answered };
}
