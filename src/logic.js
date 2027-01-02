// Reglas de la app, sin pantalla ni Android. Todas las funciones devuelven estado nuevo.
export const DIAS_AVISO = 14;

const p2 = (n) => String(n).padStart(2, '0');
// Fecha local: toISOString() daría el día siguiente por la noche en América.
export const clave = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fecha = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const mover = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
// Las rachas recorren años día por día: cada fecha se calcula una sola vez.
const dias = new Map();
function dia(k) {
  if (!dias.has(k)) dias.set(k, { semana: fecha(k).getDay(), ayer: mover(k, -1) });
  return dias.get(k);
}
export const lunesDe = (k) => mover(k, -((fecha(k).getDay() + 6) % 7));

const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const estadoInicial = () => ({ activities: [], entries: [], timer: null, groups: [], codes: [], tasks: [], taskHour: '19:00' });
// Los datos y respaldos de antes de las tareas no traen esos campos.
export const completar = (s) => ({ ...estadoInicial(), ...s });

export const version = (a, k) => a.versions.findLast((v) => v.from <= k);
export const metaEn = (a, k) => { const v = version(a, k); return v?.days.includes(dia(k).semana) ? v.goal : 0; };
export const archivada = (a, hoy) => !version(a, hoy)?.days.length;
export const editable = (k, hoy) => k === hoy || k === mover(hoy, -1);

const cache = new WeakMap();
function sumas(entries) {
  if (!cache.has(entries)) {
    const m = new Map();
    for (const e of entries) m.set(`${e.date}|${e.act}`, (m.get(`${e.date}|${e.act}`) ?? 0) + e.min);
    cache.set(entries, m);
  }
  return cache.get(entries);
}
export const minutos = (s, act, k) => sumas(s.entries).get(`${k}|${act}`) ?? 0;

export const detalleDia = (s, k) => s.activities
  .map((a) => ({ a, meta: metaEn(a, k), hecho: minutos(s, a.id, k) }))
  .filter((f) => f.meta || f.hecho);

// null = no tocaba nada, que no es lo mismo que 0%.
function razon(filas) {
  const meta = filas.reduce((t, f) => t + f.meta, 0);
  return meta ? filas.reduce((t, f) => t + Math.min(f.hecho, f.meta), 0) / meta : null;
}
export const avanceDia = (s, k) => razon(detalleDia(s, k));
// Redondear hacia abajo: 99.6% no es un día cumplido.
export const pct = (r) => Math.floor(r * 100 + 1e-9);

export const diasSemana = (hoy) => Array.from({ length: 7 }, (_, i) => mover(lunesDe(hoy), i));
export function avanceSemana(s, hoy, act) {
  const filas = diasSemana(hoy).filter((k) => k <= hoy).flatMap((k) => detalleDia(s, k));
  return razon(act ? filas.filter((f) => f.a.id === act) : filas);
}

export function racha(s, a, hoy) {
  let n = 0;
  for (let k = hoy; k >= a.versions[0].from; k = dia(k).ayer) {
    const meta = metaEn(a, k);
    if (!meta) continue;
    if (minutos(s, a.id, k) >= meta) n++;
    else if (k !== hoy) break;
  }
  return n;
}
export const minutosTotales = (s, act) => s.entries.reduce((t, e) => t + (e.act === act ? e.min : 0), 0);

export function registrar(s, act, date, min, type) {
  if (!(Number.isInteger(min) && min >= 1 && min <= 1440)) throw new Error('Escribe entre 1 y 1440 minutos.');
  return { ...s, entries: [...s.entries, { id: nuevoId(), act, date, min, type }] };
}
export const borrarRegistro = (s, id) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) });

export function marcar(s, a, k) {
  const falta = metaEn(a, k) - minutos(s, a.id, k);
  return falta > 0 ? registrar(s, a.id, k, falta, 'quick') : s;
}
// Solo quita la marca rápida: el tiempo de cronómetro o a mano se conserva.
export const desmarcar = (s, a, k) => ({
  ...s, entries: s.entries.filter((e) => !(e.act === a.id && e.date === k && e.type === 'quick')),
});

export function guardarActividad(s, { id, name, color, reminder, goal, days }, hoy) {
  if (!id) return { ...s, activities: [...s.activities, { id: nuevoId(), name, color, reminder, versions: [{ from: hoy, goal, days }] }] };
  return {
    ...s,
    activities: s.activities.map((a) => a.id !== id ? a : {
      ...a, name, color, reminder, versions: [...a.versions.filter((v) => v.from !== hoy), { from: hoy, goal, days }],
    }),
  };
}
// Archivar = versión sin días. El pasado queda igual y la pausa no cuenta como falla.
export const archivar = (s, a, hoy) => guardarActividad(s, { ...a, goal: version(a, hoy).goal, days: [] }, hoy);

// A diferencia de archivar, se lleva todo su historial.
export const borrarActividad = (s, id) => ({
  ...s, activities: s.activities.filter((a) => a.id !== id), entries: s.entries.filter((e) => e.act !== id),
});

// La sesión pertenece al día en que empezó, aunque cruce la medianoche.
export const iniciar = (s, a, ahora) => ({
  ...s, timer: { act: a.id, start: ahora.getTime(), date: clave(ahora), goal: metaEn(a, clave(ahora)) },
});
export const transcurrido = (t, ahora) => Math.max(0, ahora.getTime() - t.start);
export const olvidado = (t, ahora) => transcurrido(t, ahora) >= t.goal * 2 * 60000;
export function detener(s, ahora) {
  const { act, date } = s.timer;
  const min = Math.floor(transcurrido(s.timer, ahora) / 60000);
  const libre = { ...s, timer: null };
  return min ? registrar(libre, act, date, min, 'timer') : libre;
}

// Marcar con el cronómetro andando lo detiene; si no, la sesión se contaría dos veces.
export function marcarCorriendo(s, a, ahora) {
  const { date } = s.timer;
  return marcar(detener(s, ahora), a, date);
}

// ---------- Tareas ----------
// La hoja va de domingo a sábado. Nada se copia al cambiar de semana: una tarea sale en cada hoja desde que se crea hasta que se hace.
export const domingoDe = (k) => mover(k, -fecha(k).getDay());
const RANGO = { urgente: 0, espera: 2 };
const porUrgencia = (a, b) => (RANGO[a.mark] ?? 1) - (RANGO[b.mark] ?? 1) || (a.due ?? '9').localeCompare(b.due ?? '9');

export function hojaSemana(s, dom, hoy) {
  const fin = mover(dom, 6);
  return s.tasks
    .filter((t) => t.created <= fin && (t.done ? t.done >= dom : dom <= hoy))
    .sort(porUrgencia)
    .map((t) => {
      const hecha = !!t.done && t.done <= fin;
      return { t, hecha, migrada: t.created < dom || (!hecha && fin < hoy), partes: t.parts.map((p) => ({ p, hecha: !!p.done && p.done <= fin })) };
    });
}

// Lo que aprieta: urgentes, vencidas y lo que vence en 3 días. Lo hecho hoy se queda a la vista, tachado.
export const tareasHoy = (s, k) => s.tasks
  .filter((t) => t.mark !== 'espera' && (!t.done || t.done === k) && (t.mark === 'urgente' || (t.due && t.due <= mover(k, 3))))
  .sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));

// Qué dice Nano en Hoy. Manda el cronómetro, luego lo que vence y al final el día.
export function casoNano(s, k) {
  if (s.timer) return 'cronometro';
  const tareas = tareasHoy(s, k);
  if (tareas.some((t) => !t.done && (t.mark === 'urgente' || t.due <= mover(k, 1)))) return 'alerta';
  const r = avanceDia(s, k);
  if (r === 1 || (r === null && tareas.length && tareas.every((t) => t.done))) return 'sonrisa';
  if (r !== null) return 'serena';
  return s.activities.length ? 'apenada' : 'inicio';
}

const cambiarTarea = (s, id, f) => ({ ...s, tasks: s.tasks.map((t) => t.id === id ? f(t) : t) });

// closed señala las partes que se tacharon al cerrar la tarea: deshacer solo devuelve esas.
export const alternarTarea = (s, id, k) => cambiarTarea(s, id, (t) => t.done
  ? { ...t, done: null, parts: t.parts.map((p) => p.closed ? { id: p.id, text: p.text, done: null } : p) }
  : { ...t, done: k, parts: t.parts.map((p) => p.done ? p : { ...p, done: k, closed: true }) });

export const alternarParte = (s, id, parte, k) => cambiarTarea(s, id, (t) => {
  const parts = t.parts.map(({ id: pid, text, done }) => ({ id: pid, text, done: pid === parte ? (done ? null : k) : done }));
  if (!parts.every((p) => p.done)) return { ...t, done: null, parts };
  return { ...t, done: k, parts: parts.map((p) => p.id === parte ? { ...p, closed: true } : p) };
});

export function guardarTarea(s, { id, text, code, due, mark, parts }, hoy) {
  const vieja = s.tasks.find((t) => t.id === id);
  const antes = [...(vieja?.parts ?? [])];
  const mismas = antes.length === parts.length;
  const nuevas = parts.map((texto, i) => {
    const igual = antes.find((p) => p?.text === texto);
    if (igual) antes[antes.indexOf(igual)] = null;
    return igual ?? (mismas && !parts.includes(vieja.parts[i].text) ? { ...vieja.parts[i], text: texto } : { id: nuevoId(), text: texto, done: null });
  });
  const done = !nuevas.length ? vieja?.done ?? null : nuevas.every((p) => p.done) ? vieja?.done ?? hoy : null;
  const t = { id: id ?? nuevoId(), text, code, due, mark, created: vieja?.created ?? hoy, done, parts: nuevas };
  return { ...s, tasks: vieja ? s.tasks.map((x) => x.id === id ? t : x) : [...s.tasks, t] };
}
export const borrarTarea = (s, id) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) });

const guardarEn = (lista, x) => lista.some((y) => y.id === x.id) ? lista.map((y) => y.id === x.id ? x : y) : [...lista, x];
export const guardarGrupo = (s, { id = nuevoId(), name, color }) => ({ ...s, groups: guardarEn(s.groups, { id, name, color }) });
export const guardarCodigo = (s, { id = nuevoId(), group, code, name, archived = false }) => ({ ...s, codes: guardarEn(s.codes, { id, group, code, name, archived }) });
// Solo se borra lo que está vacío; lo demás se archiva para no perder el historial.
export const borrarCodigo = (s, id) => s.tasks.some((t) => t.code === id) ? s : { ...s, codes: s.codes.filter((c) => c.id !== id) };
export const borrarGrupo = (s, id) => s.codes.some((c) => c.group === id) ? s : { ...s, groups: s.groups.filter((g) => g.id !== id) };

export const etiqueta = (s, t) => { const c = s.codes.find((x) => x.id === t.code); return c ? `${t.text} [${c.code}]` : t.text; };

// Un solo aviso por día, aunque venzan varias.
function avisosEntregas(s) {
  const dias = {};
  for (const t of s.tasks) {
    if (!t.due || t.done || t.mark === 'espera') continue;
    for (const n of [1, 3]) ((dias[mover(t.due, -n)] ??= {})[n] ??= []).push(etiqueta(s, t));
  }
  const [h, m] = s.taskHour.split(':').map(Number);
  return Object.entries(dias).map(([k, { 1: uno, 3: tres }]) => {
    const at = fecha(k);
    at.setHours(h, m);
    return { at, title: uno ? 'Entregas para mañana' : 'Entregas en 3 días', body: [uno?.join(', '), tres && (uno ? `En 3 días: ${tres.join(', ')}` : tres.join(', '))].filter(Boolean).join('. ') };
  });
}

// Para Resumen diario: lo mismo que muestra Hoy, sin lo ya hecho.
export const resumenTareas = (s, ahora) => Object.fromEntries(Array.from({ length: DIAS_AVISO }, (_, i) => mover(clave(ahora), i)).map((k) => [k, tareasHoy(s, k)
  .filter((t) => !t.done).map((t) => ({ nombre: etiqueta(s, t), vence: t.due, urgente: t.mark === 'urgente' }))]));

export function planAvisos(s, ahora) {
  const hoy = clave(ahora);
  const avisos = [];
  const t = s.timer;
  if (t) {
    const nombre = s.activities.find((a) => a.id === t.act).name;
    const falta = t.goal - minutos(s, t.act, t.date);
    if (falta > 0) avisos.push({ at: new Date(t.start + falta * 60000), title: `${nombre}: meta cumplida`, body: 'El cronómetro sigue hasta que lo detengas.' });
    avisos.push({ at: new Date(t.start + t.goal * 2 * 60000), title: `${nombre}: el cronómetro se detuvo`, body: 'Llegó al doble de tu meta. Abre la app y anota cuánto hiciste.' });
  }
  for (const a of s.activities) {
    if (!a.reminder) continue;
    const [h, m] = a.reminder.split(':').map(Number);
    for (let i = 0; i < DIAS_AVISO; i++) {
      const k = mover(hoy, i);
      const falta = metaEn(a, k) - minutos(s, a.id, k);
      if (falta <= 0 || (t?.act === a.id && t.date === k)) continue;
      const at = fecha(k);
      at.setHours(h, m);
      avisos.push({ at, title: a.name, body: `Te faltan ${falta} min de hoy.` });
    }
  }
  avisos.push(...avisosEntregas(s));
  // Android admite 500 alarmas por app.
  return avisos.filter((x) => x.at > ahora).sort((x, y) => x.at - y.at).slice(0, 400).map((x, i) => ({ id: i + 1, ...x }));
}

// Para la app Resumen diario: lo que toca cada día que viene, tal como está ahora.
export function resumenDias(s, ahora) {
  const hoy = clave(ahora);
  return Object.fromEntries(Array.from({ length: DIAS_AVISO }, (_, i) => mover(hoy, i)).map((k) => [k, detalleDia(s, k)
    .filter((f) => f.meta).map(({ a, meta, hecho }) => ({ nombre: a.name, color: a.color, meta, hecho, racha: racha(s, a, k) }))]));
}

const esClave = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && clave(fecha(k)) === k;
const esEntero = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const esTexto = (t) => typeof t === 'string' && t.length > 0;
const unicos = (xs) => Array.isArray(xs) && xs.every((x) => esTexto(x?.id)) && new Set(xs.map((x) => x.id)).size === xs.length;
const esHora = (h) => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
const esClaveONada = (k) => k === null || esClave(k);
function tareasValidas({ groups, codes, tasks, taskHour }) {
  if (![groups, codes, tasks].every(unicos) || !esHora(taskHour)) return false;
  const grupos = new Set(groups.map((g) => g.id));
  const codigos = new Set(codes.map((c) => c.id));
  return groups.every((g) => esTexto(g.name) && esEntero(g.color, 1, 8))
    && codes.every((c) => grupos.has(c.group) && esTexto(c.code) && esTexto(c.name) && typeof c.archived === 'boolean')
    && tasks.every((t) => esTexto(t.text) && (t.code === null || codigos.has(t.code)) && [null, 'urgente', 'espera'].includes(t.mark)
      && esClave(t.created) && esClaveONada(t.due) && esClaveONada(t.done)
      && unicos(t.parts) && t.parts.every((p) => esTexto(p.text) && esClaveONada(p.done)));
}
export function esValido(s) {
  if (!Array.isArray(s?.activities) || !Array.isArray(s.entries)) return false;
  if (!tareasValidas(completar(s))) return false;
  const ids = new Set(s.activities.map((a) => a?.id));
  return ids.size === s.activities.length
    && s.activities.every((a) => esTexto(a?.id) && esTexto(a.name) && esEntero(a.color, 1, 8)
      && (a.reminder === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(a.reminder))
      && Array.isArray(a.versions) && a.versions.length > 0
      && a.versions.every((v, i) => esClave(v?.from) && (!i || a.versions[i - 1].from < v.from)
        && esEntero(v.goal, 1, 1440) && Array.isArray(v.days) && v.days.every((d) => esEntero(d, 0, 6))))
    && s.entries.every((e) => esTexto(e?.id) && ids.has(e.act) && esClave(e.date) && esEntero(e.min, 1, 1440)
      && ['quick', 'timer', 'manual'].includes(e.type))
    && (s.timer === null || (ids.has(s.timer?.act) && Number.isFinite(s.timer.start) && esClave(s.timer.date) && esEntero(s.timer.goal, 1, 1440)));
}

// Compara por número: 1.0.10 va después de 1.0.9.
export function esMasNueva(etiqueta, actual) {
  const [a, b] = [etiqueta, actual].map((v) => v.replace(/^v/, '').split('.').map(Number));
  const i = a.findIndex((n, j) => n !== b[j]);
  return i >= 0 && a[i] > b[i];
}
