// Web Audio y no <audio>: así no pausa la música que estés escuchando.
import { Preferences } from '@capacitor/preferences';

const archivos = import.meta.glob('./sonidos/*.ogg', { eager: true, query: '?url', import: 'default' });
const CLAVE = 'silencio';
const pistas = {};
let ctx;
let sonando = 0;
let yaSono = false;
export let silencio = false;

export async function preparar() {
  silencio = (await Preferences.get({ key: CLAVE })).value === '1';
  ctx = new AudioContext();
  await Promise.all(Object.entries(archivos).map(async ([ruta, url]) => {
    pistas[ruta.slice(10, -4)] = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  }));
}

export function silenciar(valor) {
  silencio = valor;
  return Preferences.set({ key: CLAVE, value: valor ? '1' : '0' });
}

export function sonar(nombre) {
  yaSono = true;
  if (silencio || !pistas[nombre]) return;
  const fuente = new AudioBufferSourceNode(ctx, { buffer: pistas[nombre] });
  const volumen = new GainNode(ctx, { gain: 0.6 });
  fuente.connect(volumen).connect(ctx.destination);
  sonando++;
  // Suspender al terminar para no gastar batería.
  fuente.onended = () => { if (!--sonando) ctx.suspend(); };
  ctx.resume();
  fuente.start();
}

// El toque genérico solo suena si esa pulsación no disparó ya otro sonido.
export const nuevoToque = () => { yaSono = false; };
export const sonarToque = () => { if (!yaSono) sonar('toque'); };
