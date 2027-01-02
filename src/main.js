import '@fontsource-variable/onest/wght.css';
import './style.css';
import { App } from '@capacitor/app';
import * as L from './logic.js';
import * as D from './device.js';
import * as S from './sonidos.js';

const $ = (sel) => document.querySelector(sel);
const vista = $('#vista');
const hoja = $('#hoja');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ahora = () => new Date();
const hoyK = () => L.clave(ahora());
const DIAS = [[1, 'L', 'lunes'], [2, 'M', 'martes'], [3, 'X', 'miércoles'], [4, 'J', 'jueves'], [5, 'V', 'viernes'], [6, 'S', 'sábado'], [0, 'D', 'domingo']];
const formato = (k, o) => { const t = L.fecha(k).toLocaleDateString('es-MX', o); return t[0].toUpperCase() + t.slice(1); };
const largo = (k) => formato(k, { weekday: 'long', day: 'numeric', month: 'long' });
const horas = (min) => min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
const reloj = (ms) => {
  const s = Math.floor(ms / 1000);
  const dos = (n) => String(n).padStart(2, '0');
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}`;
};
const porcentaje = (r) => r === null ? 'Sin actividades' : `${L.pct(r)}%`;
const icono = {
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  izq: '<path d="M15 5l-7 7 7 7"/>',
  der: '<path d="M9 5l7 7-7 7"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icono[n]}</svg>`;

let s;
let tab = 'hoy';
let diaCal = hoyK();
let hojaDom = L.domingoDe(hoyK());
let ultimoDia = hoyK();
let accionHoja = {};

function avisar(texto) {
  const a = $('#aviso');
  a.textContent = texto;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { a.textContent = ''; }, 4000);
}

function cambiar(nuevo, sonido) {
  const antes = L.avanceDia(s, hoyK());
  s = nuevo;
  pintar();
  if (sonido) S.sonar(antes < 1 && L.avanceDia(s, hoyK()) === 1 ? 'dia-completo' : sonido);
  D.guardar(s).catch(() => avisar('No se pudo guardar. Revisa el espacio libre del teléfono.'));
  D.sincronizarAvisos(s);
  D.compartir(s);
}
const actividad = (id) => s.activities.find((a) => a.id === id);

// ---------- Pantallas ----------
const barraDia = (filas) => {
  const conMeta = filas.filter((f) => f.meta);
  return `<div class="barra-dia" aria-hidden="true">${conMeta.map((f) => `
    <span style="flex:${f.meta}"><i class="c${f.a.color}" data-mide="${f.a.id}" style="transform:scaleX(${Math.min(1, f.hecho / f.meta)})"></i></span>`).join('')}</div>`;
};

function filaHoy({ a, meta, hecho }) {
  const lista = meta && hecho >= meta;
  const corre = s.timer?.act === a.id;
  return `<li class="fila${lista ? ' lista' : ''}">
    <button class="check c${a.color}" data-do="check" data-id="${a.id}" aria-pressed="${!!lista}" aria-label="Marcar ${esc(a.name)} como hecha">${lista ? svg('ok') : ''}</button>
    <button class="nombre" data-do="abrir" data-id="${a.id}"><b>${esc(a.name)}</b><small>${hecho} de ${meta} min</small></button>
    ${corre ? '' : `<button class="icono" data-do="iniciar" data-id="${a.id}" aria-label="Iniciar cronómetro de ${esc(a.name)}">${svg('play')}</button>`}
    <button class="icono" data-do="abrir" data-id="${a.id}" aria-label="Anotar tiempo de ${esc(a.name)}">${svg('mas')}</button>
  </li>`;
}

function panelTimer() {
  if (!s.timer) return '';
  const a = actividad(s.timer.act);
  return `<section class="timer c${a.color}" aria-label="Cronómetro">
    <div><span>${esc(a.name)}</span><strong id="reloj">${reloj(L.transcurrido(s.timer, ahora()))}</strong></div>
    <button data-do="detener">Detener y guardar</button>
  </section>`;
}

// ---------- Nano ----------
const caras = import.meta.glob('./nano/*.webp', { eager: true, query: '?url', import: 'default' });
const FRASES = {
  inicio: ['Sin actividades no hay nada que optimizar. Crea la primera.'],
  serena: ['Empieza por la más corta. Es lo más eficiente.', 'Un poco cada día rinde más que mucho de golpe.', 'Elegir cuesta tiempo. Empieza por cualquiera.', 'Antes solo contaba los resultados. Ahora también cuento que lo intentes.'],
  cronometro: ['El tiempo ya corre. Una sola cosa a la vez.', 'Concéntrate. Yo vigilo el reloj.', 'No mires la pantalla. Aquí sigo.'],
  alerta: ['Tienes algo que no puede esperar. Hazlo primero.', 'Empieza por lo que aprieta. Después, lo demás.', 'Posponerlo es lo menos eficiente que puedes hacer hoy.'],
  sonrisa: ['Todo cumplido. Esto que siento… supongo que es alegría.', 'Lo lograste. No hacía falta que sonriera, pero aquí estoy.', 'Día completo. Estoy orgullosa. Es un dato, no un cumplido.'],
  apenada: ['Descansar también es útil. Me costó aceptarlo.', 'Hoy no hay nada que medir. Podemos… solo estar.'],
};
let conNano = localStorage.getItem('sin-nano') !== '1';
// Cambia cada día y con cada toque.
let frase = Math.floor(Date.now() / 864e5);
const fraseNano = () => { const f = FRASES[L.casoNano(s, hoyK())]; return f[frase % f.length]; };
function nano() {
  if (!conNano) return '';
  const caso = L.casoNano(s, hoyK());
  return `<button class="nano" data-do="nano"><img src="${caras[`./nano/${caso === 'inicio' ? 'serena' : caso}.webp`]}" alt="Nano:" width="96" height="96" decoding="sync"><span aria-live="polite">${fraseNano()}</span></button>`;
}

function hoy() {
  const k = hoyK();
  const filas = L.detalleDia(s, k).filter((f) => f.meta);
  return `<header class="dia"><h1>${formato(k, { weekday: 'long' })} ${L.fecha(k).getDate()}</h1>${filas.length ? `<p><strong>${porcentaje(L.avanceDia(s, k))}</strong> del día</p>` : ''}</header>
    ${filas.length ? barraDia(filas) : ''}
    ${panelTimer()}
    ${nano()}
    ${filas.length ? `<ul class="lista-filas">${filas.map(filaHoy).join('')}</ul>` : `<p class="vacio">${s.activities.length ? 'Hoy no te toca ninguna actividad. Agrega una o disfruta el descanso.' : 'Aún no tienes actividades. Crea la primera: ponle nombre, cuántos minutos al día y qué días te toca.'}</p>`}
    <button class="principal" data-do="nueva">Nueva actividad</button>
    ${tareasDeHoy()}`;
}

// ---------- Tareas ----------
const corta = (k) => `${L.fecha(k).getDate()}/${L.fecha(k).getMonth() + 1}`;
const grupoDe = (c) => s.groups.find((g) => g.id === c.group);
const codigo = (id) => s.codes.find((c) => c.id === id);
const colorDe = (c) => c ? grupoDe(c).color : 0;
const diasHasta = (k) => Math.round((L.fecha(k) - L.fecha(hoyK())) / 864e5);
function textoFecha(t, hecha) {
  const dia = `${L.fecha(t.due).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')} ${corta(t.due)}`;
  const n = diasHasta(t.due);
  if (hecha) return dia;
  if (n < 0) return `<span class="vencida">venció el ${dia}</span>`;
  return n === 0 ? 'vence hoy' : n === 1 ? 'vence mañana' : dia;
}
const SIGNO = { urgente: ['*', 'Urgente'], espera: ['-', 'En espera'] };
const signo = ([x, nombre]) => `<span class="signo" role="img" aria-label="${nombre}" title="${nombre}">${x}</span>`;

// fija: hoja de otra semana, solo para consultar.
function filaTarea({ t, hecha, migrada, partes }, { fija = false, conCodigo = false } = {}) {
  const c = codigo(t.code);
  const marca = (id, lista, texto, accion) => fija ? `<span class="caja${lista ? ' llena' : ''}" role="img" aria-label="${lista ? 'Hecha' : 'Sin hacer'}"></span>`
    : `<button class="check chico" data-do="${accion}" data-id="${id}" data-tarea="${t.id}" aria-pressed="${lista}" aria-label="Marcar ${esc(texto)} como hecha">${lista ? svg('ok') : ''}</button>`;
  const notas = [conCodigo && c && `[${esc(c.code)}]`, t.due && textoFecha(t, hecha || fija), t.mark === 'espera' && !hecha && 'en espera', migrada && t.created < hojaDom && !conCodigo && `desde el ${corta(t.created)}`].filter(Boolean);
  const dentro = `<b>${hecha ? '' : `${migrada && !conCodigo ? signo(['→', 'Migrada']) : ''}${SIGNO[t.mark] ? signo(SIGNO[t.mark]) : ''}`}<span>${esc(t.text)}</span></b>${notas.length ? `<small>${notas.join(', ')}</small>` : ''}`;
  return `<li class="tarea c${colorDe(c)}${hecha ? ' hecha' : ''}${t.mark === 'espera' ? ' espera' : ''}">
    <div>${marca(t.id, hecha, t.text, 'tarea')}${fija ? `<div class="nombre">${dentro}</div>` : `<button class="nombre" data-do="editarTarea" data-id="${t.id}">${dentro}</button>`}</div>
    ${partes.length ? `<ul>${partes.map(({ p, hecha: lista }) => `<li class="${lista ? 'hecha' : ''}">${marca(p.id, lista, p.text, 'parte')}<span>${esc(p.text)}</span></li>`).join('')}</ul>` : ''}
  </li>`;
}

function tareasDeHoy() {
  const k = hoyK();
  const ts = L.tareasHoy(s, k);
  return ts.length ? `<h2>Tareas</h2><ul>${ts.map((t) => filaTarea({ t, hecha: !!t.done, migrada: false, partes: t.parts.map((p) => ({ p, hecha: !!p.done })) }, { conCodigo: true })).join('')}</ul>` : '';
}

function tareas() {
  const actual = L.domingoDe(hoyK());
  const fija = hojaDom !== actual;
  const filas = L.hojaSemana(s, hojaDom, hoyK());
  const primera = s.tasks.reduce((m, t) => t.created < m ? t.created : m, actual);
  const lista = (fs) => fs.length ? `<ul>${fs.map((f) => filaTarea(f, { fija })).join('')}</ul>` : '';
  const seccion = (c) => {
    const fs = filas.filter((f) => f.t.code === c.id);
    if (!fs.length && (fija || c.archived)) return '';
    return `<section class="codigo"><header><h3>${esc(c.name)} <span>[${esc(c.code)}]</span></h3>${fija || c.archived ? '' : `<button class="icono" data-do="nuevaTarea" data-id="${c.id}" aria-label="Nueva tarea de ${esc(c.name)}">${svg('mas')}</button>`}</header>${lista(fs)}</section>`;
  };
  const grupos = s.groups.map((g) => {
    const dentro = s.codes.filter((c) => c.group === g.id).map(seccion).join('');
    return dentro && `<section class="grupo c${g.color}"><h2>${esc(g.name)}</h2>${dentro}</section>`;
  }).join('');
  const sueltas = filas.filter((f) => !f.t.code);
  const nada = fija ? 'No había tareas en esta semana.' : s.codes.length ? '' : 'Aún no tienes códigos. Crea el primero, por ejemplo Mate para Matemáticas, y ponlo en un grupo con su color.';
  return `<header class="mes"><div><h1>${corta(hojaDom)} a ${corta(L.mover(hojaDom, 6))}</h1><p>${filas.length ? `${filas.filter((f) => f.hecha).length} de ${filas.length} hechas` : fija ? 'Semana anterior' : 'Esta semana'}</p></div>
      <button class="icono" data-do="semana" data-n="-7" aria-label="Semana anterior" ${hojaDom <= L.domingoDe(primera) ? 'disabled' : ''}>${svg('izq')}</button>
      <button class="icono" data-do="semana" data-n="7" aria-label="Semana siguiente" ${fija ? '' : 'disabled'}>${svg('der')}</button>
    </header>
    ${fija ? '<p class="nota">Así quedó esa semana. Lo pendiente está en la hoja actual.</p>' : '<button class="principal" data-do="nuevaTarea">Nueva tarea</button>'}
    ${grupos}${sueltas.length ? `<section class="grupo c0"><h2>Sin código</h2>${lista(sueltas)}</section>` : ''}
    ${nada && !filas.length ? `<p class="vacio">${nada}</p>` : ''}
    ${fija ? '' : `<button class="secundario separado" data-do="${s.codes.length ? 'codigos' : 'nuevoCodigo'}">${s.codes.length ? 'Grupos y códigos' : 'Crear código'}</button>`}`;
}

const nivel = (r) => r === null ? 'nada' : r === 0 ? 'n0' : r < 0.5 ? 'n1' : r < 1 ? 'n2' : 'n3';

function calendario() {
  const h = hoyK();
  const d = L.fecha(diaCal);
  const primero = L.clave(new Date(d.getFullYear(), d.getMonth(), 1));
  const total = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const celdas = Array.from({ length: total }, (_, i) => {
    const k = L.mover(primero, i);
    const r = k > h ? null : L.avanceDia(s, k);
    return `<button class="celda ${nivel(r)}${k === h ? ' hoy' : ''}" data-do="dia" data-k="${k}" ${k > h ? 'disabled' : ''}
      aria-pressed="${k === diaCal}" aria-label="${largo(k)}, ${porcentaje(r)}">${i + 1}</button>`;
  }).join('');
  const filas = L.detalleDia(s, diaCal);
  const edita = L.editable(diaCal, h);
  return `<header class="mes">
      <h1>${formato(primero, { month: 'long', year: 'numeric' })}</h1>
      <button class="icono" data-do="mes" data-n="-1" aria-label="Mes anterior">${svg('izq')}</button>
      <button class="icono" data-do="mes" data-n="1" aria-label="Mes siguiente" ${primero.slice(0, 7) >= h.slice(0, 7) ? 'disabled' : ''}>${svg('der')}</button>
    </header>
    <div class="semana" aria-hidden="true">${DIAS.map(([, l]) => `<span>${l}</span>`).join('')}</div>
    <div class="cuadricula" style="--inicio:${(L.fecha(primero).getDay() + 6) % 7 + 1}">${celdas}</div>
    <p class="leyenda"><span><i class="n0"></i>0%</span><span><i class="n1"></i>Menos de 50%</span><span><i class="n2"></i>50 a 99%</span><span><i class="n3"></i>100%</span></p>
    <section class="detalle"><header class="dia"><h2>${largo(diaCal)}</h2><p><strong>${porcentaje(L.avanceDia(s, diaCal))}</strong></p></header>
      ${filas.length ? `<ul class="lista-filas">${filas.map(({ a, meta, hecho }) => {
    const dentro = `<i class="punto c${a.color}"></i><b>${esc(a.name)}</b><small>${meta ? `${hecho} de ${meta} min` : `${hecho} min extra`}</small>`;
    return `<li>${edita ? `<button class="fila-dia" data-do="abrir" data-id="${a.id}" data-k="${diaCal}">${dentro}${svg('der')}</button>` : `<div class="fila-dia">${dentro}</div>`}</li>`;
  }).join('')}</ul>` : '<p class="vacio">No tocaba ninguna actividad.</p>'}
      ${edita ? '' : '<p class="nota">Solo puedes corregir hoy y ayer.</p>'}
    </section>`;
}

function dashboard() {
  const h = hoyK();
  const activas = s.activities.filter((a) => !L.archivada(a, h));
  const viejas = s.activities.filter((a) => L.archivada(a, h));
  const fila = (a) => {
    const n = L.racha(s, a, h);
    return `<tr><th scope="row"><button data-do="editar" data-id="${a.id}"><i class="punto c${a.color}"></i>${esc(a.name)}</button></th>
      <td>${n} ${n === 1 ? 'día' : 'días'}</td><td>${L.avanceSemana(s, h, a.id) === null ? 'No tocó' : porcentaje(L.avanceSemana(s, h, a.id))}</td><td>${horas(L.minutosTotales(s, a.id))}</td></tr>`;
  };
  return `<header class="dia"><h1>Esta semana</h1><p><strong>${porcentaje(L.avanceSemana(s, h))}</strong></p></header>
    <ol class="barras">${L.diasSemana(h).map((k, i) => {
    const r = k > h ? null : L.avanceDia(s, k);
    return `<li aria-label="${DIAS[i][2]}: ${k > h ? 'pendiente' : porcentaje(r)}"><small>${r === null ? '' : `${L.pct(r)}%`}</small><span><i data-mide="${k}" style="transform:translateY(${100 - (r ?? 0) * 100}%)"></i></span>${DIAS[i][1]}</li>`;
  }).join('')}</ol>
    <h2>Por actividad</h2>
    ${activas.length ? `<table><thead><tr><th scope="col">Actividad</th><th scope="col">Racha</th><th scope="col">Semana</th><th scope="col">Total</th></tr></thead><tbody>${activas.map(fila).join('')}</tbody></table>` : '<p class="vacio">Agrega una actividad desde Hoy para ver tu avance.</p>'}
    ${viejas.length ? `<h2>Archivadas</h2><ul class="lista-filas">${viejas.map((a) => `<li class="fila-dia"><i class="punto c${a.color}"></i><b>${esc(a.name)}</b><small>${horas(L.minutosTotales(s, a.id))}</small><button class="texto" data-do="editar" data-id="${a.id}">Reactivar</button></li>`).join('')}</ul>` : ''}
    <label class="ajuste">Sonidos<input type="checkbox" role="switch" id="sonidos" ${S.silencio ? '' : 'checked'}></label>
    <label class="ajuste">Mostrar a Nano<input type="checkbox" role="switch" id="con-nano" ${conNano ? 'checked' : ''}></label>
    <label class="ajuste">Hora del aviso de entregas<input type="time" id="hora-tareas" value="${s.taskHour}"></label>
    <p class="nota">Te avisa 3 días y 1 día antes de cada fecha.</p>
    <h2>Respaldo</h2>
    <p class="nota">Tus datos viven solo en este teléfono. Guarda una copia de vez en cuando.</p>
    <div class="par"><button class="secundario" data-do="exportar">Exportar</button>
      <button class="secundario" data-do="importar">Importar</button>
      <input type="file" id="archivo" hidden></div>
    <h2>Actualizaciones</h2>
    <p class="nota">También se revisa una vez al día y te llega una notificación si hay versión nueva.</p>
    <button class="secundario" data-do="actualizar">Buscar actualización</button>`;
}

const PANTALLAS = { hoy, tareas, calendario, dashboard };
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
function animar(el, desde, duration) {
  if (el && !sinMovimiento.matches) el.animate([desde, {}], { duration, easing: 'cubic-bezier(.2, .7, .3, 1)' });
}
const entrar = (el, dx) => animar(el, { opacity: 0, transform: `translateX(${dx}px)` }, 200);

function pintar() {
  // Cada cambio repinta todo: recordar lo anterior permite animar solo lo que cambió.
  const medidas = new Map([...vista.querySelectorAll('[data-mide]')].map((el) => [el.dataset.mide, el.style.transform]));
  const sinMarcar = new Set([...vista.querySelectorAll('.check[aria-pressed=false]')].map((el) => el.dataset.id));
  const cara = $('.nano img')?.src;
  vista.innerHTML = PANTALLAS[tab]();
  if (cara && cara !== $('.nano img')?.src) entrar($('.nano'), 0);
  vista.querySelectorAll('[data-mide]').forEach((el) => {
    const antes = medidas.get(el.dataset.mide);
    if (antes && antes !== el.style.transform) animar(el, { transform: antes }, 400);
  });
  vista.querySelectorAll('.check[aria-pressed=true]').forEach((el) => {
    if (sinMarcar.has(el.dataset.id)) animar(el, { transform: 'scale(.6)' }, 250);
  });
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
}

// El borde de adelante sale primero y el de atrás lo alcanza.
function moverMarca(animada) {
  const nav = $('nav');
  const marca = $('nav i');
  const b = $('nav [aria-current=page]');
  const caja = (x, w) => `translateX(${x}px) scaleX(${w / nav.offsetWidth})`;
  const [x, w] = [b.offsetLeft, b.offsetWidth];
  const [x0, w0] = moverMarca.antes ?? [x, w];
  moverMarca.antes = [x, w];
  marca.style.transform = caja(x, w);
  if (!animada || sinMovimiento.matches) return;
  const izq = Math.min(x, x0);
  marca.animate([{ transform: caja(x0, w0), easing: 'ease-out' }, { transform: caja(izq, Math.max(x + w, x0 + w0) - izq), offset: 0.4, easing: 'ease-in-out' }, { transform: caja(x, w) }], 300);
}

function irA(nueva) {
  const orden = Object.keys(PANTALLAS);
  const lado = Math.sign(orden.indexOf(nueva) - orden.indexOf(tab));
  tab = nueva;
  diaCal = hoyK();
  hojaDom = L.domingoDe(diaCal);
  pintar();
  scrollTo(0, 0);
  if (!lado) return;
  moverMarca(true);
  entrar(vista, lado * 20);
  vista.querySelectorAll('.barras i').forEach((el) => animar(el, { transform: 'translateY(100%)' }, 400));
}

// ---------- Hojas ----------
function abrirHoja(titulo, cuerpo, acciones = {}) {
  hoja.innerHTML = `<form method="dialog" novalidate><h2 id="hoja-titulo">${titulo}</h2>${cuerpo}</form>`;
  accionHoja = acciones;
  if (!hoja.open) hoja.showModal();
}
const error = (t) => { hoja.querySelector('.error').textContent = t; };
const campoMinutos = (valor = '') => `<label>Minutos<input name="min" type="number" inputmode="numeric" min="1" max="1440" value="${valor}"></label><p class="error" role="alert"></p>`;

function hojaTiempo(a, k) {
  const h = hoyK();
  const TIPO = { quick: 'Marcada como hecha', timer: 'Cronómetro', manual: 'Anotado a mano' };
  const regs = s.entries.filter((e) => e.act === a.id && e.date === k);
  abrirHoja(esc(a.name), `<p class="nota">${largo(k)}: ${L.minutos(s, a.id, k)} de ${L.metaEn(a, k)} min</p>
    ${regs.length ? `<ul class="registros">${regs.map((e) => `<li><span>${TIPO[e.type]}</span><b>${e.min} min</b><button type="button" class="texto" data-hoja="borrar" data-mantener data-id="${e.id}" aria-label="Borrar registro de ${e.min} min">Borrar</button></li>`).join('')}</ul>` : ''}
    ${campoMinutos()}
    <div class="chips">${[10, 15, 30, 60].map((n) => `<button type="button" data-hoja="poner" data-n="${n}">${n} min</button>`).join('')}</div>
    <button class="principal" data-hoja="agregar">Agregar tiempo</button>
    ${k !== h && L.minutos(s, a.id, k) < L.metaEn(a, k) ? '<button type="button" class="secundario" data-hoja="completar">Marcar como hecha</button>' : ''}
    <div class="par"><button type="button" class="texto" data-hoja="editar">Editar actividad</button><button type="button" class="texto" data-hoja="cerrar">Cerrar</button></div>`, {
    poner: (b) => { hoja.querySelector('[name=min]').value = b.dataset.n; },
    borrar: (b) => { cambiar(L.borrarRegistro(s, b.dataset.id)); hojaTiempo(a, k); },
    agregar: () => {
      if (!L.editable(k, hoyK())) return error('Este día ya no se puede corregir.');
      try { cambiar(L.registrar(s, a.id, k, Number(hoja.querySelector('[name=min]').value), 'manual'), 'guardar'); } catch (e) { return error(e.message); }
      hoja.close();
    },
    completar: () => { if (L.editable(k, hoyK())) cambiar(L.marcar(s, a, k), 'marcar'); hoja.close(); },
    editar: () => hojaActividad(a),
  });
}

function hojaActividad(a) {
  const h = hoyK();
  const vieja = a && L.archivada(a, h);
  const v = a && L.version(a, h);
  const dias = v?.days.length ? v.days : DIAS.map(([d]) => d);
  const color = a?.color ?? (s.activities.length % 8) + 1;
  abrirHoja(a ? (vieja ? 'Reactivar actividad' : 'Editar actividad') : 'Nueva actividad', `
    <label>Nombre<input name="nombre" maxlength="40" autocomplete="off" value="${esc(a?.name ?? '')}"></label>
    <label>Meta diaria en minutos<input name="min" type="number" inputmode="numeric" min="1" max="1440" value="${v?.goal ?? 30}"></label>
    <fieldset><legend>Días</legend><div class="dias">${DIAS.map(([d, l, n]) => `<label><input type="checkbox" name="dia" value="${d}" aria-label="${n}" ${dias.includes(d) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    ${COLORES(color)}
    <label>Recordatorio (opcional)<input name="hora" type="time" value="${a?.reminder ?? ''}"></label>
    ${a && !vieja ? '<p class="nota">Los cambios de meta y de días cuentan desde hoy. Lo anterior no se mueve.</p>' : ''}
    <p class="error" role="alert"></p>
    <button class="principal" data-hoja="guardar">${vieja ? 'Reactivar' : 'Guardar'}</button>
    <div class="par">${a && !vieja ? '<button type="button" class="texto" data-hoja="archivar">Archivar</button>' : ''}${a ? '<button type="button" class="texto peligro" data-hoja="eliminar">Eliminar</button>' : ''}<button type="button" class="texto" data-hoja="cerrar">Cancelar</button></div>`, {
    guardar: async () => {
      const f = new FormData(hoja.querySelector('form'));
      const name = f.get('nombre').trim();
      const goal = Number(f.get('min'));
      const days = f.getAll('dia').map(Number);
      const reminder = f.get('hora') || null;
      if (!name) return error('Escribe un nombre.');
      if (!(Number.isInteger(goal) && goal >= 1 && goal <= 1440)) return error('La meta debe ser de 1 a 1440 minutos.');
      if (!days.length) return error('Elige al menos un día.');
      hoja.close();
      cambiar(L.guardarActividad(s, { id: a?.id, name, color: Number(f.get('color')), reminder, goal, days }, hoyK()));
      if (reminder) await permisoYAvisos();
    },
    eliminar: () => hojaEliminar(a),
    archivar: () => {
      if (s.timer?.act === a.id) return error('Detén el cronómetro antes de archivar.');
      cambiar(L.archivar(s, a, hoyK()));
      hoja.close();
      avisar(`${a.name} archivada. Puedes reactivarla desde Dashboard.`);
    },
  });
}

function hojaMenu(a) {
  abrirHoja(esc(a.name), `<button type="button" class="secundario" data-hoja="editar">Editar</button>
    <button type="button" class="secundario peligro" data-hoja="eliminar">Eliminar</button>
    <button type="button" class="texto" data-hoja="cerrar">Cancelar</button>`, {
    editar: () => hojaActividad(a),
    eliminar: () => hojaEliminar(a),
  });
}

function hojaEliminar(a) {
  if (s.timer?.act === a.id) { hoja.close(); return avisar('Detén el cronómetro antes de eliminarla.'); }
  const total = L.minutosTotales(s, a.id);
  abrirHoja(`¿Eliminar ${esc(a.name)}?`, `<p>${total ? `Se elimina también su historial (${horas(total)}) y cambian los porcentajes de los días en que la hiciste.` : 'Todavía no tiene tiempo registrado.'} No se puede deshacer.</p>
    ${total && !L.archivada(a, hoyK()) ? '<p class="nota">Si solo quieres dejar de hacerla, archívala y conservas tu historial.</p>' : ''}
    <button class="principal borrar" data-hoja="si" data-mantener>Mantén presionado para eliminar</button>
    <button type="button" class="texto" data-hoja="cerrar">Cancelar</button>`, {
    si: () => { hoja.close(); cambiar(L.borrarActividad(s, a.id)); avisar(`${a.name} eliminada.`); },
  });
}

const COLORES = (color) => `<fieldset><legend>Color</legend><div class="colores">${[1, 2, 3, 4, 5, 6, 7, 8].map((c) => `<label><input type="radio" name="color" value="${c}" aria-label="Color ${c}" ${c === color ? 'checked' : ''}><span class="c${c}"></span></label>`).join('')}</div></fieldset>`;
const colorLibre = () => [1, 2, 3, 4, 5, 6, 7, 8].find((c) => !s.groups.some((g) => g.color === c)) ?? 1;
const opcion = (name, value, texto, marcada, clase = '') => `<label class="${clase}"><input type="radio" name="${name}" value="${value}" ${marcada ? 'checked' : ''}><span>${texto}</span></label>`;

// d es lo escrito hasta ahora: crear un código a mitad de camino no lo borra.
function hojaTarea(d) {
  const leer = () => {
    const f = new FormData(hoja.querySelector('form'));
    return { id: d.id, text: f.get('texto').trim(), code: f.get('codigo') || null, due: f.get('fecha') || null, mark: f.get('marca') || null, parts: f.get('partes').split('\n').map((x) => x.trim()).filter(Boolean) };
  };
  const codigos = s.groups.flatMap((g) => s.codes.filter((c) => c.group === g.id && (!c.archived || c.id === d.code)));
  abrirHoja(d.id ? 'Editar tarea' : 'Nueva tarea', `
    <label>Tarea<input name="texto" maxlength="120" autocomplete="off" value="${esc(d.text ?? '')}"></label>
    <fieldset><legend>Código</legend><div class="opciones">${codigos.map((c) => opcion('codigo', c.id, esc(c.code), c.id === d.code, `c${colorDe(c)}`)).join('')}${opcion('codigo', '', 'Sin código', !d.code)}<button type="button" data-hoja="codigo">Crear código</button></div></fieldset>
    <label>Fecha de entrega (opcional)<input name="fecha" type="date" value="${d.due ?? ''}"></label>
    <fieldset><legend>Estado</legend><div class="opciones">${opcion('marca', '', 'Pendiente', !d.mark)}${opcion('marca', 'urgente', '* Urgente', d.mark === 'urgente')}${opcion('marca', 'espera', '- En espera', d.mark === 'espera')}</div></fieldset>
    <label>Partes, una por línea (opcional)<textarea name="partes" rows="${Math.max(2, (d.parts ?? []).length + 1)}" maxlength="2000">${esc((d.parts ?? []).join('\n'))}</textarea></label>
    <p class="error" role="alert"></p>
    <button class="principal" data-hoja="guardar">Guardar</button>
    <div class="par">${d.id ? '<button type="button" class="texto peligro" data-hoja="eliminar">Eliminar</button>' : ''}<button type="button" class="texto" data-hoja="cerrar">Cancelar</button></div>`, {
    codigo: () => { const b = leer(); hojaCodigo(null, (code) => hojaTarea({ ...b, code: code ?? b.code })); },
    guardar: async () => {
      const nueva = leer();
      if (!nueva.text) return error('Escribe la tarea.');
      hoja.close();
      cambiar(L.guardarTarea(s, nueva, hoyK()), 'guardar');
      if (nueva.due) await permisoYAvisos();
    },
    eliminar: () => abrirHoja('¿Eliminar la tarea?', `<p>${esc(d.text)} sale también de las semanas anteriores. No se puede deshacer.</p>
      <button class="principal borrar" data-hoja="si" data-mantener>Mantén presionado para eliminar</button><button type="button" class="texto" data-hoja="cerrar">Cancelar</button>`, {
      si: () => { hoja.close(); cambiar(L.borrarTarea(s, d.id)); avisar('Tarea eliminada.'); },
    }),
  });
  if (!d.id && !d.text) hoja.querySelector('[name=texto]').focus();
}

// volver recibe el id del código guardado, o nada si se canceló.
function hojaCodigo(c, volver = hojaCodigos) {
  const grupo = c?.group ?? s.groups[0]?.id ?? 'nuevo';
  abrirHoja(c ? 'Editar código' : 'Nuevo código', `
    <label>Código corto<input name="corto" maxlength="10" autocomplete="off" placeholder="Mate" value="${esc(c?.code ?? '')}"></label>
    <label>Nombre completo<input name="nombre" maxlength="40" autocomplete="off" placeholder="Matemáticas" value="${esc(c?.name ?? '')}"></label>
    <fieldset><legend>Grupo</legend><div class="opciones">${s.groups.map((g) => opcion('grupo', g.id, esc(g.name), g.id === grupo, `c${g.color}`)).join('')}${opcion('grupo', 'nuevo', 'Grupo nuevo', grupo === 'nuevo')}</div></fieldset>
    <div class="grupo-nuevo"><label>Nombre del grupo<input name="nombreGrupo" maxlength="40" autocomplete="off" placeholder="Universidad"></label>${COLORES(colorLibre())}</div>
    <p class="error" role="alert"></p>
    <button class="principal" data-hoja="guardar">Guardar</button>
    <div class="par">${c ? `<button type="button" class="texto" data-hoja="archivar">${c.archived ? 'Reactivar' : 'Archivar'}</button><button type="button" class="texto peligro" data-hoja="eliminar">Eliminar</button>` : ''}<button type="button" class="texto" data-hoja="volver">Volver</button></div>`, {
    guardar: () => {
      const f = new FormData(hoja.querySelector('form'));
      const [code, nombreGrupo] = [f.get('corto').trim().replace(/[[\]]/g, ''), f.get('nombreGrupo').trim()];
      let group = f.get('grupo');
      if (!code) return error('Escribe el código corto.');
      if (s.codes.some((x) => x.id !== c?.id && !x.archived && x.code.toLowerCase() === code.toLowerCase())) return error(`Ya tienes el código ${code}.`);
      if (group === 'nuevo' && !nombreGrupo) return error('Escribe el nombre del grupo.');
      let nuevo = s;
      if (group === 'nuevo') {
        nuevo = L.guardarGrupo(nuevo, { name: nombreGrupo, color: Number(f.get('color')) });
        group = nuevo.groups.at(-1).id;
      }
      nuevo = L.guardarCodigo(nuevo, { id: c?.id, group, code, name: f.get('nombre').trim() || code, archived: c?.archived });
      cambiar(nuevo);
      volver(c?.id ?? s.codes.at(-1).id);
    },
    archivar: () => { cambiar(L.guardarCodigo(s, { ...c, archived: !c.archived })); volver(); },
    eliminar: () => {
      const nuevo = L.borrarCodigo(s, c.id);
      if (nuevo === s) return error('Tiene tareas guardadas. Archívalo para conservar el historial.');
      cambiar(nuevo);
      volver();
    },
    volver: () => volver(),
  });
}

function hojaCodigos() {
  abrirHoja('Grupos y códigos', `${s.groups.map((g) => `<section class="c${g.color}"><button type="button" class="fila-dia" data-hoja="grupo" data-id="${g.id}"><i class="punto"></i><b>${esc(g.name)}</b><small>Editar grupo</small></button>
      <div class="opciones">${s.codes.filter((c) => c.group === g.id).map((c) => `<button type="button" data-hoja="codigo" data-id="${c.id}">${esc(c.code)}${c.archived ? ' (archivado)' : ''}</button>`).join('')}</div></section>`).join('')}
    <button type="button" class="principal" data-hoja="nuevo">Nuevo código</button>
    <button type="button" class="texto" data-hoja="cerrar">Cerrar</button>`, {
    grupo: (b) => hojaGrupo(s.groups.find((g) => g.id === b.dataset.id)),
    codigo: (b) => hojaCodigo(codigo(b.dataset.id)),
    nuevo: () => hojaCodigo(),
  });
}

function hojaGrupo(g) {
  abrirHoja('Editar grupo', `<label>Nombre<input name="nombre" maxlength="40" autocomplete="off" value="${esc(g.name)}"></label>${COLORES(g.color)}
    <p class="error" role="alert"></p>
    <button class="principal" data-hoja="guardar">Guardar</button>
    <div class="par"><button type="button" class="texto peligro" data-hoja="eliminar">Eliminar</button><button type="button" class="texto" data-hoja="volver">Volver</button></div>`, {
    guardar: () => {
      const f = new FormData(hoja.querySelector('form'));
      if (!f.get('nombre').trim()) return error('Escribe un nombre.');
      cambiar(L.guardarGrupo(s, { ...g, name: f.get('nombre').trim(), color: Number(f.get('color')) }));
      hojaCodigos();
    },
    eliminar: () => {
      const nuevo = L.borrarGrupo(s, g.id);
      if (nuevo === s) return error('Este grupo tiene códigos. Muévelos a otro grupo o elimínalos primero.');
      cambiar(nuevo);
      hojaCodigos();
    },
    volver: () => hojaCodigos(),
  });
}

function hojaOlvidado() {
  const { act, date, goal } = s.timer;
  abrirHoja('¿Cuánto hiciste de verdad?', `<p>El cronómetro de ${esc(actividad(act).name)} llegó al doble de tu meta y se detuvo. Se guardará en ${largo(date).toLowerCase()}.</p>
    ${campoMinutos(goal)}
    <button class="principal" data-hoja="guardar">Guardar tiempo</button>
    <button type="button" class="texto" data-hoja="descartar">No guardar nada</button>`, {
    obligatoria: true,
    guardar: () => {
      try { cambiar(L.registrar({ ...s, timer: null }, act, date, Number(hoja.querySelector('[name=min]').value), 'timer'), 'guardar'); } catch (e) { return error(e.message); }
      hoja.close();
    },
    descartar: () => { cambiar({ ...s, timer: null }); hoja.close(); },
  });
}

async function permisoYAvisos() {
  if (await D.pedirPermisoAvisos()) D.sincronizarAvisos(s);
  else avisar('Sin permiso de notificaciones no te puedo avisar. Actívalo en los ajustes del teléfono.');
}

// ---------- Acciones ----------
// ---------- Actualización ----------
const act = { nueva: null, lista: null, paso: 'quieto', p: 0, msg: '', abierto: false };
const AYUDA_INSTALAR = 'Si Play Protect avisa, elige Más detalles y luego Instalar de todas formas. No desinstales esta versión: se borrarían tus datos.';

function hojaActualizar() {
  const version = act.nueva ?? act.lista;
  const boton = act.paso === 'bajando'
    ? `<div class="progreso" role="progressbar" aria-label="Descarga de la actualización" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${act.p}"><i style="transform:scaleX(${act.p / 100})"></i><span>Descargando ${act.p}%</span></div>`
    : D.nativo ? `<button type="button" class="principal" data-hoja="seguir">${act.lista === version ? 'Instalar' : 'Descargar e instalar'}</button>` : '';
  abrirHoja(`Hay una versión nueva: ${esc(version)}`, `<p role="status">${esc(act.msg || 'Se descarga aquí mismo y Android te pide confirmar. Tus datos se conservan.')}</p>
    ${boton}
    ${act.paso === 'bajando' ? '' : `<a class="texto enlace" href="${D.DESCARGA}" target="_blank">Descargar con el navegador</a>`}
    <button type="button" class="texto" data-hoja="cerrar">${act.paso === 'bajando' ? 'Seguir usando la app' : 'Ahora no'}</button>`, { seguir: () => actualizarApp(version), esActualizar: true });
}
// Solo si sigue a la vista: la descarga no debe tapar otra hoja.
const repintarActualizar = () => { if (hoja.open && accionHoja.esActualizar) hojaActualizar(); };

async function actualizarApp(version) {
  if (act.paso !== 'quieto') return;
  try {
    if (act.lista !== version) {
      Object.assign(act, { paso: 'bajando', p: 0, msg: '' });
      repintarActualizar();
      await D.descargarVersion(version);
      act.lista = version;
    }
  } catch {
    Object.assign(act, { paso: 'quieto', msg: 'La descarga se cortó. Revisa tu conexión e intenta de nuevo.' });
    return repintarActualizar();
  }
  act.paso = 'quieto';
  try {
    act.abierto = await D.instalarVersion(version) === 'abierto';
    act.msg = act.abierto ? AYUDA_INSTALAR : 'Activa «Permitir de esta fuente» para Time Keeper y vuelve a tocar Instalar.';
  } catch {
    act.lista = await D.instaladorListo().catch(() => null);
    act.msg = 'No se pudo abrir el instalador. Intenta de nuevo o descárgala con el navegador.';
  }
  repintarActualizar();
}

// Una vez al día, después de pintar y sin molestar si no hay internet.
async function revisarAlAbrir() {
  if (!D.nativo || localStorage.getItem('revisado') === hoyK()) return;
  const { nueva } = await D.buscarVersion();
  localStorage.setItem('revisado', hoyK());
  if (!nueva) return;
  act.nueva = nueva;
  avisar(`Hay una versión nueva (${nueva}). Actualízala desde Dashboard.`);
}

const ACCIONES = {
  check: ({ id }) => {
    const a = actividad(id);
    const k = hoyK();
    if (s.timer?.act === id && s.timer.date === k) {
      if (L.olvidado(s.timer, ahora())) return hojaOlvidado();
      return cambiar(L.marcarCorriendo(s, a, ahora()), 'marcar');
    }
    if (L.minutos(s, id, k) < L.metaEn(a, k)) return cambiar(L.marcar(s, a, k), 'marcar');
    if (s.entries.some((e) => e.act === id && e.date === k && e.type === 'quick')) return cambiar(L.desmarcar(s, a, k));
    hojaTiempo(a, k);
  },
  abrir: ({ id, k }) => hojaTiempo(actividad(id), k ?? hoyK()),
  iniciar: async ({ id }) => {
    if (s.timer) return avisar(`Primero detén el cronómetro de ${actividad(s.timer.act).name}.`);
    cambiar(L.iniciar(s, actividad(id), ahora()), 'iniciar');
    await permisoYAvisos();
  },
  detener: () => {
    if (L.olvidado(s.timer, ahora())) return hojaOlvidado();
    const nuevo = L.detener(s, ahora());
    const guardado = nuevo.entries.length > s.entries.length;
    cambiar(nuevo, guardado && 'guardar');
    avisar(guardado ? `Guardado: ${s.entries.at(-1).min} min.` : 'Fue menos de un minuto, no se guardó.');
  },
  tarea: ({ id }) => cambiar(L.alternarTarea(s, id, hoyK()), !s.tasks.find((t) => t.id === id).done && 'marcar'),
  parte: ({ id, tarea: t }) => cambiar(L.alternarParte(s, t, id, hoyK()), !s.tasks.find((x) => x.id === t).parts.find((p) => p.id === id).done && 'marcar'),
  nuevaTarea: ({ id }) => hojaTarea({ code: id }),
  editarTarea: ({ id }) => { const t = s.tasks.find((x) => x.id === id); hojaTarea({ ...t, parts: t.parts.map((p) => p.text) }); },
  nuevoCodigo: () => hojaCodigo(null, () => hoja.close()),
  codigos: () => hojaCodigos(),
  semana: ({ n }) => { hojaDom = L.mover(hojaDom, Number(n)); pintar(); entrar(vista, n * 3); },
  nueva: () => hojaActividad(),
  nano: () => { frase++; $('.nano span').textContent = fraseNano(); entrar($('.nano span'), 0); },
  editar: ({ id }) => hojaActividad(actividad(id)),
  dia: ({ k }) => { diaCal = k; pintar(); vista.querySelector(`[data-k="${k}"]`).focus(); entrar($('.detalle'), 0); },
  mes: ({ n }) => {
    const d = L.fecha(diaCal);
    const k = L.clave(new Date(d.getFullYear(), d.getMonth() + Number(n), 1));
    diaCal = k.slice(0, 7) === hoyK().slice(0, 7) ? hoyK() : k;
    pintar();
    entrar($('.cuadricula'), n * 20);
  },
  exportar: () => D.exportar(s, `time-keeper-${hoyK()}.json`).catch((e) => {
    if (!/cancel/i.test(e.message)) avisar('No se pudo crear el respaldo.');
  }),
  importar: () => $('#archivo').click(),
  actualizar: async () => {
    if (act.paso !== 'quieto') return hojaActualizar();
    avisar('Buscando...');
    try {
      await D.pedirPermisoAvisos();
      act.lista = await D.instaladorListo();
      let actual = '';
      try { ({ actual, nueva: act.nueva } = await D.buscarVersion()); } catch (e) { if (!act.lista) throw e; } // lo descargado se instala sin red
      if (!act.nueva && !act.lista) return avisar(`Ya tienes la última versión (${actual}).`);
      avisar('');
      act.msg = '';
      hojaActualizar();
    } catch {
      avisar('No se pudo revisar. Comprueba tu conexión e intenta de nuevo.');
    }
  },
};

vista.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b) ACCIONES[b.dataset.do](b.dataset);
});
vista.addEventListener('change', async (e) => {
  if (e.target.role === 'switch' && !sinMovimiento.matches) {
    const [de, a] = e.target.checked ? [0, 20] : [20, 0];
    e.target.animate([{ transform: `translateX(${de}px)` }, { transform: 'translateX(10px) scaleX(1.5)' }, { transform: `translateX(${a}px)` }], { duration: 250, easing: 'ease-out', pseudoElement: '::before' });
  }
  if (e.target.id === 'con-nano') { conNano = e.target.checked; localStorage.setItem('sin-nano', conNano ? '0' : '1'); return; }
  if (e.target.id === 'sonidos') { S.silenciar(!e.target.checked); S.sonar('marcar'); return; }
  if (e.target.id === 'hora-tareas') { if (e.target.value) cambiar({ ...s, taskHour: e.target.value }); else e.target.value = s.taskHour; return; }
  if (e.target.id !== 'archivo' || !e.target.files[0]) return;
  let nuevo;
  try { nuevo = JSON.parse(await e.target.files[0].text()); } catch { /* se avisa abajo */ }
  e.target.value = '';
  if (!L.esValido(nuevo)) return avisar('Ese archivo no es un respaldo de Time Keeper. No se cambió nada.');
  nuevo = L.completar(nuevo);
  abrirHoja('¿Reemplazar tus datos?', `<p>El respaldo tiene ${nuevo.activities.length} actividades, ${nuevo.entries.length} registros y ${nuevo.tasks.length} tareas. Lo que tienes ahora en el teléfono se borra.</p>
    <button class="principal" data-hoja="si">Reemplazar</button><button type="button" class="texto" data-hoja="cerrar">Cancelar</button>`, {
    si: () => { hoja.close(); cambiar(nuevo); avisar('Respaldo importado.'); revisarTimer(); },
  });
});
$('nav').addEventListener('click', (e) => {
  if (!e.target.dataset.tab) return;
  if (tab !== e.target.dataset.tab) S.sonar('pestana');
  irA(e.target.dataset.tab);
});

// ---------- Gestos ----------
let toque = null;
let ignorarClic = false;
const soltar = () => { clearTimeout(toque?.espera); toque = null; };
vista.addEventListener('pointerdown', (e) => {
  soltar();
  if (!e.isPrimary || e.button) return;
  const fila = e.target.closest('.fila, .fila-dia, tbody tr');
  const id = fila?.dataset.id ?? fila?.querySelector('[data-id]')?.dataset.id;
  toque = { x: e.clientX, y: e.clientY };
  if (id) {
    toque.espera = setTimeout(() => {
      const { x, y } = toque;
      soltar();
      // Al levantar el dedo llega un clic que abriría otra cosa o cerraría el menú.
      ignorarClic = true;
      S.sonar('toque');
      hojaMenu(actividad(id));
      hoja.style.transformOrigin = `${x - hoja.offsetLeft}px ${y - hoja.offsetTop}px`;
      animar(hoja, { opacity: 0, transform: 'scale(.2)' }, 220);
    }, 500);
  }
});
vista.addEventListener('pointermove', (e) => {
  if (toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 10) clearTimeout(toque.espera);
});
vista.addEventListener('pointerup', (e) => {
  if (!toque) return;
  const dx = e.clientX - toque.x;
  const dy = e.clientY - toque.y;
  // Junto a los bordes manda el gesto de regresar de Android.
  const enBorde = toque.x < 24 || toque.x > innerWidth - 24;
  soltar();
  if (e.pointerType === 'mouse' || enBorde || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const orden = Object.keys(PANTALLAS);
  const nueva = orden[orden.indexOf(tab) - Math.sign(dx)];
  ignorarClic = true;
  if (!nueva) return;
  S.sonar('pestana');
  irA(nueva);
});
vista.addEventListener('pointercancel', soltar);
vista.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerdown', () => { ignorarClic = false; }, true);
document.addEventListener('click', (e) => {
  if (!ignorarClic) return;
  ignorarClic = false;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
// Borrar pide mantener presionado; al soltar antes, retrocede.
let apretado = null;
function soltarBorrar() {
  clearTimeout(apretado?.espera);
  apretado?.b.classList.remove('apretando');
  apretado = null;
}
hoja.addEventListener('pointerdown', (e) => {
  soltarBorrar();
  const b = e.target.closest('[data-mantener]');
  if (!b || !e.isPrimary || e.button) return;
  b.classList.add('apretando');
  apretado = { b, espera: setTimeout(() => {
    soltarBorrar();
    ignorarClic = true;
    accionHoja[b.dataset.hoja](b);
  }, 800) };
});
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, soltarBorrar);
hoja.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-mantener]')) e.preventDefault(); });
hoja.addEventListener('click', (e) => {
  if (e.target === hoja && !accionHoja.obligatoria) return hoja.close();
  const b = e.target.closest('[data-hoja]');
  if (!b) return;
  e.preventDefault();
  // detail es 0 con teclado o lector de pantalla: ahí basta activar el botón.
  if ('mantener' in b.dataset && e.detail) { if (b.dataset.hoja === 'borrar') error('Mantén presionado Borrar para quitar ese registro.'); return; }
  if (b.dataset.hoja === 'cerrar') hoja.close();
  else accionHoja[b.dataset.hoja](b);
});
// Va en document para correr después de los demás manejadores.
document.addEventListener('click', S.nuevoToque, true);
document.addEventListener('click', (e) => {
  if (e.target.closest('button, a, [type=checkbox], [type=radio]')) S.sonarToque();
});
hoja.addEventListener('cancel', (e) => { if (accionHoja.obligatoria) e.preventDefault(); });

// ---------- Reloj y ciclo de vida ----------
function revisarTimer() {
  if (s.timer && L.olvidado(s.timer, ahora()) && !accionHoja.obligatoria) hojaOlvidado();
}
// 'close' llega tarde: si ya se abrió otra hoja, sus acciones se quedan.
hoja.addEventListener('close', () => { soltarBorrar(); if (!hoja.open) accionHoja = {}; });
function tic() {
  const h = hoyK();
  if (h !== ultimoDia) { ultimoDia = h; diaCal = h; hojaDom = L.domingoDe(h); pintar(); }
  if (!s.timer) return;
  const r = $('#reloj');
  if (r) r.textContent = reloj(L.transcurrido(s.timer, ahora()));
  revisarTimer();
}
App.addListener('resume', () => { if (!s) return; tic(); D.sincronizarAvisos(s); D.compartir(s); });
App.addListener('backButton', () => {
  if (hoja.open) { if (!accionHoja.obligatoria) hoja.close(); } else if (tab !== 'hoy') irA('hoy'); else App.minimizeApp();
});

const { estado, danado } = await D.cargar();
s = estado ?? L.estadoInicial();
pintar();
performance.mark('primera-pantalla');
// También avisa la primera vez y cuando la letra termina de cargar.
new ResizeObserver(() => moverMarca()).observe($('nav'));
document.fonts.ready.then(() => moverMarca());
if (!estado) D.guardar(s);
if (danado) avisar('Tus datos estaban dañados. Guardé una copia aparte; importa tu último respaldo.');
revisarTimer();
setInterval(tic, 1000);
// Después de pintar: los avisos y sonidos nunca retrasan la primera pantalla.
setTimeout(() => { D.sincronizarAvisos(s); D.compartir(s); });
D.escucharActualizacion({
  progreso: (p) => { act.p = p; repintarActualizar(); },
  abrir: (version) => { act.nueva = version; act.msg = ''; if (!accionHoja.obligatoria) hojaActualizar(); },
});
setTimeout(() => revisarAlAbrir().catch(() => {}));
setTimeout(() => S.preparar().catch((e) => console.error('Sin sonidos', e)));
