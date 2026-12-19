import React, { useEffect, useState } from 'react';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';

type Post = { id: string; imageUrl: string; permalink: string; caption: string; isVideo: boolean };

/**
 * Latest Instagram posts. Renders nothing until the studio connects
 * Instagram (INSTAGRAM_ACCESS_TOKEN on the server) and posts load.
 */
export const InstagramStrip: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    let alive = true;
    fetch('/api/public/instagram-feed')
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((d) => {
        if (alive && Array.isArray(d?.posts)) setPosts(d.posts.slice(0, 6));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (posts.length < 3) return null;

  return (
    <section aria-label="Instagram" data-testid="instagram-strip" className="max-w-[1440px] mx-auto px-6 sm:px-10 pb-28 sm:pb-36">
      <div className="mb-10 flex items-end justify-between gap-6">
        <h2 className="mx-display text-[36px] sm:text-[48px]">On the hook this week</h2>
        <a
          href={STUDIO_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-label mx-link min-h-[44px] inline-flex items-center shrink-0"
        >
          Follow {STUDIO_INSTAGRAM_HANDLE}
        </a>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {posts.map((p) => (
          <li key={p.id}>
            <a
              href={p.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="block aspect-square overflow-hidden bg-[#EAE3D6] group focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7A5D33]"
              aria-label={p.caption ? `Instagram post: ${p.caption}` : 'Instagram post'}
            >
              <img
                src={p.imageUrl}
                alt={p.caption || 'Hook & Chain on Instagram'}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]"
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default InstagramStrip;
