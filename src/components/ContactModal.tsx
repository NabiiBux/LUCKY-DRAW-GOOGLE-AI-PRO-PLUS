import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { GNB_MENTOR_LINKS } from '../types/luckyDraw';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
}

export const ContactModal: React.FC<ContactModalProps> = ({ open, onClose }) => {
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);

  if (!open) return null;

  const copyValue = async (text: string, field: 'phone' | 'email') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 id="contact-modal-title" className="text-lg font-bold text-slate-900">
              Contact GNB Mentor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Need help? Reach out on WhatsApp, Phone, or Email.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close contact popup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* WhatsApp / Phone */}
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-emerald-800">WhatsApp &amp; Phone</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {GNB_MENTOR_LINKS.phoneDisplay}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => copyValue(GNB_MENTOR_LINKS.phoneDisplay, 'phone')}
                className="p-2 rounded-lg bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                aria-label="Copy phone number"
              >
                {copiedField === 'phone' ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <a
                href={GNB_MENTOR_LINKS.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                WhatsApp
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Direct Phone Call */}
          <a
            href="tel:+923023167793"
            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-slate-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Call Phone Number</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                  {GNB_MENTOR_LINKS.phoneDisplay}
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-slate-600">Call Now</span>
          </a>

          {/* Business Email */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Mail className="w-4 h-4 text-slate-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Business Email</p>
                <a
                  href={`mailto:${GNB_MENTOR_LINKS.email}`}
                  className="text-sm font-semibold text-slate-900 hover:underline truncate block"
                >
                  {GNB_MENTOR_LINKS.email}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyValue(GNB_MENTOR_LINKS.email, 'email')}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              {copiedField === 'email' ? 'Copied' : 'Copy'}
            </button>
          </div>

          {/* Official Website */}
          <a
            href={GNB_MENTOR_LINKS.website}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Globe className="w-4 h-4 text-slate-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Official Website</p>
                <p className="text-sm font-semibold text-slate-900">gnbmentor.com</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-500" />
          </a>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
