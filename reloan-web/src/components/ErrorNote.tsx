export default function ErrorNote({ text, tone = 'error' }: { text: string | null; tone?: 'error' | 'success' }) {
  if (!text) return null;
  return (
    <p role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-2xl px-4 py-3 text-sm ${tone === 'error' ? 'bg-coral-100 text-coral-600' : 'bg-emerald-100 text-emerald-800'}`}>
      {text}
    </p>
  );
}
