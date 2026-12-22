import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import authApi from '../api/authApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate, getInitials } from '../utils/pricing.js';

export default function ManageUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.getUsers();
      setUsers(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load users list.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = users.filter((u) => {
    const matchRole = !roleFilter || String(u.role || '').toLowerCase() === roleFilter;
    const hay = `${u.full_name || ''} ${u.email || ''} ${u.phone || ''}`.toLowerCase();
    return matchRole && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const columns = [
    {
      label: 'User',
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
            {getInitials(u.full_name || u.email)}
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">{u.full_name || '—'}</p>
            <p className="text-xs text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      label: 'Phone',
      render: (u) => u.phone || '—',
    },
    {
      label: 'Role',
      render: (u) => (
        <StatusBadge
          status={String(u.role || 'guest').toUpperCase()}
          label={
            String(u.role || '').toLowerCase() === 'staff'
              ? 'Receptionist / Staff'
              : String(u.role || 'Guest').replace(/\b\w/g, (c) => c.toUpperCase())
          }
          showDot={false}
        />
      ),
    },
    {
      label: 'Account Status',
      render: (u) => <StatusBadge status={u.is_active === false ? 'INACTIVE' : 'ACTIVE'} />,
    },
    {
      label: 'Joined',
      render: (u) => formatDate(u.created_at),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Users & Staff Directory</h2>
        <p className="text-sm text-slate-500">
          Admin-only view of all registered guests, receptionists, and administrators.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, email, or phone..."
        filterValue={roleFilter}
        onFilterChange={setRoleFilter}
        filterLabel="All Roles"
        filterOptions={[
          { value: 'admin', label: 'Admin' },
          { value: 'staff', label: 'Receptionist / Staff' },
          { value: 'guest', label: 'Guest' },
        ]}
        emptyTitle="No users found"
      />
    </div>
  );
}
