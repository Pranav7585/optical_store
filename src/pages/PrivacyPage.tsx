import { useStore } from '../context/StoreContext';

export function PrivacyPage() {
  const { settings } = useStore();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-bold text-navy-900">Privacy Notice &amp; Consent Controls</h1>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 text-sm leading-relaxed text-slate-700">
        <p>{settings.privacyNotice}</p>
        <h2 className="font-display text-lg font-bold text-navy-900 pt-2">What we collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Name, phone number, optional email, and delivery/billing address when placing an order.</li>
          <li>Communication consent preferences (order updates, promotions, eye check-up reminders, loyalty).</li>
          <li>Enquiry messages submitted through the contact form.</li>
        </ul>
        <h2 className="font-display text-lg font-bold text-navy-900 pt-2">Health &amp; prescription data</h2>
        <p>
          {settings.prescriptionFeatureEnabled
            ? 'The store owner has enabled optional prescription handling. Only share prescription details if explicitly requested by staff.'
            : 'Prescription and health information are not collected by this website.'}
        </p>
        <h2 className="font-display text-lg font-bold text-navy-900 pt-2">How to opt out</h2>
        <p>
          You can withdraw consent for promotional WhatsApp messages, reminders, or loyalty updates anytime from your Customer Account page or by contacting {settings.businessName}.
        </p>
      </div>
    </div>
  );
}
