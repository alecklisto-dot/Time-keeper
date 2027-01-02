import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';

// 2026-01-14 es miércoles.
const MIE = '2026-01-14';
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const base = (desde = '2026-01-01') => [['Inglés', 60, TODOS], ['Gym', 60, [1, 3, 5]], ['Leer', 20, TODOS]]
  .reduce((s, [name, goal, days], i) => L.guardarActividad(s, { name, goal, days, color: i + 1, reminder: null }, desde), L.estadoInicial());
const act = (s, n) => s.activities.find((a) => a.name === n);
const reg = (s, n, k, min) => L.registrar(s, act(s, n).id, k, min, 'manual');
const a = (k, h, m = 0) => { const d = L.fecha(k); d.setHours(h, m); return d; };

test('el miércoles de referencia da 50%', () => {
  const s = reg(reg(base(), 'Inglés', MIE, 60), 'Leer', MIE, 10);
  assert.equal(L.avanceDia(s, MIE), 0.5);
});

test('el tiempo extra suma horas pero no tapa otra actividad', () => {
  const s = reg(base(), 'Inglés', MIE, 140);
  assert.equal(L.pct(L.avanceDia(s, MIE)), 42);
  assert.equal(L.minutosTotales(s, act(s, 'Inglés').id), 140);
});

test('la fecha es local también de noche y al cambiar de mes', () => {
  assert.equal(L.clave(new Date(2026, 0, 14, 23, 59)), MIE);
  assert.equal(L.mover('2026-02-28', 1), '2026-03-01');
  assert.equal(L.lunesDe('2026-01-18'), '2026-01-12');
});

test('la racha ignora días que no tocan y el día de hoy pendiente', () => {
  let s = base('2026-01-05');
  for (const k of ['2026-01-05', '2026-01-07', '2026-01-09']) s = reg(s, 'Gym', k, 60);
  assert.equal(L.racha(s, act(s, 'Gym'), '2026-01-11'), 3);
  assert.equal(L.racha(s, act(s, 'Gym'), '2026-01-12'), 3);
  assert.equal(L.racha(s, act(s, 'Gym'), '2026-01-13'), 0);
});

test('un día a medias corta la racha y completar ayer la recupera', () => {
  let s = base('2026-01-12');
  s = reg(reg(reg(s, 'Leer', '2026-01-12', 20), 'Leer', '2026-01-13', 10), 'Leer', MIE, 20);
  assert.equal(L.racha(s, act(s, 'Leer'), MIE), 1);
  s = reg(s, 'Leer', '2026-01-13', 10);
  assert.equal(L.racha(s, act(s, 'Leer'), MIE), 3);
});

test('un día sin actividades es neutro', () => {
  assert.equal(L.avanceDia(base(), '2025-12-31'), null);
});

test('cambiar meta o días no altera el pasado', () => {
  let s = reg(base('2026-01-12'), 'Inglés', '2026-01-13', 60);
  s = L.guardarActividad(s, { ...act(s, 'Inglés'), goal: 120, days: [3] }, MIE);
  assert.equal(L.metaEn(act(s, 'Inglés'), '2026-01-13'), 60);
  assert.equal(L.metaEn(act(s, 'Inglés'), MIE), 120);
  assert.equal(L.metaEn(act(s, 'Inglés'), '2026-01-15'), 0);
  assert.equal(L.racha(s, act(s, 'Inglés'), MIE), 1);
  s = L.guardarActividad(s, { ...act(s, 'Inglés'), goal: 90, days: [3] }, MIE);
  assert.equal(act(s, 'Inglés').versions.length, 2);
});

test('archivar conserva historial y la pausa no rompe la racha', () => {
  let s = reg(base('2026-01-12'), 'Leer', '2026-01-12', 20);
  s = L.archivar(s, act(s, 'Leer'), '2026-01-13');
  assert.ok(L.archivada(act(s, 'Leer'), '2026-01-13'));
  assert.equal(L.minutos(s, act(s, 'Leer').id, '2026-01-12'), 20);
  s = L.guardarActividad(s, { ...act(s, 'Leer'), goal: 20, days: [0, 1, 2, 3, 4, 5, 6] }, '2026-01-20');
  assert.equal(L.racha(s, act(s, 'Leer'), '2026-01-20'), 1);
});

test('borrar quita la actividad con su historial y deja lo demás', () => {
  let s = reg(reg(base(), 'Inglés', MIE, 60), 'Leer', MIE, 20);
  s = L.borrarActividad(s, act(s, 'Inglés').id);
  assert.deepEqual([s.activities.map((x) => x.name), s.entries.length], [['Gym', 'Leer'], 1]);
  assert.equal(L.avanceDia(s, MIE), 0.25);
  assert.ok(L.esValido(s));
});

test('solo hoy y ayer son editables', () => {
  assert.deepEqual([MIE, '2026-01-13', '2026-01-12', '2026-01-15'].map((k) => L.editable(k, MIE)), [true, true, false, false]);
});

test('marcar añade lo que falta y desmarcar quita solo eso', () => {
  let s = reg(base(), 'Inglés', MIE, 20);
  s = L.marcar(s, act(s, 'Inglés'), MIE);
  assert.equal(L.minutos(s, act(s, 'Inglés').id, MIE), 60);
  s = L.desmarcar(s, act(s, 'Inglés'), MIE);
  assert.equal(L.minutos(s, act(s, 'Inglés').id, MIE), 20);
});

test('la semana solo cuenta hasta hoy', () => {
  const s = reg(base(), 'Inglés', '2026-01-12', 60);
  assert.equal(L.avanceSemana(s, '2026-01-13', act(s, 'Inglés').id), 0.5);
});

test('el cronómetro guarda en el día en que empezó', () => {
  let s = base();
  s = L.iniciar(s, act(s, 'Inglés'), a(MIE, 23, 30));
  s = L.detener(s, a('2026-01-15', 0, 50));
  assert.equal(s.timer, null);
  assert.deepEqual([s.entries[0].date, s.entries[0].min], [MIE, 80]);
});

test('marcar con el cronómetro andando no cuenta doble', () => {
  for (const [corridos, total] of [[62, 62], [20, 60], [0, 60]]) {
    let s = base();
    s = L.iniciar(s, act(s, 'Inglés'), a(MIE, 10));
    s = L.marcarCorriendo(s, act(s, 'Inglés'), a(MIE, 10 + Math.floor(corridos / 60), corridos % 60));
    assert.equal(s.timer, null);
    assert.equal(L.minutosTotales(s, act(s, 'Inglés').id), total);
  }
});

test('se considera olvidado al doble de la meta', () => {
  let s = base();
  s = L.iniciar(s, act(s, 'Leer'), a(MIE, 10));
  assert.equal(L.olvidado(s.timer, a(MIE, 10, 39)), false);
  assert.equal(L.olvidado(s.timer, a(MIE, 10, 40)), true);
});

test('los avisos del cronómetro descuentan lo ya hecho', () => {
  let s = reg(base(), 'Inglés', MIE, 40);
  s = L.iniciar(s, act(s, 'Inglés'), a(MIE, 10));
  assert.deepEqual(L.planAvisos(s, a(MIE, 10)).map((x) => x.at.getTime()), [a(MIE, 10, 20), a(MIE, 12)].map(Number));
});

test('el recordatorio suena solo si toca, falta y no ha pasado', () => {
  let s = base();
  s = L.guardarActividad(s, { ...act(s, 'Gym'), reminder: '18:00', goal: 60, days: [1, 3, 5] }, '2026-01-01');
  const dias = () => L.planAvisos(s, a(MIE, 9)).map((x) => L.clave(x.at));
  assert.deepEqual(dias().slice(0, 2), [MIE, '2026-01-16']);
  assert.equal(L.clave(L.planAvisos(s, a(MIE, 19))[0].at), '2026-01-16');
  s = reg(s, 'Gym', MIE, 60);
  assert.equal(dias()[0], '2026-01-16');
});

test('solo avisa de versiones más nuevas', () => {
  assert.ok(L.esMasNueva('v1.0.10', '1.0.9'));
  assert.ok(L.esMasNueva('v1.1.0', '1.0.9'));
  assert.ok(!L.esMasNueva('v1.0.9', '1.0.9'));
  assert.ok(!L.esMasNueva('v1.0.2', '1.0.10'));
});

test('de fábrica no trae actividades', () => {
  const s = L.estadoInicial();
  assert.ok(L.esValido(s));
  assert.equal(L.avanceDia(s, MIE), null);
  assert.equal(L.avanceSemana(s, MIE), null);
});

test('el respaldo se valida', () => {
  const s = reg(base(), 'Leer', MIE, 5);
  assert.ok(L.esValido(JSON.parse(JSON.stringify(s))));
  assert.ok(!L.esValido(null));
  assert.ok(!L.esValido({ activities: [] }));
  assert.ok(!L.esValido({ ...s, entries: [{ ...s.entries[0], act: 'otra' }] }));
  assert.ok(!L.esValido({ ...s, entries: [{ ...s.entries[0], date: '2026-02-31' }] }));
  assert.ok(!L.esValido({ ...s, activities: [{ ...s.activities[0], versions: [] }] }));
  assert.throws(() => reg(base(), 'Leer', MIE, 0));
});

test('el resumen trae lo que toca cada día, con la racha hasta ahí', () => {
  let s = base();
  for (const k of ['2026-01-12', '2026-01-13']) s = reg(s, 'Inglés', k, 60);
  const dias = L.resumenDias(s, a(MIE, 8));
  assert.equal(Object.keys(dias).length, 14);
  assert.deepEqual(dias[MIE], [
    { nombre: 'Inglés', color: 1, meta: 60, hecho: 0, racha: 2 }, { nombre: 'Gym', color: 2, meta: 60, hecho: 0, racha: 0 }, { nombre: 'Leer', color: 3, meta: 20, hecho: 0, racha: 0 }]);
  assert.deepEqual(dias['2026-01-15'].map((f) => [f.nombre, f.racha]), [['Inglés', 0], ['Leer', 0]], 'si el miércoles no se hace, el jueves ya no hay racha');
});

// ---------- Tareas ----------
// El domingo 2026-01-11 empieza la hoja de MIE.
const DOM = '2026-01-11';
const conCodigo = () => {
  const s = L.guardarGrupo(L.estadoInicial(), { name: 'Universidad', color: 1 });
  return L.guardarCodigo(s, { group: s.groups[0].id, code: 'Mate', name: 'Matemáticas' });
};
const nueva = (s, text, o = {}, k = MIE) => L.guardarTarea(s, { text, code: s.codes[0]?.id ?? null, due: null, mark: null, parts: [], ...o }, k);
const tarea = (s, text) => s.tasks.find((t) => t.text === text);
const hoja = (s, dom, hoy = MIE) => L.hojaSemana(s, dom, hoy).map(({ t, hecha, migrada }) => [t.text, hecha, migrada]);

test('la hoja va de domingo a sábado', () => {
  assert.deepEqual([DOM, MIE, '2026-01-17', '2026-01-18'].map(L.domingoDe), [DOM, DOM, DOM, '2026-01-18']);
});

test('lo pendiente pasa solo de semana y la hoja vieja no cambia al terminarlo', () => {
  let s = nueva(conCodigo(), 'Parcial', {}, '2026-01-06');
  assert.deepEqual(hoja(s, '2026-01-04'), [['Parcial', false, true]]);
  assert.deepEqual(hoja(s, DOM), [['Parcial', false, true]]);
  assert.deepEqual(hoja(s, '2025-12-28'), []);
  assert.deepEqual(hoja(s, '2026-01-18'), []);
  s = L.alternarTarea(s, s.tasks[0].id, MIE);
  assert.deepEqual(hoja(s, '2026-01-04'), [['Parcial', false, true]]);
  assert.deepEqual(hoja(s, DOM), [['Parcial', true, true]]);
  assert.deepEqual(hoja(s, '2026-01-18', '2026-01-20'), []);
});

test('partes y tarea se tachan juntas, y deshacer respeta lo ya hecho', () => {
  let s = nueva(conCodigo(), 'Talleres', { parts: ['Seis', 'Siete', 'Ocho'] });
  const { id, parts: [a1, b1, c1] } = s.tasks[0];
  const hechas = () => [!!s.tasks[0].done, ...s.tasks[0].parts.map((p) => !!p.done)];
  s = L.alternarParte(s, id, a1.id, MIE);
  s = L.alternarTarea(s, id, MIE);
  assert.deepEqual(hechas(), [true, true, true, true]);
  s = L.alternarTarea(s, id, MIE);
  assert.deepEqual(hechas(), [false, true, false, false]);
  s = L.alternarParte(L.alternarParte(s, id, b1.id, MIE), id, c1.id, MIE);
  assert.deepEqual(hechas(), [true, true, true, true]);
  assert.deepEqual([L.alternarTarea(s, id, MIE)].map((x) => x.tasks[0].parts.map((p) => !!p.done)), [[true, true, false]]);
  s = L.alternarParte(s, id, a1.id, MIE);
  assert.deepEqual(hechas(), [false, false, true, true]);
});

test('editar conserva las partes hechas y reabre si se agrega otra', () => {
  let s = nueva(conCodigo(), 'Taller', { parts: ['Programar', 'Pasar'] });
  const t = s.tasks[0];
  s = L.alternarTarea(s, t.id, MIE);
  s = L.guardarTarea(s, { ...t, parts: ['Programar en Excel', 'Pasar'] }, MIE);
  assert.ok(s.tasks[0].done && s.tasks[0].parts.every((p) => p.done));
  s = L.guardarTarea(s, { ...t, parts: ['Pasar', 'Programar en Excel', 'Entregar'] }, MIE);
  assert.deepEqual([s.tasks[0].done, ...s.tasks[0].parts.map((p) => !!p.done)], [null, true, true, false]);
});

test('Hoy muestra lo urgente, lo vencido y lo que vence en 3 días', () => {
  let s = conCodigo();
  for (const [n, o] of [['sin fecha', {}], ['lejos', { due: '2026-01-18' }], ['cerca', { due: '2026-01-17' }], ['vencida', { due: '2026-01-02' }],
    ['urgente', { mark: 'urgente' }], ['espera', { mark: 'espera', due: MIE }]]) s = nueva(s, n, o);
  assert.deepEqual(L.tareasHoy(s, MIE).map((t) => t.text), ['vencida', 'cerca', 'urgente']);
  s = L.alternarTarea(s, tarea(s, 'cerca').id, MIE);
  assert.deepEqual(L.tareasHoy(s, MIE).map((t) => t.text), ['vencida', 'cerca', 'urgente'], 'lo hecho hoy se puede deshacer');
  const r = L.resumenTareas(s, a(MIE, 6));
  assert.deepEqual(r[MIE], [{ nombre: 'vencida [Mate]', vence: '2026-01-02', urgente: false }, { nombre: 'urgente [Mate]', vence: null, urgente: true }]);
  assert.equal(r['2026-01-15'].length, 3);
});

test('las entregas avisan 3 días y 1 día antes, juntas', () => {
  let s = conCodigo();
  for (const [n, o] of [['A', { due: '2026-01-18' }], ['B', { due: '2026-01-16' }], ['C', { due: '2026-01-18', mark: 'espera' }]]) s = nueva(s, n, o);
  const plan = (h) => L.planAvisos(s, a(MIE, h)).map((x) => [L.clave(x.at), x.at.getHours(), x.title, x.body]);
  assert.deepEqual(plan(9), [['2026-01-15', 19, 'Entregas para mañana', 'B [Mate]. En 3 días: A [Mate]'], ['2026-01-17', 19, 'Entregas para mañana', 'A [Mate]']]);
  s = L.alternarTarea(s, tarea(s, 'B').id, MIE);
  assert.deepEqual(plan(9)[0].slice(2), ['Entregas en 3 días', 'A [Mate]']);
});

test('no se borra un código ni un grupo en uso', () => {
  let s = nueva(conCodigo(), 'X');
  const [c, g] = [s.codes[0].id, s.groups[0].id];
  assert.equal(L.borrarCodigo(s, c).codes.length, 1);
  assert.equal(L.borrarGrupo(s, g).groups.length, 1);
  s = L.borrarGrupo(L.borrarCodigo(L.borrarTarea(s, s.tasks[0].id), c), g);
  assert.deepEqual([s.tasks, s.codes, s.groups], [[], [], []]);
});

test('los datos de antes de las tareas siguen sirviendo', () => {
  const { activities, entries, timer } = reg(base(), 'Leer', MIE, 5);
  assert.ok(L.esValido({ activities, entries, timer }));
  assert.deepEqual(L.completar({ activities, entries, timer }).tasks, []);
  const s = nueva(conCodigo(), 'X', { parts: ['a'], due: MIE });
  assert.ok(L.esValido(JSON.parse(JSON.stringify(L.alternarTarea(s, s.tasks[0].id, MIE)))));
  assert.ok(!L.esValido({ ...s, codes: [] }));
  assert.ok(!L.esValido({ ...s, tasks: [{ ...s.tasks[0], due: '2026-02-31' }] }));
  assert.ok(!L.esValido({ ...s, taskHour: '25:00' }));
});

test('Nano: manda el cronómetro, luego lo que vence y al final el día', () => {
  const caso = (s) => L.casoNano(s, MIE);
  assert.equal(caso(L.estadoInicial()), 'inicio');
  assert.equal(caso(base()), 'serena');
  const lleno = ['Inglés', 'Gym', 'Leer'].reduce((s, n) => L.marcar(s, act(s, n), MIE), base());
  assert.equal(caso(lleno), 'sonrisa');
  const con = (o) => nueva({ ...conCodigo(), activities: lleno.activities, entries: lleno.entries }, 'X', o);
  for (const o of [{ mark: 'urgente' }, { due: '2026-01-02' }, { due: '2026-01-15' }]) assert.equal(caso(con(o)), 'alerta');
  for (const o of [{ due: '2026-01-16' }, { mark: 'espera', due: MIE }]) assert.equal(caso(con(o)), 'sonrisa');
  const s = con({ due: MIE });
  assert.equal(caso(L.iniciar(s, act(s, 'Leer'), a(MIE, 9))), 'cronometro');
  const libre = L.guardarActividad(con({ due: MIE }), { name: 'Domingo', goal: 5, days: [0], color: 1, reminder: null }, MIE);
  const soloDomingo = { ...libre, entries: [], activities: libre.activities.slice(-1) };
  assert.equal(caso({ ...soloDomingo, tasks: [] }), 'apenada');
  assert.equal(caso(L.alternarTarea(soloDomingo, soloDomingo.tasks[0].id, MIE)), 'sonrisa');
});
