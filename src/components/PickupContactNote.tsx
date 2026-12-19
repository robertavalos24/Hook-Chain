import React from 'react';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';

export const STUDIO_EMAIL = 'hookanchain@gmail.com';

/**
 * Pickup is arranged by the customer: the studio keeps irregular hours,
 * so there are no booking slots. This line tells buyers how to reach us.
 */
export const PickupContactNote: React.FC<{ className?: string; lead?: string }> = ({
  className = '',
  lead = 'To choose a pickup time, message us',
}) => (
  <p className={className} data-testid="pickup-contact-note">
    {lead} on Instagram at{' '}
    <a
      href={STUDIO_INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2 hover:text-[#7A5D33]"
    >
      {STUDIO_INSTAGRAM_HANDLE}
    </a>{' '}
    or email{' '}
    <a href={`mailto:${STUDIO_EMAIL}`} className="underline underline-offset-2 hover:text-[#7A5D33]">
      {STUDIO_EMAIL}
    </a>
    . We usually reply within a day.
  </p>
);

export default PickupContactNote;
