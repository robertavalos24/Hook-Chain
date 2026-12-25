import React, { useEffect, useMemo, useState } from 'react';
import CloseButton from './CloseButton';
import CloseOnEscape from './CloseOnEscape';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import type { OrderWidgetSummary, WidgetOrderCard } from '../lib/orderWidgetSummary';
import { emptyOrderWidgetSummary } from '../lib/orderWidgetSummary';

interface WidgetFeedReply {
  token?: string;
  summary?: OrderWidgetSummary;
  scriptableCode?: string;
  studioUrl?: string;
  updatedAt?: string;
  error?: string;
}

interface IosWidgetSetupModalProps {
  open: boolean;
  liveSummary: OrderWidgetSummary;
  onClose: () => void;
  showToast: (msg: string, tone?: 'success' | 'error') => void;
}

const cream = '#F5F0E8';
const ink = '#1C1814';
const gold = '#7A5D33';
const muted = '#6B5D4F';
const hold = '#92400E';

function previewLine(card: WidgetOrderCard, onHold: boolean) {
  const who = card.customerFirstName ? `, ${card.customerFirstName}` : '';
  const detail = onHold
    ? (card.holdNote || card.statusLabel)
    : [card.statusLabel, card.dueLabel ? `Due ${card.dueLabel}` : ''].filter(Boolean).join(', ');
  return { title: `${card.bagName}${who}`, detail };
}

function SmallPreview({ summary }: { summary: OrderWidgetSummary }) {
  const making = summary.inProgress.slice(0, 2);
  const held = summary.onHold.slice(0, Math.max(0, 2 - making.length));
  const rows = [
    ...making.map((card) => ({ card, onHold: false })),
    ...held.map((card) => ({ card, onHold: true }))
  ].slice(0, 2);
  return (
    <div
      data-testid="widget-preview-small"
      className="w-[158px] h-[158px] rounded-[22px] px-3 py-2.5 flex flex-col overflow-hidden shadow-sm border border-[#DDD3C4]"
      style={{ background: cream, color: ink }}
    >
      <p className="text-[9px] font-semibold tracking-[0.16em]" style={{ color: gold }}>HOOK & CHAIN</p>
      <div className="mt-1.5 flex items-baseline justify-between">
        <span className="text-[11px]" style={{ color: muted }}>Being Made</span>
        <span className="text-[20px] font-semibold leading-none">{summary.inProgressCount}</span>
      </div>
      <div className="mt-0.5 flex items-baseline justify-between">
        <span className="text-[11px]" style={{ color: muted }}>On Hold</span>
        <span className="text-[20px] font-semibold leading-none" style={{ color: hold }}>{summary.onHoldCount}</span>
      </div>
      <div className="mt-1.5 min-h-0 overflow-hidden">
        {rows.length === 0 ? (
          <p className="text-[11px]" style={{ color: muted }}>No open bag orders</p>
        ) : rows.slice(0, 2).map(({ card, onHold }) => {
          const line = previewLine(card, onHold);
          return (
            <p key={`${card.id}-${card.shortCode}`} className="text-[10px] font-medium truncate leading-tight">{line.title}</p>
          );
        })}
      </div>
    </div>
  );
}

function MediumPreview({ summary }: { summary: OrderWidgetSummary }) {
  const updated = summary.updatedAt
    ? `Updated ${new Date(summary.updatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
    : 'Updated';
  return (
    <div
      data-testid="widget-preview-medium"
      className="w-[338px] max-w-full h-[188px] rounded-[22px] px-3 py-2.5 flex flex-col overflow-hidden shadow-sm border border-[#DDD3C4]"
      style={{ background: cream, color: ink }}
    >
      <p className="text-[9px] font-semibold tracking-[0.16em]" style={{ color: gold }}>HOOK & CHAIN ORDERS</p>
      <div className="mt-1.5 grid grid-cols-2 gap-3 flex-1 min-h-0 overflow-hidden">
        <div className="min-w-0 overflow-hidden">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-semibold tracking-[0.12em]" style={{ color: gold }}>BEING MADE</span>
            <span className="text-[15px] font-semibold leading-none">{summary.inProgressCount}</span>
          </div>
          <div className="mt-1 space-y-0.5">
            {summary.inProgress.length === 0 ? (
              <p className="text-[11px]" style={{ color: muted }}>None being made</p>
            ) : summary.inProgress.slice(0, 3).map((card) => {
              const line = previewLine(card, false);
              return (
                <div key={card.id || card.shortCode}>
                  <p className="text-[10px] font-medium truncate leading-tight">{line.title}</p>
                  {line.detail ? <p className="text-[9px] truncate leading-tight" style={{ color: muted }}>{line.detail}</p> : null}
                </div>
              );
            })}
          </div>
        </div>
        <div className="min-w-0 overflow-hidden border-l border-[#DDD3C4] pl-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-semibold tracking-[0.12em]" style={{ color: gold }}>ON HOLD</span>
            <span className="text-[15px] font-semibold leading-none" style={{ color: hold }}>{summary.onHoldCount}</span>
          </div>
          <div className="mt-1 space-y-0.5">
            {summary.onHold.length === 0 ? (
              <p className="text-[11px]" style={{ color: muted }}>None on hold</p>
            ) : summary.onHold.slice(0, 2).map((card) => {
              const line = previewLine(card, true);
              return (
                <div key={card.id || card.shortCode}>
                  <p className="text-[10px] font-medium truncate leading-tight">{line.title}</p>
                  {line.detail ? <p className="text-[9px] truncate leading-tight" style={{ color: muted }}>{line.detail}</p> : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="text-[9px] mt-1 shrink-0" style={{ color: muted }}>{updated}</p>
    </div>
  );
}

async function readJson(res: Response): Promise<WidgetFeedReply> {
  return res.json().catch(() => ({}));
}

export default function IosWidgetSetupModal({ open, liveSummary, onClose, showToast }: IosWidgetSetupModalProps) {
  useBodyScrollLock(open);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState('');
  const [scriptableCode, setScriptableCode] = useState('');
  const [studioUrl, setStudioUrl] = useState('https://hookandchain.co/admin');
  const [feedSummary, setFeedSummary] = useState<OrderWidgetSummary>(emptyOrderWidgetSummary());
  const [problem, setProblem] = useState('');

  // The saved list also has the leather bags on hold; the studio's orders alone don't.
  const preview = token && feedSummary.updatedAt ? feedSummary : liveSummary;

  const applyReply = (data: WidgetFeedReply) => {
    if (data.token) setToken(data.token);
    if (data.scriptableCode) setScriptableCode(data.scriptableCode);
    if (data.studioUrl) setStudioUrl(data.studioUrl);
    if (data.summary) setFeedSummary(data.summary);
  };

  const loadFeed = async (createIfMissing: boolean) => {
    setBusy(true);
    setProblem('');
    try {
      const current = await fetch('/api/widget-feed');
      const existing = await readJson(current);
      if (current.ok && existing.token) {
        applyReply(existing);
        return;
      }
      if (!createIfMissing) {
        setToken('');
        setScriptableCode('');
        return;
      }
      const created = await fetch('/api/widget-feed', { method: 'POST' });
      const data = await readJson(created);
      if (!created.ok) throw new Error('The widget token could not be made.');
      applyReply(data);
    } catch (_) {
      setProblem('The widget setup could not be loaded.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadFeed(true);
  }, [open]);

  const copyText = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(done);
    } catch (_) {
      showToast('The copy did not go through. Select the text and copy it yourself.', 'error');
    }
  };

  const run = async (path: string, method: string, done: string) => {
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch(path, { method });
      const data = await readJson(res);
      if (!res.ok) throw new Error('That did not save.');
      if (method === 'DELETE') {
        setToken('');
        setScriptableCode('');
        setFeedSummary(emptyOrderWidgetSummary());
      } else {
        applyReply(data);
      }
      showToast(done);
    } catch (_) {
      setProblem('That did not save.');
      showToast('That did not save.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const downloadCode = () => {
    if (!scriptableCode) return;
    const blob = new Blob([scriptableCode], { type: 'text/javascript' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'HookAndChainOrdersWidget.js';
    link.click();
    URL.revokeObjectURL(href);
  };

  const steps = useMemo(() => [
    'Install Scriptable from the App Store on the iPhone.',
    'Open Scriptable, tap +, and paste the copied code. Name the script Hook and Chain Orders.',
    'On the Home Screen, add a Scriptable widget and choose that script. Pick Small or Medium.',
    `Edit the widget, set When Interacting to Open URL, and paste ${studioUrl}.`
  ], [studioUrl]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[99999] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <CloseOnEscape close={onClose} busy={busy} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ios-widget-setup-title"
        data-testid="ios-widget-setup-modal"
        className="bg-[#FAF8F5] border border-stone-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-full overflow-y-auto p-6 space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-200">
          <div>
            <h3 id="ios-widget-setup-title" className="font-serif font-bold text-lg text-stone-900">iPhone Home Screen widget</h3>
            <p className="text-xs text-stone-500 mt-1">Being Made and On Hold, without customer emails, phones, or addresses.</p>
          </div>
          <CloseButton onClick={onClose} testId="ios-widget-setup-close" />
        </div>

        {problem ? <p className="text-sm text-rose-700">{problem}</p> : null}

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-stone-800">Live preview</h4>
          <div className="flex flex-wrap gap-4 items-start">
            <div>
              <p className="text-[11px] text-stone-500 mb-2">Small</p>
              <SmallPreview summary={preview} />
            </div>
            <div>
              <p className="text-[11px] text-stone-500 mb-2">Medium</p>
              <MediumPreview summary={preview} />
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-stone-800">Private widget token</h4>
          <p className="text-xs text-stone-500">Anyone with this token can read the short order list. Rotate it if it is shared by mistake.</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              readOnly
              value={token || (busy ? 'Making a token…' : 'No token yet')}
              aria-label="Private widget token"
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-stone-200 bg-white text-xs font-mono text-stone-800"
            />
            <button
              type="button"
              disabled={!token || busy}
              onClick={() => copyText(token, 'Widget token copied.')}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Copy token
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {!token ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run('/api/widget-feed', 'POST', 'Widget token ready.')}
                className="min-h-[44px] px-4 rounded-xl bg-[#1C1917] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Make a token
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy || !token}
              onClick={() => run('/api/widget-feed/rotate', 'POST', 'A new widget token is ready. Update the Scriptable script.')}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Rotate token
            </button>
            <button
              type="button"
              disabled={busy || !token}
              onClick={() => run('/api/widget-feed', 'DELETE', 'The widget token was revoked.')}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 text-sm font-medium text-rose-800 cursor-pointer disabled:opacity-50"
            >
              Revoke token
            </button>
            <button
              type="button"
              disabled={busy || !token}
              data-testid="widget-refresh-now"
              onClick={() => run('/api/widget-feed/refresh', 'POST', 'The Home Screen list was updated.')}
              className="min-h-[44px] px-4 rounded-xl bg-[#7A5D33] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Update now
            </button>
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-stone-800">Scriptable</h4>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!scriptableCode || busy}
              data-testid="copy-scriptable-code"
              onClick={() => copyText(scriptableCode, 'Scriptable code copied.')}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1917] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Copy Scriptable Code
            </button>
            <button
              type="button"
              disabled={!scriptableCode || busy}
              onClick={downloadCode}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Download script
            </button>
          </div>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-stone-700">
            {steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>
      </div>
    </div>
  );
}
