export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const weekday = (d: string) => new Date(d + 'T12:00:00').getDay();
export const fmtD = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
/** Texto em reais ("2,50") -> centavos inteiros. */
export const parseCents = (v: string) => Math.round((Math.abs(parseFloat(String(v).replace(',', '.'))) || 0) * 100);
export const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',');
export const firstOfMonth = (m: string) => m + '-01';
export const lastOfMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return ymd(new Date(y, mo, 0)); };
export const parseNum = (v: string) => Math.abs(parseFloat(String(v).replace(',', '.'))) || 0;
export const inputValue = (e: Event) => (e.target as HTMLInputElement).value;
export const inputChecked = (e: Event) => (e.target as HTMLInputElement).checked;
export const monthLabel = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  const t = new Date(y, mo - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const shiftMonth = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  return ymd(new Date(y, mo - 1 + n, 1)).slice(0, 7);
};
export const shiftDay = (d: string, n: number) => {
  const dt = new Date(d + 'T12:00:00');
  dt.setDate(dt.getDate() + n);
  return ymd(dt);
};
