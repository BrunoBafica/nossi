export const dt = (t: number | null) => (t ? new Date(t).toLocaleDateString('pt-BR') : '—');
export const dtt = (t: number | null) => (t ? new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export function ago(t: number | null, now: number): string {
  if (!t) return 'nunca';
  const d = Math.floor((now - t) / 86400000);
  if (d <= 0) return 'hoje';
  if (d === 1) return 'ontem';
  if (d < 30) return `há ${d} dias`;
  if (d < 365) return `há ${Math.floor(d / 30)} mes${d < 60 ? '' : 'es'}`;
  return `há ${Math.floor(d / 365)} ano(s)`;
}
export const delta = (cur: number, prev: number) => (prev === 0 ? (cur ? '+' + cur : '0') : (cur >= prev ? '+' : '') + Math.round(((cur - prev) / prev) * 100) + '%');
