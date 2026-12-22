import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  IndianRupee,
  LifeBuoy,
  LogIn,
  LogOut,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import analyticsApi from '../api/analyticsApi.js';
import supportApi from '../api/supportApi.js';
import { getErrorMessage } from '../api/client.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatINRCompact } from '../utils/pricing.js';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState({ revenue_trend: [], occupancy_by_type: [] });
  const [openTickets, setOpenTickets] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [ovRes, trRes, tktRes] = await Promise.allSettled([
          analyticsApi.getOverview(),
          analyticsApi.getTrends({ days: 30 }),
          supportApi.getAllTickets({ status: 'OPEN' }),
        ]);
        if (!active) return;

        if (ovRes.status === 'fulfilled') {
          setOverview(ovRes.value);
          if (ovRes.value?.open_support_tickets !== undefined) {
            setOpenTickets(Number(ovRes.value.open_support_tickets));
          }
        } else {
          toast.error(getErrorMessage(ovRes.reason, 'Could not load dashboard KPIs.'));
        }

        if (trRes.status === 'fulfilled') {
          setTrends({
            revenue_trend: trRes.value?.revenue_trend || trRes.value?.daily_revenue || [],
            occupancy_by_type:
              trRes.value?.occupancy_by_type || trRes.value?.room_type_occupancy || [],
          });
        }

        if (tktRes.status === 'fulfilled') {
          const list = Array.isArray(tktRes.value)
            ? tktRes.value
            : tktRes.value?.items || [];
          setOpenTickets(tktRes.value?.total ?? list.length);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner fullScreen label="Loading analytics dashboard..." />;
  }

  const kpis = [
    {
      label: 'Occupancy Rate',
      value: `${Number(overview?.occupancy_rate ?? 0).toFixed(1)}%`,
      sub: `${overview?.occupied_rooms ?? 0} of ${overview?.total_rooms ?? 0} rooms occupied`,
      icon: BedDouble,
      tint: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: "Today's Check-Ins",
      value: overview?.todays_check_ins ?? overview?.check_ins_today ?? 0,
      sub: 'Scheduled arrivals today',
      icon: LogIn,
      tint: 'bg-blue-50 text-blue-600',
    },
    {
      label: "Today's Check-Outs",
      value: overview?.todays_check_outs ?? overview?.check_outs_today ?? 0,
      sub: 'Departures & room turns',
      icon: LogOut,
      tint: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Monthly Revenue',
      value: formatINRCompact(overview?.monthly_revenue ?? 0),
      sub: 'Verified paid invoices',
      icon: IndianRupee,
      tint: 'bg-emerald-50 text-emerald-600',
    },
  ];

  const revenueData = trends.revenue_trend.map((pt) => ({
    label: pt.date || pt.day || pt.label,
    revenue: Number(pt.revenue ?? pt.amount ?? 0),
  }));

  const occupancyData = trends.occupancy_by_type.map((pt) => ({
    name: pt.room_type || pt.name || pt.category,
    occupancy: Number(pt.occupancy_rate ?? pt.occupied_percentage ?? pt.value ?? 0),
  }));

  return (
    <div className="space-y-6">
      {/* Header + Open Support Ticket Quick Badge */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Operations Overview</h2>
          <p className="text-sm text-slate-500">
            Real-time occupancy, arrivals, departures, and revenue performance.
          </p>
        </div>

        <Link
          to="/admin/support"
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
            openTickets > 0
              ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <LifeBuoy className="h-4 w-4" />
          Open Support Tickets
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              openTickets > 0 ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {openTickets}
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
                </div>
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tint}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">30-Day Revenue Trend</h3>
              <p className="text-xs text-slate-500">Daily verified invoice collections (INR)</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              <TrendingUp className="h-3.5 w-3.5" />
              Last 30 Days
            </span>
          </div>

          {revenueData.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              No revenue trend data available yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => `₹${Math.round(val / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(val) => [formatINRCompact(val), 'Revenue']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#revGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="mb-5">
            <h3 className="text-base font-bold text-slate-900">Occupancy by Room Type</h3>
            <p className="text-xs text-slate-500">Current utilization percentage (%)</p>
          </div>

          {occupancyData.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              No occupancy breakdown data available yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={occupancyData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [`${Number(val).toFixed(1)}%`, 'Occupancy']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="occupancy" fill="#10B981" radius={[0, 6, 6, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/admin/bookings"
          className="card flex items-center justify-between p-4 transition hover:border-indigo-300"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">Front Desk Check-In/Out</p>
            <p className="text-xs text-slate-500">Manage arrivals, departures & offline cash</p>
          </div>
          <ArrowRight className="h-4 w-4 text-indigo-600" />
        </Link>
        <Link
          to="/admin/housekeeping"
          className="card flex items-center justify-between p-4 transition hover:border-indigo-300"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">Housekeeping Board</p>
            <p className="text-xs text-slate-500">Mark cleaning & maintenance rooms ready</p>
          </div>
          <ArrowRight className="h-4 w-4 text-indigo-600" />
        </Link>
        <Link
          to="/admin/invoices"
          className="card flex items-center justify-between p-4 transition hover:border-indigo-300"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">GST Invoices & PDFs</p>
            <p className="text-xs text-slate-500">Review paid & pending guest billing</p>
          </div>
          <ArrowRight className="h-4 w-4 text-indigo-600" />
        </Link>
      </div>
    </div>
  );
}
