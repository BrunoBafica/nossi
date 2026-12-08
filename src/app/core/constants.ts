import { Activity, AppState, Kid, RoutineItem } from './models';

export const DN = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const COLORS = ['#e5484d', '#3e63dd', '#30a46c', '#f5a623', '#8e4ec6', '#12a594'];

const TPL: [string, string][] = [
  ['07:00', 'Acordar / tomar café / escovar os dentes'], ['07:30', 'Arrumar a cama'],
  ['08:00', 'Passear com os cachorros'], ['09:00', 'Organizar a bagunça da casa'],
  ['10:00', 'Varrer a casa'], ['11:00', 'Lavar / enxugar / guardar louça'],
  ['12:00', 'Tomar banho'], ['12:30', 'Vestir uniforme / almoçar'], ['12:50', 'Escola'],
  ['17:40', 'Aula de reforço / inglês'], ['19:40', 'Jantar / momento família'],
  ['20:00', 'Tomar banho / escovar os dentes'], ['21:30', 'Apagar as luzes e dormir'],
];

export const uid = () => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
};
export const templateRoutine = (): RoutineItem[] => TPL.map(([h, n]) => ({ id: uid(), h, n, d: [1, 2, 3, 4, 5] }));
export const newKid = (n: string, index: number, withTemplate: boolean): Kid =>
  ({ id: uid(), n, c: COLORS[index % COLORS.length], r: withTemplate ? templateRoutine() : [], o: Date.now() });

const DEFAULT_ACTS: Activity[] = [
  { id: 'a1', n: 'Ajudou sem precisar pedir', v: 200, t: 'p' },
  { id: 'a2', n: 'Tarefa extra bem feita', v: 300, t: 'p' },
  { id: 'a3', n: 'Boa nota / elogio da escola', v: 500, t: 'p' },
  { id: 'a4', n: 'Desobedeceu', v: 200, t: 'x' },
  { id: 'a5', n: 'Brigou com irmão(ã)', v: 200, t: 'x' },
  { id: 'a6', n: 'Esqueceu tarefa da rotina', v: 100, t: 'x' },
];
export const initialState = (): AppState => ({ kids: [], acts: structuredClone(DEFAULT_ACTS), bonus: 0, log: {}, closings: {}, payments: [], separations: [] });
