export default function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 text-sm">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-brand-200/60 disabled:opacity-40">Previous</button>
      <span className="num text-ink-soft">Page {page} of {totalPages}</span>
      <button disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-brand-200/60 disabled:opacity-40">Next</button>
    </div>
  );
}
