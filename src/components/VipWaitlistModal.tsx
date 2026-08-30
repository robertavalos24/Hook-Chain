import React, { useState } from 'react';
import { useAppContext } from '../store';
import { Sparkles, Bell, X, Check, Heart, Mail, Phone, Instagram, ShieldCheck, ArrowRight, Star } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface VipWaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VipWaitlistModal({ isOpen, onClose }: VipWaitlistModalProps) {
  const { addVipSubscriber } = useAppContext();
  const { mode } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      const result = addVipSubscriber({
        name: name.trim() || 'Valued Patron',
        email: email.trim(),
        interests: ['ready_made_drops']
      });

      setSuccessMessage(result.message);
      setIsSubmitting(false);
      setIsSuccess(true);
    }, 400);
  };

  const handleResetAndClose = () => {
    setIsSuccess(false);
    setName('');
    setEmail('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div 
        className={`relative w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border transition-all duration-300 ${
          mode === 'dark' 
            ? 'bg-stone-900 border-stone-800 text-stone-100' 
            : 'bg-white border-stone-200/90 text-stone-900'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Decorative Top Accent Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-stone-900 px-6 py-6 text-white relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-amber-500/20 blur-xl pointer-events-none" />
          
          <button
            type="button"
            onClick={handleResetAndClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full p-2 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold uppercase tracking-wider backdrop-blur-xs">
              <Sparkles size={13} className="text-amber-300" />
              Mailing List Club
            </span>
            <span className="text-xs text-amber-200/90 font-medium">· Limited Spots</span>
          </div>

          <h3 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-white leading-tight">
            Early Drop & Restock Alerts
          </h3>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-1 max-w-md leading-relaxed">
            Get 15-minute priority access before one-of-a-kind bag drops, rare yarn releases, and new custom commission openings.
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7 space-y-6">
          {isSuccess ? (
            <div className="text-center py-6 space-y-5">
              <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner ring-8 ring-emerald-500/10">
                <Check size={32} className="stroke-[3]" />
              </div>

              <div>
                <h4 className="text-xl font-serif font-bold tracking-tight">You're on the Mailing List!</h4>
                <p className="text-xs text-stone-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                  {successMessage || "We've registered your notification preferences. You'll receive early access links whenever our next bespoke batch drops."}
                </p>
              </div>

              {/* Digital Subscriber Card */}
              <div className={`p-4 rounded-2xl border text-left flex items-center justify-between ${
                mode === 'dark' ? 'bg-stone-800/80 border-stone-700' : 'bg-stone-50 border-stone-200'
              }`}>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600">
                    <Star size={13} fill="currentColor" /> Mailing List Subscriber Access Pass
                  </div>
                  <div className="font-serif font-bold text-base">{name || 'Subscriber'}</div>
                  <div className="text-[11px] text-stone-400 font-mono">{email}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded bg-amber-500/10 text-amber-700 border border-amber-500/20">
                    Active Subscriber
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full py-3.5 px-4 rounded-xl bg-stone-900 text-white font-bold text-sm hover:bg-stone-800 transition-all cursor-pointer shadow-md"
              >
                Back to Shop
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Contact Inputs */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Mia Jenkins"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                    Email Address <span className="text-amber-600">*</span>
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-3 text-stone-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="e.g. mia@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Privacy / Perks note */}
              <div className="flex items-start gap-2 pt-2 text-[11px] text-stone-400">
                <ShieldCheck size={14} className="text-stone-400 shrink-0 mt-0.5" />
                <span>No spam ever. You can opt out anytime with one click. We only message when genuine drops go live.</span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || !email.trim()}
                className="w-full py-3.5 px-5 rounded-xl bg-stone-900 text-white font-bold text-sm hover:bg-stone-800 transition-all active:scale-[0.98] cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Securing your spot...</span>
                ) : (
                  <>
                    <Bell size={16} />
                    <span>Join Mailing List Club · Free</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
