import React from 'react';
import { X } from 'lucide-react';

interface CloseButtonProps {
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
}

/** The X of a studio window: big enough for a finger, however long the title next to it is. */
const CloseButton: React.FC<CloseButtonProps> = ({ onClick, disabled, testId }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title="Close"
    aria-label="Close"
    data-testid={testId}
    className="min-w-[44px] min-h-[44px] -my-1.5 -mr-3 flex items-center justify-center rounded-full text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer disabled:opacity-40"
  >
    <X size={20} aria-hidden="true" />
  </button>
);

export default CloseButton;
