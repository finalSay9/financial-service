import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { borrowerClient } from '../lib/api';
import { dateTime } from '../lib/format';
import type { NotificationsResponse } from '../types';

const api = borrowerClient.api;

export default function NotificationBell() {
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set()); // what was unread when the panel opened
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => { api<NotificationsResponse>('/borrowers/me/notifications').then(setData).catch(() => undefined); }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && data && data.unreadCount > 0) {
      setFresh(new Set(data.items.filter((n) => !n.readAt).map((n) => n.id)));
      await api('/borrowers/me/notifications/read-all', { method: 'POST' }).catch(() => undefined);
      load();
    }
  }

  const unread = data?.unreadCount ?? 0;

  return (
    <div ref={box} className="relative">
      <button onClick={() => void toggle()} aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
        className="relative grid size-9 place-items-center rounded-xl text-white/90 hover:bg-white/10">
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-coral-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 max-h-96 w-80 overflow-y-auto rounded-2xl bg-white p-2 text-ink shadow-2xl ring-1 ring-brand-200">
          {data?.items.length === 0 && <p className="p-4 text-sm text-ink-soft">Nothing yet. We will tell you here when something happens.</p>}
          {data?.items.map((n) => (
            <div key={n.id} className={`rounded-xl px-3 py-2.5 ${fresh.has(n.id) ? 'bg-brand-50' : ''}`}>
              <p className="text-sm font-semibold">{n.title}</p>
              <p className="text-sm text-ink-soft">{n.message}</p>
              <p className="mt-1 text-xs text-ink-soft">{dateTime(n.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
