import { Link } from 'react-router-dom';
import { Eye, MapPin, Phone, Clock, MessageCircle } from 'lucide-react';
import { buildWhatsappUrl } from '../../shared/utils';
import { useStore } from '../context/StoreContext';

export function EyeTestingPage() {
  const { settings } = useStore();
  const whatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    `Hello ${settings.businessName}, I would like to enquire about computerized eye testing timings.`,
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-3xl bg-gradient-to-br from-navy-950 to-navy-800 p-8 text-white sm:p-10">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-400/20 text-sky-300">
          <Eye className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Computerized Eye Testing</h1>
        <p className="mt-3 max-w-2xl text-slate-200">{settings.eyeTestingDescription}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/contact?topic=eye_testing"
            className="rounded-xl bg-sky-400 px-5 py-2.5 text-sm font-bold text-navy-950 hover:bg-sky-300"
          >
            Send Enquiry
          </Link>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp Enquiry
            </a>
          )}
        </div>
      </div>

      {/* Conditional free eye check-up offer */}
      {settings.freeEyeCheckupEnabled && settings.freeEyeCheckupTerms && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Confirmed Store Offer</div>
          <h2 className="mt-1 font-display text-xl font-bold text-emerald-950">Free Eye Check-up</h2>
          <p className="mt-2 text-sm text-emerald-900">{settings.freeEyeCheckupTerms}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <MapPin className="h-5 w-5 text-accent-600" />
          <h3 className="mt-2 font-semibold text-navy-900">Visit Us</h3>
          <p className="mt-1 text-sm text-slate-600">{settings.location}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Phone className="h-5 w-5 text-accent-600" />
          <h3 className="mt-2 font-semibold text-navy-900">Phone</h3>
          <p className="mt-1 text-sm text-slate-600">
            {settings.phone || 'Contact number pending owner confirmation.'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Clock className="h-5 w-5 text-accent-600" />
          <h3 className="mt-2 font-semibold text-navy-900">Timings</h3>
          <p className="mt-1 text-sm text-slate-600">
            {settings.openingHoursConfirmed
              ? 'Check our Contact page for confirmed hours.'
              : 'Opening hours pending owner confirmation — please confirm before travelling.'}
          </p>
        </div>
      </div>

      {!settings.prescriptionFeatureEnabled && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          For your privacy, prescription records and health details are not collected on this website. Please bring your details in person at Khatter Optical or speak with our staff directly.
        </div>
      )}
    </div>
  );
}
