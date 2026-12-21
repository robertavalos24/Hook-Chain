import React from 'react';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';

// The studio's email address is not shown anywhere on the site, to keep it away from spam
// bots. Customers reach the studio through the contact form, which emails the studio.

/**
 * Pickup is arranged by the customer: the studio keeps irregular hours,
 * so there are no booking slots. This line tells buyers how to reach us.
 * The contact form opens in a new tab so a checkout in progress isn't lost.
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
    or through our{' '}
    <a href="/contact#message" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[#7A5D33]">
      contact form
    </a>
    . We usually reply within a day.
  </p>
);

export default PickupContactNote;
