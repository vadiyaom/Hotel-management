import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import chatApi from '../api/chatApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const SESSION_KEY = 'hms_chat_session_token';

const QUICK_PROMPTS = [
  'Available rooms & rates',
  'Active promo codes',
  'My bookings',
  'Check-in & GST policy',
];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hello! I am the Aurelia Grand AI Concierge. Ask me about live room rates, promo codes, check-in/GST policies, or your bookings & PDF invoices.',
  suggested_actions: [
    { label: 'Browse Rooms', path: '/rooms' },
    { label: 'View Offers', path: '/offers' },
  ],
};

export default function AiChatbotWidget() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [sessionToken, setSessionToken] = useState(() => localStorage.getItem(SESSION_KEY) || '');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    if (!open || historyLoaded || !sessionToken) return;
    let active = true;
    chatApi
      .getSessionHistory(sessionToken)
      .then((items) => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setMessages([WELCOME_MESSAGE, ...items]);
        }
      })
      .catch(() => {
        // Clear stale or inaccessible token cleanly
        localStorage.removeItem(SESSION_KEY);
        if (active) setSessionToken('');
      })
      .finally(() => {
        if (active) setHistoryLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [open, historyLoaded, sessionToken, isAuthenticated]);

  const handleResetChat = () => {
    localStorage.removeItem(SESSION_KEY);
    setSessionToken('');
    setMessages([WELCOME_MESSAGE]);
    setHistoryLoaded(true);
    toast.success('Started a fresh conversation.');
  };

  const handleSend = async (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    setInput('');
    const tempUserMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setSending(true);

    try {
      const res = await chatApi.sendMessage({
        message: text,
        session_token: sessionToken || undefined,
      });
      if (res.session_token && res.session_token !== sessionToken) {
        setSessionToken(res.session_token);
        localStorage.setItem(SESSION_KEY, res.session_token);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          provider: res.provider,
          suggested_actions: res.suggested_actions || [],
        },
      ]);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Concierge is temporarily unavailable.'));
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I ran into a connection issue. Please try again in a moment.',
          suggested_actions: [{ label: 'Contact Support', path: '/contact' }],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleActionClick = (path) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open ? (
        <div
          className="mb-3 flex h-[520px] max-h-[80vh] w-[calc(100vw-2.5rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          role="dialog"
          aria-label="AI Hotel Concierge Chat"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-indigo-700 to-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-bold">AI Concierge</p>
                <p className="text-[11px] text-indigo-200">Aurelia Grand · Live Hotel Help</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleResetChat}
                className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/15 hover:text-white"
                title="New chat"
                aria-label="Start new chat"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/15 hover:text-white"
                title="Close chat"
                aria-label="Close chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                      isUser
                        ? 'rounded-br-sm bg-indigo-600 text-white'
                        : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {!isUser && Array.isArray(msg.suggested_actions) && msg.suggested_actions.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.suggested_actions.map((act) => (
                        <button
                          key={act.label + act.path}
                          type="button"
                          onClick={() => handleActionClick(act.path)}
                          className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
                        >
                          {act.label}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {sending ? (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm">
                  <Bot className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-500" />
                  </span>
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => handleSend(prompt)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, offers, bookings..."
              className="input-field py-2 text-xs"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-primary h-[36px] w-[36px] shrink-0 p-0"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white shadow-xl transition hover:scale-105 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        aria-label={open ? 'Close AI Concierge' : 'Open AI Concierge'}
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <>
            <MessageCircle className="h-5 w-5" />
            <span className="hidden sm:inline">AI Concierge</span>
          </>
        )}
      </button>
    </div>
  );
}
