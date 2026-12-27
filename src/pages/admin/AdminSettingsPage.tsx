import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Trash2, Database, UserPlus, KeyRound, Edit2, X } from 'lucide-react';
import type { AdminStoreSettings, StaffUserDTO } from '../../../shared/types';
import { paiseToRupeesString, rupeesToPaise } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { useStaffAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { AdminLayout } from '../../components/AdminLayout';

export function AdminSettingsPage() {
  const { staff, refresh: refreshStaffAuth } = useStaffAuth();
  const { refresh: refreshPublicStore } = useStore();
  const [settings, setSettings] = useState<AdminStoreSettings | null>(null);
  const [staffList, setStaffList] = useState<StaffUserDTO[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  // My Login Credentials (Change User ID & Password)
  const [myName, setMyName] = useState(staff?.name ?? '');
  const [myEmail, setMyEmail] = useState(staff?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [credSaving, setCredSaving] = useState(false);
  const [credMsg, setCredMsg] = useState('');
  const [credErr, setCredErr] = useState('');

  // Add staff form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'staff' | 'owner'>('staff');
  const [newStaffPassword, setNewStaffPassword] = useState('');

  // Owner edit existing staff user ID / password
  const [editingStaff, setEditingStaff] = useState<StaffUserDTO | null>(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffEmail, setEditStaffEmail] = useState('');
  const [editStaffRole, setEditStaffRole] = useState<'staff' | 'owner'>('staff');
  const [editStaffPassword, setEditStaffPassword] = useState('');

  const isOwner = staff?.role === 'owner';

  useEffect(() => {
    if (staff) {
      setMyName(staff.name);
      setMyEmail(staff.email);
    }
  }, [staff]);

  const load = async () => {
    if (!isOwner) return;
    try {
      const sRes = await apiFetch<{ settings: AdminStoreSettings }>('/api/admin-settings');
      setSettings(sRes.settings);
      const uRes = await apiFetch<{ staff: StaffUserDTO[] }>('/api/admin-settings/staff');
      setStaffList(uRes.staff ?? []);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load settings.');
    }
  };

  useEffect(() => {
    void load();
  }, [isOwner]);

  const handleUpdateMyCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setCredErr('');
    setCredMsg('');
    if (newPassword && newPassword !== confirmNewPassword) {
      setCredErr('New password and confirmation do not match.');
      return;
    }
    setCredSaving(true);
    try {
      await apiFetch('/api/auth/staff/credentials', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword,
          name: myName.trim(),
          newEmail: myEmail.trim(),
          newPassword: newPassword || undefined,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await refreshStaffAuth();
      if (isOwner) await load();
      setCredMsg('Your User ID / password details were updated successfully.');
    } catch (error) {
      setCredErr(error instanceof Error ? error.message : 'Could not update credentials.');
    } finally {
      setCredSaving(false);
    }
  };

  const openEditStaff = (u: StaffUserDTO) => {
    setEditingStaff(u);
    setEditStaffName(u.name);
    setEditStaffEmail(u.email);
    setEditStaffRole(u.role);
    setEditStaffPassword('');
    setErr('');
    setMsg('');
  };

  const handleSaveStaffEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/admin-settings/staff/${editingStaff.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editStaffName.trim(),
          email: editStaffEmail.trim(),
          role: editStaffRole,
          password: editStaffPassword || undefined,
        }),
      });
      setEditingStaff(null);
      setEditStaffPassword('');
      await refreshStaffAuth();
      await load();
      setMsg('Staff account credentials updated.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not update staff account.');
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      await apiFetch('/api/admin-settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      await refreshPublicStore();
      setMsg('Store settings saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiFetch('/api/admin-settings/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: newStaffName,
          email: newStaffEmail,
          phone: newStaffPhone || null,
          role: newStaffRole,
          password: newStaffPassword,
        }),
      });
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPhone('');
      setNewStaffPassword('');
      setMsg('Staff account created.');
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not add staff.');
    }
  };

  const handleToggleStaffActive = async (user: StaffUserDTO) => {
    await apiFetch(`/api/admin-settings/staff/${user.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !user.active }),
    });
    await load();
  };

  const handleImportCatalog = async () => {
    setErr('');
    setMsg('');
    const res = await apiFetch<{ createdProducts: number; uploadedImages: number }>(
      '/api/admin-settings/import-catalog',
      { method: 'POST' },
    );
    setMsg(`Imported ${res.createdProducts} Khatter Optical product(s) and ${res.uploadedImages} photo(s) into Netlify Database & Blobs.`);
  };

  const handleLoadSample = async () => {
    setErr('');
    setMsg('');
    const res = await apiFetch<{ inserted: number }>('/api/admin-settings/sample-data', { method: 'POST' });
    setMsg(`Loaded ${res.inserted} clearly-labelled sample product(s). They are tagged SAMPLE DATA and excluded from real sales reports.`);
  };

  const handleClearSample = async () => {
    setErr('');
    setMsg('');
    await apiFetch('/api/admin-settings/sample-data', { method: 'DELETE' });
    setMsg('Removed all clearly-labelled sample records.');
  };

  const myCredentialsCard = (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-accent-600" />
        <div>
          <h2 className="font-display text-lg font-bold text-navy-900">My Login Credentials (User ID &amp; Password)</h2>
          <p className="text-xs text-slate-500">Change your sign-in User ID (email), display name, or password. Current password is required.</p>
        </div>
      </div>

      {credMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {credMsg}
        </div>
      )}
      {credErr && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{credErr}</div>}

      <form onSubmit={handleUpdateMyCredentials} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="text-xs font-semibold text-slate-700">Display Name</label>
          <input required value={myName} onChange={(e) => setMyName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">User ID (Email)</label>
          <input required type="email" value={myEmail} onChange={(e) => setMyEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Current Password *</label>
          <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">New Password (leave blank to keep)</label>
          <input type="password" minLength={10} placeholder="Min 10 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
          <input type="password" minLength={newPassword ? 10 : 0} value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={credSaving} className="w-full rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
            {credSaving ? 'Updating...' : 'Update User ID / Password'}
          </button>
        </div>
      </form>
    </section>
  );

  if (!isOwner) {
    return (
      <AdminLayout title="Account & Settings" subtitle="Update your own login User ID and password">
        {myCredentialsCard}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Only the store <strong>Owner</strong> can modify global store settings, tax rates, delivery rules, or manage other staff accounts.
        </div>
      </AdminLayout>
    );
  }

  if (!settings) {
    return (
      <AdminLayout title="Settings & Staff">
        {myCredentialsCard}
        <div className="p-8 text-center text-sm text-slate-500">{err || 'Loading settings...'}</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Settings & Staff" subtitle="Account credentials, owner-editable business details, tax, delivery rules, and staff roles">
      {myCredentialsCard}

      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </div>
      )}
      {err && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-800">{err}</div>}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Business Details & Social Links */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-navy-900">Shop Contact &amp; Social Links</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Business Name</label>
              <input value={settings.businessName} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Location / Address</label>
              <input value={settings.location} onChange={(e) => setSettings({ ...settings, location: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Store Phone Number</label>
              <input value={settings.phone ?? ''} onChange={(e) => setSettings({ ...settings, phone: e.target.value || null })} placeholder="+91 ..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">WhatsApp Business Number (for click-to-chat)</label>
              <input value={settings.whatsappNumber ?? ''} onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value || null })} placeholder="10-digit or +91..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Email</label>
              <input type="email" value={settings.email ?? ''} onChange={(e) => setSettings({ ...settings, email: e.target.value || null })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">GSTIN (optional)</label>
              <input value={settings.gstNumber ?? ''} onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value || null })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Instagram URL</label>
              <input type="url" value={settings.instagramUrl ?? ''} onChange={(e) => setSettings({ ...settings, instagramUrl: e.target.value || null })} placeholder="https://instagram.com/..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Facebook URL</label>
              <input type="url" value={settings.facebookUrl ?? ''} onChange={(e) => setSettings({ ...settings, facebookUrl: e.target.value || null })} placeholder="https://facebook.com/..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Order Confirmation Notice (shown publicly)</label>
            <textarea rows={2} value={settings.confirmationNotice} onChange={(e) => setSettings({ ...settings, confirmationNotice: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </section>

        {/* Opening Hours & Eye Testing Offer */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-navy-900">Opening Hours &amp; Free Eye Check-up Offer</h2>
          <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
            <input
              type="checkbox"
              checked={settings.openingHoursConfirmed}
              onChange={(e) => setSettings({ ...settings, openingHoursConfirmed: e.target.checked })}
            />
            Publish confirmed opening hours publicly
          </label>
          <div className="space-y-2">
            {settings.openingHours.map((h, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input value={h.day} onChange={(e) => setSettings({ ...settings, openingHours: settings.openingHours.map((x, i) => i === idx ? { ...x, day: e.target.value } : x) })} placeholder="Mon – Sat" className="w-40 rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
                <input value={h.hours} onChange={(e) => setSettings({ ...settings, openingHours: settings.openingHours.map((x, i) => i === idx ? { ...x, hours: e.target.value } : x) })} placeholder="10:00 AM – 8:00 PM" className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
                <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={h.closed} onChange={(e) => setSettings({ ...settings, openingHours: settings.openingHours.map((x, i) => i === idx ? { ...x, closed: e.target.checked } : x) })} /> Closed</label>
                <button type="button" onClick={() => setSettings({ ...settings, openingHours: settings.openingHours.filter((_, i) => i !== idx) })} className="text-rose-500 p-1"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSettings({ ...settings, openingHours: [...settings.openingHours, { day: '', hours: '', closed: false }] })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-600 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add hours row
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
              <input
                type="checkbox"
                checked={settings.freeEyeCheckupEnabled}
                onChange={(e) => setSettings({ ...settings, freeEyeCheckupEnabled: e.target.checked })}
              />
              Enable &amp; advertise &ldquo;Free eye check-up&rdquo; offer (off until owner confirms terms)
            </label>
            <textarea
              rows={2}
              placeholder="Confirmed terms for free eye check-up offer..."
              value={settings.freeEyeCheckupTerms ?? ''}
              onChange={(e) => setSettings({ ...settings, freeEyeCheckupTerms: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </section>

        {/* Tax & Invoicing */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-navy-900">Tax &amp; Invoice Settings</h2>
          <p className="text-xs text-slate-500">Tax rates are never hardcoded. Configure your store&apos;s applicable tax rate here.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={settings.taxEnabled} onChange={(e) => setSettings({ ...settings, taxEnabled: e.target.checked })} />
              Enable Tax
            </label>
            <input placeholder="Label (e.g. GST)" value={settings.taxLabel} onChange={(e) => setSettings({ ...settings, taxLabel: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input
              type="number"
              step="0.01"
              min="0"
              max="50"
              placeholder="Rate %"
              value={(settings.taxRateBps / 100).toString()}
              onChange={(e) => setSettings({ ...settings, taxRateBps: Math.round((parseFloat(e.target.value) || 0) * 100) })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={settings.taxInclusive} onChange={(e) => setSettings({ ...settings, taxInclusive: e.target.checked })} />
              Prices are tax-inclusive
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-sm">
            <div>
              <label className="text-xs font-semibold text-slate-600">Order Prefix</label>
              <input value={settings.orderPrefix} onChange={(e) => setSettings({ ...settings, orderPrefix: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Invoice Prefix</label>
              <input value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono" />
            </div>
          </div>
        </section>

        {/* Delivery Rules */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-navy-900">Delivery Rules &amp; Zones</h2>
          <textarea rows={2} value={settings.deliveryRules.instructions} onChange={(e) => setSettings({ ...settings, deliveryRules: { ...settings.deliveryRules, instructions: e.target.value } })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-md">
            <div>
              <label className="text-xs font-semibold text-slate-600">Default Delivery Fee (₹)</label>
              <input type="number" step="0.01" min="0" value={paiseToRupeesString(settings.deliveryRules.defaultFeePaise)} onChange={(e) => setSettings({ ...settings, deliveryRules: { ...settings.deliveryRules, defaultFeePaise: rupeesToPaise(e.target.value) } })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Free Delivery Above (₹, optional)</label>
              <input type="number" step="0.01" min="0" value={settings.deliveryRules.freeAbovePaise !== null ? paiseToRupeesString(settings.deliveryRules.freeAbovePaise) : ''} onChange={(e) => setSettings({ ...settings, deliveryRules: { ...settings.deliveryRules, freeAbovePaise: e.target.value ? rupeesToPaise(e.target.value) : null } })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
          </div>
        </section>

        {/* Privacy, Loyalty & Integrations Status */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-navy-900">Loyalty, Privacy &amp; Integration Status</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className={`rounded-lg border p-3 ${settings.whatsappApiConfigured ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
              <strong>WhatsApp Business API:</strong>{' '}
              {settings.whatsappApiConfigured ? 'Credentials detected.' : 'Requires WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID. Click-to-chat fallback is active.'}
            </div>
            <div className={`rounded-lg border p-3 ${settings.onlinePaymentConfigured ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
              <strong>Online Payment Gateway:</strong>{' '}
              {settings.onlinePaymentConfigured ? 'Credentials detected.' : 'Not configured. Checkout uses store-confirmed Cash / UPI / Card.'}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings.loyaltyEnabled} onChange={(e) => setSettings({ ...settings, loyaltyEnabled: e.target.checked })} />
            Enable Loyalty Program
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings.prescriptionFeatureEnabled} onChange={(e) => setSettings({ ...settings, prescriptionFeatureEnabled: e.target.checked })} />
            Enable prescription/health data collection (kept OFF by default for privacy)
          </label>
          <textarea rows={3} value={settings.privacyNotice} onChange={(e) => setSettings({ ...settings, privacyNotice: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
        </section>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>
      </form>

      {/* Staff Accounts Management (Owner Only) */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-navy-900">Staff Accounts &amp; Roles</h2>
        <div className="divide-y divide-slate-100">
          {staffList.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div>
                <div className="font-semibold text-navy-900">{u.name} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">{u.role}</span></div>
                <div className="text-xs text-slate-500">{u.email} {u.active ? '' : '· DEACTIVATED'}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditStaff(u)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Edit ID / Password
                </button>
                {u.id !== staff?.id && (
                  <button
                    type="button"
                    onClick={() => handleToggleStaffActive(u)}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium"
                  >
                    {u.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {editingStaff && (
          <div className="rounded-xl border border-blue-200 bg-accent-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-navy-900">
                Edit Staff Account: {editingStaff.name}
              </div>
              <button type="button" onClick={() => setEditingStaff(null)} className="text-slate-500 hover:text-navy-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaffEdit} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              <input required placeholder="Name" value={editStaffName} onChange={(e) => setEditStaffName(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
              <input required type="email" placeholder="User ID (Email)" value={editStaffEmail} onChange={(e) => setEditStaffEmail(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
              <input type="password" minLength={editStaffPassword ? 10 : 0} placeholder="New Password (optional)" value={editStaffPassword} onChange={(e) => setEditStaffPassword(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
              <select value={editStaffRole} onChange={(e) => setEditStaffRole(e.target.value as 'staff' | 'owner')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm">
                <option value="staff">Staff</option>
                <option value="owner">Owner</option>
              </select>
              <button type="submit" className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
                Save Changes
              </button>
            </form>
          </div>
        )}

        <form onSubmit={handleAddStaff} className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-4 sm:grid-cols-5">
          <input required placeholder="Name" value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          <input required type="email" placeholder="Email" value={newStaffEmail} onChange={(e) => setNewStaffEmail(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          <input required type="password" minLength={10} placeholder="Password (10+ chars)" value={newStaffPassword} onChange={(e) => setNewStaffPassword(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value as 'staff' | 'owner')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm">
            <option value="staff">Staff</option>
            <option value="owner">Owner</option>
          </select>
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">
            <UserPlus className="h-3.5 w-3.5" /> Add Staff
          </button>
        </form>
      </section>

      {/* 1-Click Bundled Khatter Optical Catalog Importer */}
      <section className="mt-6 rounded-xl border border-blue-200 bg-accent-50 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 font-semibold text-navy-900 text-sm">
            <Database className="h-4 w-4 text-accent-600" /> Import 15 Khatter Optical Products &amp; 17 Photos (1 Click)
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Imports all 15 committed eyewear items (₹599–₹1,850) from <code className="font-mono">seed/products.json</code> into Netlify Database and uploads all 17 images into Netlify Blobs. Safe to click again — skips existing SKUs.
          </p>
        </div>
        <button type="button" onClick={handleImportCatalog} className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800">
          Import 15 Products &amp; Photos
        </button>
      </section>

      {/* Optional clearly-labelled sample data helper */}
      <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 font-semibold text-amber-950 text-sm">
            <Database className="h-4 w-4" /> Clearly-Labelled Sample Catalogue (Optional)
          </div>
          <p className="mt-1 text-xs text-amber-900">
            Load 6 clearly marked <code className="font-mono">[SAMPLE]</code> products to test filters, cart, checkout, and invoicing. Remove them anytime with one click. Sample records are excluded from real sales reports by default.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleLoadSample} className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800">
            Load Sample Catalogue
          </button>
          <button type="button" onClick={handleClearSample} className="rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100">
            Clear Sample Data
          </button>
        </div>
      </section>
    </AdminLayout>
  );
}
