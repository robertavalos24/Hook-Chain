import React from 'react';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';

// A one-pixel picture. Touch screens can't hover, so they get this and never download the photo.
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** A bag card's second photo, which fades in when the pointer is over the card. */
export default function HoverPhoto({ photo }: { photo: string }) {
  return (
    <picture>
      <source media="(hover: none)" srcSet={NOTHING} />
      <img
        src={optimizeCloudinaryUrl(photo, 'f_auto,q_auto,c_fill,w_800,h_1000')}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="mx-card__alt absolute inset-0 w-full h-full object-cover object-center"
      />
    </picture>
  );
}
