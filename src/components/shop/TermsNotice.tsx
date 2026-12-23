import React from 'react';
import { Link } from 'react-router-dom';

/** The line at each checkout. The terms open in a new tab so a half-filled order isn't lost. */
export default function TermsNotice({ className = '' }: { className?: string }) {
  return (
    <p className={`text-[12px] leading-relaxed font-normal text-[#6B5D4F] ${className}`} data-testid="terms-notice">
      By ordering, you agree to our{' '}
      <Link to="/terms" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[#7A5D33]">
        terms of service
      </Link>
      .
    </p>
  );
}
