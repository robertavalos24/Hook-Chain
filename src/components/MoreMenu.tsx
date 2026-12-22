import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface MoreMenuItem {
  label: string;
  icon?: React.ReactNode;
  /** What the entry does. Leave it out for a link (see href). */
  onSelect?: () => void;
  /** Makes the entry a link, such as a text message to the customer. */
  href?: string;
  danger?: boolean;
  testId?: string;
  /** Entries of one group sit together, and a line is drawn where the group changes. */
  group?: string;
}

interface Props {
  items: MoreMenuItem[];
  /** What the menu is for, read out by screen readers ("More for Ella B"). */
  label: string;
  testId?: string;
  align?: 'left' | 'right';
  /** The side the menu opens on when there is room: upwards (default, for buttons at the bottom of a card) or downwards. */
  direction?: 'up' | 'down';
  className?: string;
}

/** Space between the button and its menu, and the strip kept clear at the edge of the screen. */
const GAP = 6;
const EDGE = 8;

interface Place {
  left: number;
  top: number;
  maxHeight?: number;
}

/**
 * A small "…" button that keeps rarely used or risky actions (donate, delete)
 * out of the way. The actions themselves still open their own confirm step.
 *
 * The open menu floats over the page, so a table or card that hides its overflow cannot cut it
 * off, and it opens on whichever side of the button has room.
 */
export default function MoreMenu({ items, label, testId, align = 'right', direction = 'up', className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // A menu opened from the keyboard starts on its first entry.
  const openedByKeyboard = useRef(false);
  // Where the button was when the menu was put beside it.
  const anchor = useRef<{ left: number; top: number } | null>(null);

  const close = (returnFocus = false) => {
    setOpen(false);
    setPlace(null);
    if (returnFocus) buttonRef.current?.focus({ preventScroll: true });
  };

  // Work out where the menu goes. The layer covers the screen, so its box gives the screen's edges
  // in the same units as the button's box, whatever scale the page is drawn at on a big screen.
  useLayoutEffect(() => {
    if (!open) return;
    const layer = layerRef.current;
    const menu = menuRef.current;
    const button = buttonRef.current;
    if (!layer || !menu || !button) return;
    const screen = layer.getBoundingClientRect();
    const scale = layer.offsetWidth > 0 && screen.width > 0 ? screen.width / layer.offsetWidth : 1;
    const b = button.getBoundingClientRect();
    const m = menu.getBoundingClientRect();
    anchor.current = { left: b.left, top: b.top };
    const roomBelow = screen.bottom - EDGE - (b.bottom + GAP);
    const roomAbove = b.top - GAP - (screen.top + EDGE);
    const fitsAbove = m.height <= roomAbove;
    const fitsBelow = m.height <= roomBelow;
    const up = direction === 'up' ? fitsAbove || (!fitsBelow && roomAbove >= roomBelow) : !fitsBelow && (fitsAbove || roomAbove > roomBelow);
    const height = Math.max(Math.min(m.height, up ? roomAbove : roomBelow), 0);
    const y = up ? b.top - GAP - height : b.bottom + GAP;
    const wanted = align === 'right' ? b.right - m.width : b.left;
    const x = Math.max(screen.left + EDGE, Math.min(wanted, screen.right - EDGE - m.width));
    setPlace({
      left: (x - screen.left) / scale,
      top: (y - screen.top) / scale,
      maxHeight: height < m.height - 0.5 ? height / scale : undefined
    });
  }, [open, items.length, align, direction]);

  // Once the menu is in place, hand it the keyboard.
  const placed = open && place !== null;
  useEffect(() => {
    if (!placed) return;
    const menu = menuRef.current;
    if (!menu) return;
    const first = openedByKeyboard.current ? menu.querySelector<HTMLElement>('[role="menuitem"]') : null;
    (first || menu).focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    if (!open) return;
    const onPress = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(true);
    };
    // The menu does not follow the page, so it closes once the button has moved away from it. (A
    // scroll that was already under way when the button was pressed can still report in afterwards;
    // the button has not moved since, so the menu stays.)
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      const at = buttonRef.current?.getBoundingClientRect();
      const was = anchor.current;
      if (at && was && Math.abs(at.top - was.top) < 2 && Math.abs(at.left - was.left) < 2) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('mousedown', onPress);
    document.addEventListener('touchstart', onPress);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', onPress);
      document.removeEventListener('touchstart', onPress);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const entries = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    if (entries.length === 0) return;
    const at = entries.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % entries.length;
    else if (e.key === 'ArrowUp') next = at < 0 ? entries.length - 1 : (at - 1 + entries.length) % entries.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = entries.length - 1;
    if (next < 0) return;
    e.preventDefault();
    entries[next].focus();
  };

  // Tabbing on past the menu puts it away. (A press on an entry can move focus to nothing at all
  // in some browsers; that must not close the menu before the press lands.)
  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const to = e.relatedTarget as Node | null;
    if (open && to && ref.current && !ref.current.contains(to)) close();
  };

  const entryClass = (item: MoreMenuItem) =>
    `w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 cursor-pointer no-underline ${
      item.danger ? 'text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50' : 'text-stone-800 hover:bg-stone-50 focus-visible:bg-stone-50'
    }`;

  return (
    <div ref={ref} className={`relative inline-flex ${className}`} onClick={(e) => e.stopPropagation()} onBlur={onBlur}>
      <button
        ref={buttonRef}
        type="button"
        data-testid={testId}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          openedByKeyboard.current = e.detail === 0;
          if (open) close();
          else setOpen(true);
        }}
        className="w-10 h-10 rounded-xl border border-stone-200 bg-white text-stone-600 hover:text-stone-900 hover:border-stone-400 flex items-center justify-center cursor-pointer"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div ref={layerRef} style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 60, pointerEvents: 'none' }}>
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            tabIndex={-1}
            onKeyDown={onMenuKeyDown}
            style={{
              position: 'absolute',
              left: place ? place.left : 0,
              top: place ? place.top : 0,
              maxHeight: place?.maxHeight,
              visibility: place ? 'visible' : 'hidden',
              pointerEvents: 'auto',
              overscrollBehavior: 'contain'
            }}
            className="min-w-[180px] max-w-[calc(100vw-1rem)] overflow-y-auto py-1.5 rounded-xl border border-stone-200 bg-white shadow-lg text-[13px] outline-none"
          >
            {items.map((item, i) => {
              const before = items[i - 1];
              const grouped = item.group !== undefined || (before && before.group !== undefined);
              const line = i > 0 && (grouped ? item.group !== before.group : Boolean(item.danger));
              return (
                <React.Fragment key={item.label}>
                  {line && <div role="separator" className="my-1 border-t border-stone-100" />}
                  {item.href ? (
                    <a
                      role="menuitem"
                      href={item.href}
                      data-testid={item.testId}
                      onClick={() => {
                        // The link is followed first; then the menu is put away.
                        window.setTimeout(() => close(), 0);
                        item.onSelect?.();
                      }}
                      className={entryClass(item)}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={item.testId}
                      onClick={() => {
                        // The button gets the keyboard back first, so a pop-up the entry opens can then take it.
                        close(true);
                        item.onSelect?.();
                      }}
                      className={entryClass(item)}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
