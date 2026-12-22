import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CornerDownRight, LifeBuoy, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import supportApi from '../api/supportApi.js';
import { getErrorMessage } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatDateTime } from '../utils/pricing.js';

export default function MySupportTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supportApi
      .getMyTickets()
      .then((res) => setTickets(Array.isArray(res) ? res : res?.items || []))
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to fetch support tickets.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Support Tickets</h2>
          <p className="text-sm text-slate-500">
            Track inquiries you&apos;ve submitted and view responses from our team.
          </p>
        </div>
        <Link to="/contact" className="btn-primary py-2">
          <Plus className="h-4 w-4" />
          New Inquiry
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading support tickets..." />
      ) : tickets.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <LifeBuoy className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No support tickets yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Need help with a booking, billing, or special request? Reach out anytime.
          </p>
          <Link to="/contact" className="btn-primary mt-5 inline-flex">
            Contact Support
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((tkt) => {
            const reply = tkt.staff_reply || tkt.reply;
            return (
              <div key={tkt.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {tkt.ticket_number || tkt.reference_id || `TKT-${tkt.id}`}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {tkt.category || 'General'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900">{tkt.subject}</h3>
                    <p className="text-xs text-slate-400">
                      Submitted {formatDateTime(tkt.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={tkt.status || 'OPEN'} />
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-600">{tkt.message}</p>

                {reply ? (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <CornerDownRight className="h-3.5 w-3.5" />
                      Staff Response
                      {tkt.replied_at ? ` · ${formatDateTime(tkt.replied_at)}` : ''}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{reply}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs italic text-slate-400">
                    Awaiting response from concierge / support staff.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
