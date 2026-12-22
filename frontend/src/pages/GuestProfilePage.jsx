import { useState } from 'react';
import { Loader2, Save, ShieldCheck, UserCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import authApi from '../api/authApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function GuestProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    gstin: user?.gstin || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const gstin = form.gstin.trim().toUpperCase();
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
      toast.error('GSTIN must be a valid 15-character alphanumeric code.');
      return;
    }

    setSaving(true);
    try {
      const updated = await authApi.updateProfile({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || undefined,
        address: form.address.trim() || undefined,
        gstin: gstin || undefined,
      });
      setUser({ ...user, ...updated });
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update profile details.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="card p-6">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <UserCircle2 className="h-8 w-8" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user?.full_name || 'Guest User'}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1">
              <StatusBadge status={user?.role || 'guest'} showDot={false} />
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="label-text">Email (Read-Only)</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                GSTIN (For Tax Invoices)
              </label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                placeholder="29ABCDE1234F1Z5"
                className="input-field font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Billing Address</label>
            <textarea
              rows={3}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Street address, city, state, PIN code"
              className="input-field"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="btn-primary px-6">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
