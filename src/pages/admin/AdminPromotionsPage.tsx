import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { PromotionDTO } from '../../../shared/types';
import { apiFetch } from '../../lib/api';
import { useStaffAuth } from '../../context/AuthContext';
import { AdminLayout } from '../../components/AdminLayout';
import { SampleBadge } from '../../components/OpticalImage';

export function AdminPromotionsPage() {
  const { staff } = useStaffAuth();
  const [promos, setPromos] = useState<PromotionDTO[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [terms, setTerms] = useState('');
  const [active, setActive] = useState(true);
  const [ownerConfirmed, setOwnerConfirmed] = useState(false);

  const load = async () => {
    const res = await apiFetch<{ promotions: PromotionDTO[] }>('/api/admin-crm/promotions');
    setPromos(res.promotions ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin-crm/promotions', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        badgeText: badgeText || null,
        terms: terms || null,
        active,
        ownerConfirmed: staff?.role === 'owner' ? ownerConfirmed : false,
      }),
    });
    setTitle('');
    setDescription('');
    setBadgeText('');
    setTerms('');
    setOwnerConfirmed(false);
    await load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin-crm/promotions/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <AdminLayout
      title="Promotions & Offers"
      subtitle="Promotions only appear on the storefront when Active AND confirmed by the owner"
    >
      <form onSubmit={handleCreate} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-navy-900">Create Promotion</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input required placeholder="Offer Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="Badge (e.g. Limited Offer)" value={badgeText} onChange={(e) => setBadgeText(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <textarea required rows={2} placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input placeholder="Terms & conditions" value={terms} onChange={(e) => setTerms(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" disabled={staff?.role !== 'owner'} checked={ownerConfirmed} onChange={(e) => setOwnerConfirmed(e.target.checked)} />
            Owner confirmed (required to show publicly)
          </label>
          <button type="submit" className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Promotion
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {promos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 md:col-span-2">
            No promotions configured yet. No unconfirmed offers are advertised publicly.
          </div>
        ) : (
          promos.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-navy-900">{p.title}</h3>
                    {p.isSample && <SampleBadge />}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium">
                    {p.active && p.ownerConfirmed ? (
                      <span className="text-emerald-700">Live on storefront</span>
                    ) : (
                      <span className="text-amber-700">Hidden (requires Active + Owner Confirmed)</span>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => handleDelete(p.id)} className="text-rose-500 hover:bg-rose-50 rounded p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-slate-700">{p.description}</p>
              {p.terms && <p className="text-xs text-slate-500">Terms: {p.terms}</p>}
            </div>
          ))
        )}
      </div>
    </AdminLayout>
  );
}
