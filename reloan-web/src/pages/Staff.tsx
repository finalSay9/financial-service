import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Loader2, Pencil, Plus, Power, Search } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { api, ApiError } from '../lib/api';
import type { Page, Staff, StaffRole } from '../types';

const ASSIGNABLE: StaffRole[] = ['LOAN_OFFICER', 'ACCOUNTANT', 'COMPLIANCE_OFFICER'];
const roleLabel = (r: string) => r.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');
const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Cannot reach the server.');

type ModalState = { mode: 'create' } | { mode: 'edit'; staff: Staff } | null;

export default function StaffPage() {
  const { staff: me } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<Page<Staff> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [secret, setSecret] = useState<{ name: string; password: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (debounced) q.set('search', debounced);
    if (role) q.set('role', role);
    if (active) q.set('isActive', active);
    try {
      setData(await api<Page<Staff>>(`/staff?${q}`));
      setError(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [page, debounced, role, active]);

  useEffect(() => { void load(); }, [load]);

  async function toggleActive(s: Staff) {
    const verb = s.isActive ? 'deactivate' : 'reactivate';
    if (!window.confirm(`${verb[0].toUpperCase() + verb.slice(1)} ${s.name}?${s.isActive ? ' They will be signed out immediately.' : ''}`)) return;
    try { await api(`/staff/${s.id}/${verb}`, { method: 'POST' }); await load(); } catch (e) { setError(errText(e)); }
  }

  async function resetPassword(s: Staff) {
    if (!window.confirm(`Reset the password for ${s.name}? They will be signed out and given a new temporary password.`)) return;
    try {
      const res = await api<{ temporaryPassword: string }>(`/staff/${s.id}/reset-password`, { method: 'POST' });
      setSecret({ name: s.name, password: res.temporaryPassword });
      await load();
    } catch (e) { setError(errText(e)); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Staff</h1>
          <p className="text-ink-soft">{data ? `${data.total} team members` : 'Loading team…'}</p>
        </div>
        <button onClick={() => setModal({ mode: 'create' })}
          className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          <Plus size={16} /> Add staff
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-brand-200/60">
          <Search size={16} className="text-ink-soft" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email"
            className="w-full bg-transparent text-sm outline-none" />
        </label>
        <select aria-label="Filter by role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}
          className="rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-brand-200/60">
          <option value="">All roles</option>
          {[...ASSIGNABLE, 'SUPER_ADMIN'].map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
        </select>
        <select aria-label="Filter by status" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}
          className="rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-brand-200/60">
          <option value="">Any status</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}

      {loading && !data ? (
        <div className="grid place-items-center py-16 text-brand-600"><Loader2 className="animate-spin" /></div>
      ) : data && data.items.length === 0 ? (
        <p className="card-sky rounded-3xl p-10 text-center text-ink-soft">No staff match these filters.</p>
      ) : (
        <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {data?.items.map((s) => {
            const locked = s.role === 'SUPER_ADMIN' || s.id === me?.id; // the API forbids acting on these
            return (
              <article key={s.id} className="card-sky rounded-3xl p-5 shadow-sm ring-1 ring-brand-200/60">
                <div className="flex items-start gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 font-display font-bold text-white">
                    {s.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.name}{s.id === me?.id && <span className="ml-2 text-xs text-ink-soft">(you)</span>}</p>
                    <p className="truncate text-sm text-ink-soft">{s.email}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <StatusBadge status={s.role} />
                  <StatusBadge status={s.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  {s.mustChangePassword && <StatusBadge status="PENDING" />}
                </div>
                <p className="mt-3 text-xs text-ink-soft">Last sign in: {when(s.lastLoginAt)}</p>

                {!locked && (
                  <div className="mt-4 flex gap-2 border-t border-mist pt-4">
                    <IconBtn label="Edit" onClick={() => setModal({ mode: 'edit', staff: s })}><Pencil size={15} /></IconBtn>
                    <IconBtn label="Reset password" onClick={() => void resetPassword(s)}><KeyRound size={15} /></IconBtn>
                    <IconBtn label={s.isActive ? 'Deactivate' : 'Reactivate'} onClick={() => void toggleActive(s)} danger={s.isActive}>
                      <Power size={15} />
                    </IconBtn>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-brand-200/60 disabled:opacity-40">Previous</button>
          <span className="num text-ink-soft">Page {data.page} of {data.totalPages}</span>
          <button disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-brand-200/60 disabled:opacity-40">Next</button>
        </div>
      )}

      {modal && (
        <StaffForm
          state={modal}
          onClose={() => setModal(null)}
          onDone={async (password, name) => {
            setModal(null);
            if (password) setSecret({ name, password });
            await load();
          }}
        />
      )}

      {secret && (
        <Modal title="Temporary password" onClose={() => setSecret(null)}>
          <p className="text-sm text-ink-soft">
            Share this with <strong>{secret.name}</strong> through a secure channel. It is shown only once, and they must change it at first sign in.
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-mist px-4 py-3">
            <code className="num select-all break-all text-lg font-semibold">{secret.password}</code>
            <button aria-label="Copy password" onClick={() => void navigator.clipboard.writeText(secret.password)}
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-white ring-1 ring-brand-200 hover:bg-brand-50">
              <Copy size={16} />
            </button>
          </div>
          <button onClick={() => setSecret(null)} className="mt-5 w-full rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700">Done</button>
        </Modal>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label}
      className={`grid size-9 place-items-center rounded-xl ring-1 ring-brand-200 transition ${danger ? 'text-coral-600 hover:bg-coral-100' : 'hover:bg-brand-50'}`}>
      {children}
    </button>
  );
}

function StaffForm({ state, onClose, onDone }: {
  state: NonNullable<ModalState>;
  onClose: () => void;
  onDone: (temporaryPassword: string | null, name: string) => Promise<void>;
}) {
  const editing = state.mode === 'edit' ? state.staff : null;
  const [name, setName] = useState(editing?.name ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [role, setRole] = useState<StaffRole>((editing?.role as StaffRole) ?? 'LOAN_OFFICER');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const cleanPhone = phone.replace(/[\s\-()]/g, '');
    try {
      if (editing) {
        await api(`/staff/${editing.id}`, {
          method: 'PATCH',
          body: { name: name.trim(), role, phone: cleanPhone || undefined },
        });
        await onDone(null, name);
      } else {
        const res = await api<{ temporaryPassword: string }>('/staff', {
          method: 'POST',
          body: { name: name.trim(), email: email.trim(), role, phone: cleanPhone || undefined },
        });
        await onDone(res.temporaryPassword, name.trim());
      }
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  const input = 'w-full rounded-2xl border-0 bg-mist px-4 py-2.5 text-sm ring-1 ring-brand-200 focus:ring-2 focus:ring-brand-500 disabled:opacity-60';

  return (
    <Modal title={editing ? 'Edit staff member' : 'Add staff member'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-2xl bg-coral-100 px-4 py-3 text-sm text-coral-600">{error}</p>}
        <label className="block text-sm font-medium">Full name
          <input required minLength={2} className={`${input} mt-1.5`} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">Company email
          <input required type="email" disabled={!!editing} className={`${input} mt-1.5`} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">Phone <span className="font-normal text-ink-soft">(optional, e.g. +265881234567)</span>
          <input className={`${input} mt-1.5`} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+265..." />
        </label>
        <label className="block text-sm font-medium">Role
          <select className={`${input} mt-1.5`} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {ASSIGNABLE.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
          </select>
        </label>
        {!editing && <p className="text-xs text-ink-soft">A temporary password is generated. The person must change it at first sign in.</p>}
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} {editing ? 'Save changes' : 'Create staff member'}
        </button>
      </form>
    </Modal>
  );
}
