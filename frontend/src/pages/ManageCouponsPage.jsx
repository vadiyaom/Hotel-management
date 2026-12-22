import { useCallback, useEffect, useState } from 'react';
import { Edit3, Loader2, Plus, Power, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import couponsApi from '../api/couponsApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { formatDate, formatINRCompact, getTodayISO } from '../utils/pricing.js';

const EMPTY_COUPON = {
  code: '',
  title: '',
  discount_type: 'PERCENT',
  discount_value: '10',
  min_booking_amount: '0',
  max_discount: '',
  valid_until: getTodayISO(30),
  usage_limit: '100',
  is_active: true,
};

export default function ManageCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await couponsApi.getAllCoupons();
      setCoupons(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load promo codes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_COUPON);
    setModalOpen(true);
  };

  const openEdit = (coupon) => {
    setEditing(coupon);
    setForm({
      code: coupon.code || '',
      title: coupon.title || coupon.description || '',
      discount_type: String(coupon.discount_type || 'PERCENT').toUpperCase().includes('FLAT')
        ? 'FLAT'
        : 'PERCENT',
      discount_value: String(coupon.discount_value ?? ''),
      min_booking_amount: String(coupon.min_booking_amount ?? 0),
      max_discount: coupon.max_discount ? String(coupon.max_discount) : '',
      valid_until: String(coupon.valid_until || coupon.expires_at || '').slice(0, 10),
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : '',
      is_active: Boolean(coupon.is_active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      code: form.code.trim().toUpperCase(),
      title: form.title.trim() || undefined,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value),
      min_booking_amount: Number(form.min_booking_amount || 0),
      max_discount: form.max_discount ? Number(form.max_discount) : null,
      valid_until: form.valid_until || null,
      usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      if (editing) {
        await couponsApi.updateCoupon(editing.id, payload);
        toast.success(`Updated coupon ${payload.code}`);
      } else {
        await couponsApi.createCoupon(payload);
        toast.success(`Created coupon ${payload.code}`);
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save coupon.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await couponsApi.toggleCoupon(coupon.id, !coupon.is_active);
      toast.success(`Coupon ${coupon.code} ${!coupon.is_active ? 'activated' : 'disabled'}.`);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update coupon status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await couponsApi.deleteCoupon(deleteTarget.id);
      toast.success(`Deleted coupon ${deleteTarget.code}.`);
      setDeleteTarget(null);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete coupon.'));
    } finally {
      setDeleting(false);
    }
  };

  const getDerivedStatus = (c) => {
    const expiry = c.valid_until || c.expires_at;
    if (expiry && new Date(expiry) < new Date(getTodayISO(0))) return 'EXPIRED';
    return c.is_active ? 'ACTIVE' : 'INACTIVE';
  };

  const filtered = coupons.filter((c) => {
    const st = getDerivedStatus(c);
    const matchStatus = !statusFilter || st === statusFilter;
    const matchSearch =
      !search.trim() ||
      `${c.code} ${c.title || ''}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchStatus && matchSearch;
  });

  const columns = [
    {
      label: 'Code',
      render: (c) => (
        <div>
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
            {c.code}
          </span>
          {c.title ? <p className="mt-1 text-xs text-slate-500">{c.title}</p> : null}
        </div>
      ),
    },
    {
      label: 'Discount',
      render: (c) => {
        const isPct = String(c.discount_type || '').toUpperCase().includes('PERCENT');
        return (
          <div className="text-xs">
            <p className="font-bold text-emerald-700">
              {isPct ? `${c.discount_value}%` : formatINRCompact(c.discount_value)}
            </p>
            {isPct && c.max_discount ? (
              <p className="text-slate-500">Cap: {formatINRCompact(c.max_discount)}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      label: 'Min. Amount',
      render: (c) => formatINRCompact(c.min_booking_amount ?? 0),
    },
    {
      label: 'Usage',
      render: (c) => (
        <span className="text-xs text-slate-600">
          {c.times_used ?? c.used_count ?? 0} / {c.usage_limit ?? '∞'}
        </span>
      ),
    },
    {
      label: 'Valid Until',
      render: (c) => formatDate(c.valid_until || c.expires_at),
    },
    {
      label: 'Status',
      render: (c) => <StatusBadge status={getDerivedStatus(c)} />,
    },
    {
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => handleToggle(c)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            title={c.is_active ? 'Deactivate' : 'Activate'}
          >
            <Power className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(c)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            title="Edit coupon"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(c)}
            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
            title="Delete coupon"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Manage Coupons & Promo Codes</h2>
          <p className="text-sm text-slate-500">
            Configure percentage or flat ₹ discounts, caps, expiry dates, and usage limits.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary py-2">
          <Plus className="h-4 w-4" />
          Create Coupon
        </button>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search promo code..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Statuses"
        filterOptions={[
          { value: 'ACTIVE', label: 'Active' },
          { value: 'INACTIVE', label: 'Inactive' },
          { value: 'EXPIRED', label: 'Expired' },
        ]}
        emptyTitle="No coupons created yet"
      />

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? `Edit ${editing.code}` : 'Create Promo Code'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">Promo Code *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="FESTIVE20"
                    className="input-field font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <label className="label-text">Discount Type</label>
                  <select
                    value={form.discount_type}
                    onChange={(e) => setForm((p) => ({ ...p, discount_type: e.target.value }))}
                    className="input-field"
                  >
                    <option value="PERCENT">Percentage (%)</option>
                    <option value="FLAT">Flat Amount (₹)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label-text">Offer Title / Description</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Weekend Escape — Save 15% on deluxe rooms"
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">
                    Discount Value ({form.discount_type === 'PERCENT' ? '%' : '₹'}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.discount_value}
                    onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label-text">Max Discount Cap (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.max_discount}
                    onChange={(e) => setForm((p) => ({ ...p, max_discount: e.target.value }))}
                    placeholder="Optional"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-text">Min. Subtotal (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_booking_amount}
                    onChange={(e) => setForm((p) => ({ ...p, min_booking_amount: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Usage Limit</label>
                  <input
                    type="number"
                    min="1"
                    value={form.usage_limit}
                    onChange={(e) => setForm((p) => ({ ...p, usage_limit: e.target.value }))}
                    placeholder="Unlimited"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Valid Until</label>
                  <input
                    type="date"
                    value={form.valid_until}
                    onChange={(e) => setForm((p) => ({ ...p, valid_until: e.target.value }))}
                    className="input-field"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Active & visible on Offers page
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {editing ? 'Save Changes' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Promo Code"
        message={`Delete promo code ${deleteTarget?.code}? Past invoices remain unaffected.`}
        confirmText="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
