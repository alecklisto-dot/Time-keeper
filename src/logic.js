// Reglas de la app, sin pantalla ni Android. Todas las funciones devuelven estado nuevo.
export const DIAS_AVISO = 14;

const p2 = (n) => String(n).padStart(2, '0');
// Fecha local: toISOString() daría el día siguiente por la noche en América.
export const clave = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fecha = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const mover = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
export const lunesDe = (k) => mover(k, -((fecha(k).getDay() + 6) % 7));

const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const estadoInicial = () => ({ activities: [], entries: [], timer: null });

export const version = (a, k) => a.versions.findLast((v) => v.from <= k);
export const metaEn = (a, k) => { const v = version(a, k); return v?.days.includes(fecha(k).getDay()) ? v.goal : 0; };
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
  for (let k = hoy; k >= a.versions[0].from; k = mover(k, -1)) {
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
export function esValido(s) {
  if (!Array.isArray(s?.activities) || !Array.isArray(s.entries)) return false;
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
