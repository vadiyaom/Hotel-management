import { useCallback, useEffect, useState } from 'react';
import { Bot, MessageSquareText, Search, Trash2, User } from 'lucide-react';
import toast from 'react-hot-toast';
import chatApi from '../api/chatApi.js';
import { getErrorMessage } from '../api/client.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatDateTime } from '../utils/pricing.js';

export default function ChatLogsPage() {
  const [sessions, setSessions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await chatApi.getSessions();
      const list = Array.isArray(res) ? res : [];
      setSessions(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load AI chat logs.'));
    } finally {
      setLoadingSessions(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    let active = true;
    setLoadingMessages(true);
    chatApi
      .getSessionMessages(selectedId)
      .then((res) => {
        if (active) setMessages(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, 'Could not load conversation transcript.'));
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await chatApi.deleteSession(deleteTarget.id);
      toast.success('Chat session deleted.');
      const nextSessions = sessions.filter((s) => s.id !== deleteTarget.id);
      setSessions(nextSessions);
      if (selectedId === deleteTarget.id) {
        setSelectedId(nextSessions[0]?.id ?? null);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete session.'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = sessions.filter((s) => {
    if (!search.trim()) return true;
    const hay = `${s.user_name || ''} ${s.user_email || ''} ${s.last_message_preview || ''}`.toLowerCase();
    return hay.includes(search.trim().toLowerCase());
  });

  const activeSession = sessions.find((s) => s.id === selectedId) || null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">AI Concierge Chat Logs</h2>
        <p className="text-sm text-slate-500">
          Review visitor and guest conversations with the AI Concierge and manage stored sessions.
        </p>
      </div>

      <div className="card grid min-h-[560px] overflow-hidden lg:grid-cols-12">
        {/* Left Pane: Sessions List */}
        <div className="flex flex-col border-b border-slate-200 bg-slate-50/60 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 bg-white p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest or message..."
                className="input-field py-2 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingSessions ? (
              <LoadingSpinner label="Loading sessions..." />
            ) : filtered.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-slate-500">
                <MessageSquareText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                No chat sessions recorded yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {filtered.map((s) => {
                  const selected = s.id === selectedId;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(s.id)}
                        className={`flex w-full items-start justify-between gap-2 px-4 py-3.5 text-left transition ${
                          selected
                            ? 'bg-indigo-50/90 ring-1 ring-inset ring-indigo-200'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {s.user_name}
                            </p>
                            <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              {s.message_count}
                            </span>
                          </div>
                          {s.user_email ? (
                            <p className="truncate text-[11px] text-slate-500">{s.user_email}</p>
                          ) : null}
                          <p className="mt-1 truncate text-xs text-slate-600">
                            {s.last_message_preview || 'No messages'}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(s.updated_at)}
                          </p>
                        </div>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(s);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.stopPropagation();
                              setDeleteTarget(s);
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Delete session"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right Pane: Conversation Transcript */}
        <div className="flex flex-col bg-white lg:col-span-8">
          {!activeSession ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-400">
              <Bot className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-600">
                Select a conversation to view its transcript
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeSession.user_name}</h3>
                  <p className="text-xs text-slate-500">
                    {activeSession.user_email || 'Anonymous visitor'} · Session{' '}
                    <span className="font-mono">{activeSession.session_token.slice(0, 10)}…</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(activeSession)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-5">
                {loadingMessages ? (
                  <LoadingSpinner label="Loading transcript..." />
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-400">No messages in this session.</p>
                ) : (
                  messages.map((m) => {
                    const isUser = m.role === 'user';
                    return (
                      <div
                        key={m.id}
                        className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser ? (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                            <Bot className="h-4 w-4" />
                          </span>
                        ) : null}
                        <div className={`max-w-[78%] ${isUser ? 'text-right' : 'text-left'}`}>
                          <div
                            className={`whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                              isUser
                                ? 'rounded-tr-sm bg-indigo-600 text-white'
                                : 'rounded-tl-sm border border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {m.content}
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(m.created_at)}
                          </p>
                        </div>
                        {isUser ? (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                            <User className="h-4 w-4" />
                          </span>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Chat Session"
        message={`Permanently delete the AI conversation with ${deleteTarget?.user_name}?`}
        confirmText="Delete Session"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
