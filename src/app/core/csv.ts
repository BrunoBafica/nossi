import { Kid, MonthSummary } from './models';
import { DS } from './constants';
import { weekday } from './date-utils';

/** Recebe centavos. */
const num = (v: number) => (v / 100).toFixed(2).replace('.', ',');
const dmy = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** CSV compatível com Excel pt-BR (separador ';', decimal ','). */
export function buildCsv(kid: Kid, m: MonthSummary): string {
  const head = 'Data;Dia;Rotina feita;Rotina planejada;Ganhos;Descontos';
  const lines = m.rows.map((r) => [dmy(r.d), DS[weekday(r.d)], r.done, r.pl, num(r.e), num(r.p)].join(';'));
  const total = ['TOTAL', '', m.D, m.P, num(m.E), num(m.X)].join(';');
  const extra = [`Bônus por dias 100%;;;;${num(m.B)};`, `Saldo do mês;;;;${num(m.net)};`];
  return '\uFEFF' + [`Filho;${kid.n}`, head, ...lines, total, ...extra].join('\r\n');
}

export function downloadText(name: string, content: string, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
