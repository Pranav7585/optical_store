import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, MessageCircle, Instagram, Facebook, CheckCircle2 } from 'lucide-react';
import { buildWhatsappUrl } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function ContactPage() {
  const { settings } = useStore();
  const [params] = useSearchParams();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(params.get('topic') || 'general');
  const [message, setMessage] = useState('');
  const [promoOptIn, setPromoOptIn] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const whatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    `Hello ${settings.businessName}, I have a question.`,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await apiFetch('/api/store/enquiries', {
        method: 'POST',
        body: JSON.stringify({ name, phone, email, topic, message, promoOptIn }),
      });
      setSent(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setPromoOptIn(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send enquiry.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-navy-900">Contact {settings.businessName}</h1>
      <p className="mt-1 text-sm text-slate-600">
        Reach out for eyewear availability, frame sizing, or computerized eye-testing enquiries.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Address</div>
                <div className="mt-0.5 text-sm font-medium text-slate-900">{settings.location}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Phone</div>
                <div className="mt-0.5 text-sm text-slate-800">
                  {settings.phone ? (
                    <a href={`tel:${settings.phone}`} className="font-medium hover:underline">{settings.phone}</a>
                  ) : (
                    <span className="text-slate-500">Not yet published by the store owner.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Email</div>
                <div className="mt-0.5 text-sm text-slate-800">
                  {settings.email || <span className="text-slate-500">Not yet published by the store owner.</span>}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
              <div className="w-full">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Opening Hours</div>
                {settings.openingHoursConfirmed && settings.openingHours.length > 0 ? (
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
                    {settings.openingHours.map((h) => (
                      <li key={h.day} className="flex justify-between gap-4">
                        <span>{h.day}</span>
                        <span className="font-medium">{h.closed ? 'Closed' : h.hours}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-0.5 text-sm text-slate-500">
                    Opening hours have not been confirmed yet. Please confirm before travelling to the store.
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp Enquiry
                </a>
              ) : (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  WhatsApp click-to-chat button will appear here once the owner adds the business WhatsApp number in Admin Settings.
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {settings.instagramUrl && (
                  <a href={settings.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Instagram className="h-4 w-4" /> Instagram
                  </a>
                )}
                {settings.facebookUrl && (
                  <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Facebook className="h-4 w-4" /> Facebook
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-xl font-bold text-navy-900">Send an Enquiry</h2>
            {sent && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Thank you! Your enquiry has been saved for Khatter Optical staff.
              </div>
            )}
            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Name *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Phone / WhatsApp *</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Email (optional)</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Topic</label>
                  <select value={topic} onChange={(e) => setTopic(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="general">General Enquiry</option>
                    <option value="eye_testing">Computerized Eye Testing</option>
                    <option value="product">Product Availability</option>
                    <option value="order">Existing Order</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Message *</label>
                <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help? Please do not share medical/prescription records here." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={promoOptIn} onChange={(e) => setPromoOptIn(e.target.checked)} className="mt-0.5" />
                <span>Opt in to occasional promotional offers and new designs from Khatter Optical (optional).</span>
              </label>
              <button type="submit" disabled={sending} className="rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
                {sending ? 'Sending...' : 'Send Enquiry'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
