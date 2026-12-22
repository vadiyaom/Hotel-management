import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Sparkles, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import roomsApi from '../api/roomsApi.js';
import housekeepingApi from '../api/housekeepingApi.js';
import { getErrorMessage } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';

export default function HousekeepingPage() {
  const [rooms, setRooms] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const [roomsRes, tasksRes] = await Promise.allSettled([
        roomsApi.getRooms(),
        housekeepingApi.getTasks(),
      ]);
      if (roomsRes.status === 'fulfilled') {
        setRooms(Array.isArray(roomsRes.value) ? roomsRes.value : roomsRes.value?.items || []);
      } else {
        toast.error(getErrorMessage(roomsRes.reason, 'Failed to load rooms.'));
      }
      if (tasksRes.status === 'fulfilled') {
        setTasks(Array.isArray(tasksRes.value) ? tasksRes.value : tasksRes.value?.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleMarkStatus = async (room, status) => {
    setBusyId(room.id);
    try {
      await roomsApi.updateRoomStatus(room.id, status);
      toast.success(`Room ${room.room_number} marked ${status}!`);
      await loadBoard();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update room status.'));
    } finally {
      setBusyId(null);
    }
  };

  const cleaningRooms = rooms.filter((r) => String(r.status).toUpperCase() === 'CLEANING');
  const maintenanceRooms = rooms.filter((r) => String(r.status).toUpperCase() === 'MAINTENANCE');
  const availableRooms = rooms.filter((r) => String(r.status).toUpperCase() === 'AVAILABLE');

  const getRoomTaskNote = (roomId) => {
    const match = tasks.find(
      (t) =>
        Number(t.room_id) === Number(roomId) &&
        String(t.status || '').toUpperCase() !== 'COMPLETED',
    );
    return match ? match.title || match.description : null;
  };

  const columns = [
    {
      title: 'Needs Cleaning',
      icon: Sparkles,
      badgeTone: 'bg-amber-100 text-amber-800',
      borderTone: 'border-t-amber-500',
      items: cleaningRooms,
      emptyText: 'All rooms are clean and turned over.',
      actionLabel: 'Mark Clean / Available',
      targetStatus: 'AVAILABLE',
      actionClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      title: 'Under Maintenance',
      icon: Wrench,
      badgeTone: 'bg-rose-100 text-rose-800',
      borderTone: 'border-t-rose-500',
      items: maintenanceRooms,
      emptyText: 'Zero rooms currently under maintenance.',
      actionLabel: 'Mark Available',
      targetStatus: 'AVAILABLE',
      actionClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      title: 'Clean & Ready',
      icon: CheckCircle2,
      badgeTone: 'bg-emerald-100 text-emerald-800',
      borderTone: 'border-t-emerald-500',
      items: availableRooms,
      emptyText: 'No available rooms right now.',
      actionLabel: 'Flag Cleaning',
      targetStatus: 'CLEANING',
      actionClass: 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Housekeeping Board</h2>
          <p className="text-sm text-slate-500">
            Visual turnover board for rooms awaiting cleaning or maintenance resolution.
          </p>
        </div>
        <button type="button" onClick={loadBoard} className="btn-secondary py-2 text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Board
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading housekeeping board..." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {columns.map((col) => {
            const Icon = col.icon;
            return (
              <div
                key={col.title}
                className={`card overflow-hidden border-t-4 bg-slate-50/70 ${col.borderTone}`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-slate-600" />
                    <h3 className="text-sm font-bold text-slate-900">{col.title}</h3>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${col.badgeTone}`}>
                    {col.items.length}
                  </span>
                </div>

                <div className="space-y-3 p-4">
                  {col.items.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-400">
                      {col.emptyText}
                    </p>
                  ) : (
                    col.items.map((room) => {
                      const taskNote = getRoomTaskNote(room.id);
                      return (
                        <div
                          key={room.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                Room {room.room_number}
                              </p>
                              <p className="text-xs text-slate-500">
                                {room.room_type?.name || room.room_type_name || 'Suite'} · Floor{' '}
                                {room.floor ?? 1}
                              </p>
                            </div>
                            <StatusBadge status={room.status} />
                          </div>

                          {taskNote ? (
                            <p className="mt-2.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                              {taskNote}
                            </p>
                          ) : null}

                          <button
                            type="button"
                            disabled={busyId === room.id}
                            onClick={() => handleMarkStatus(room, col.targetStatus)}
                            className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${col.actionClass}`}
                          >
                            {busyId === room.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {col.actionLabel}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
