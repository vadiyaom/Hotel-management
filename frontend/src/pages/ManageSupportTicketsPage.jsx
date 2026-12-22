import { useCallback, useEffect, useState } from 'react';
import { Eye, Loader2, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import supportApi from '../api/supportApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDateTime } from '../utils/pricing.js';

const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];

export default function ManageSupportTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await supportApi.getAllTickets();
      setTickets(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load support tickets.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openTicket = (ticket) => {
    setActiveTicket(ticket);
    setReplyText(ticket.staff_reply || ticket.reply || '');
    setNextStatus(String(ticket.status || 'OPEN').toUpperCase());
  };

  const handleStatusChange = async (ticket, status) => {
    try {
      await supportApi.updateTicketStatus(ticket.id, status);
      toast.success(`Ticket status updated to ${status}.`);
      await loadTickets();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update ticket status.'));
    }
  };

  const handleSubmitReply = async (e) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSaving(true);
    try {
      if (replyText.trim()) {
        await supportApi.replyToTicket(activeTicket.id, replyText.trim());
      }
      if (nextStatus !== String(activeTicket.status || 'OPEN').toUpperCase()) {
        await supportApi.updateTicketStatus(activeTicket.id, nextStatus);
      }
      toast.success('Ticket updated successfully!');
      setActiveTicket(null);
      await loadTickets();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to respond to ticket.'));
    } finally {
      setSaving(false);
    }
  };

  const filtered = tickets.filter((t) => {
    const matchStatus = !statusFilter || String(t.status || 'OPEN').toUpperCase() === statusFilter;
    const hay = `${t.ticket_number || ''} ${t.name || ''} ${t.email || ''} ${t.subject || ''} ${
      t.category || ''
    }`.toLowerCase();
    return matchStatus && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const columns = [
    {
      label: 'Ticket',
      render: (t) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-900">
            {t.ticket_number || t.reference_id || `TKT-${t.id}`}
          </p>
          <p className="text-[11px] text-slate-500">{formatDateTime(t.created_at)}</p>
        </div>
      ),
    },
    {
      label: 'Visitor / Guest',
      render: (t) => (
        <div>
          <p className="text-sm font-medium text-slate-900">{t.name || t.user?.full_name}</p>
          <p className="text-xs text-slate-500">{t.email}</p>
        </div>
      ),
    },
    {
      label: 'Subject',
      render: (t) => (
        <div className="max-w-xs">
          <p className="truncate text-sm font-semibold text-slate-800">{t.subject}</p>
          <p className="text-xs text-slate-500">{t.category || 'General'}</p>
        </div>
      ),
    },
    {
      label: 'Status',
      render: (t) => <StatusBadge status={t.status || 'OPEN'} />,
    },
    {
      label: 'Quick Status',
      render: (t) => (
        <select
          value={String(t.status || 'OPEN').toUpperCase()}
          onChange={(e) => handleStatusChange(t, e.target.value)}
          className="input-field w-36 py-1.5 text-xs"
        >
          {TICKET_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace('_', ' ')}
            </option>
          ))}
        </select>
      ),
    },
    {
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (t) => (
        <button
          type="button"
          onClick={() => openTicket(t)}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          <Eye className="h-3.5 w-3.5" />
          View / Reply
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Support Tickets Inbox</h2>
        <p className="text-sm text-slate-500">
          Respond to guest inquiries from the Contact & Support page and resolve open tickets.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search ticket ref, sender, or subject..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Ticket Statuses"
        filterOptions={[
          { value: 'OPEN', label: 'Open' },
          { value: 'IN_PROGRESS', label: 'In Progress' },
          { value: 'RESOLVED', label: 'Resolved' },
        ]}
        emptyTitle="No support tickets found"
      />

      {activeTicket ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {activeTicket.ticket_number || `TKT-${activeTicket.id}`}
                  </span>
                  <StatusBadge status={activeTicket.status || 'OPEN'} />
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{activeTicket.subject}</h3>
                <p className="text-xs text-slate-500">
                  From {activeTicket.name} ({activeTicket.email}
                  {activeTicket.phone ? ` · ${activeTicket.phone}` : ''})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Inquiry Message · {activeTicket.category}
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {activeTicket.message}
              </p>
            </div>

            <form onSubmit={handleSubmitReply} className="mt-5 space-y-4">
              <div>
                <label className="label-text">Update Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="input-field"
                >
                  {TICKET_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">Staff Reply</label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a helpful response visible to the guest..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="btn-secondary"
                >
                  Close
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send Reply & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
