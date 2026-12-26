// Todo lo que toca el teléfono: guardar, avisos y respaldo.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { esMasNueva, esValido, planAvisos } from './logic.js';

const nativo = Capacitor.isNativePlatform();
const CLAVE = 'estado';

export async function cargar() {
  const { value } = await Preferences.get({ key: CLAVE });
  if (value === null) return { estado: null };
  try {
    const estado = JSON.parse(value);
    if (esValido(estado)) return { estado };
  } catch { /* se aparta abajo */ }
  await Preferences.set({ key: `${CLAVE}-danado-${Date.now()}`, value });
  return { estado: null, danado: true };
}

export const guardar = (estado) => Preferences.set({ key: CLAVE, value: JSON.stringify(estado) });

export async function pedirPermisoAvisos() {
  if (!nativo) return true;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

let cola = Promise.resolve();
// En fila: dos sincronizaciones a la vez dejarían avisos duplicados.
export function sincronizarAvisos(estado) {
  if (!nativo) return cola;
  cola = cola.then(async () => {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.createChannel({ id: 'avisos', name: 'Cronómetro y recordatorios', importance: 4, vibration: true });
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    const nuevos = planAvisos(estado, new Date());
    if (nuevos.length) {
      await LocalNotifications.schedule({
        notifications: nuevos.map(({ at, ...n }) => ({ ...n, channelId: 'avisos', schedule: { at, allowWhileIdle: true } })),
      });
    }
  }).catch((e) => console.error('No se pudieron programar los avisos', e));
  return cola;
}

export async function exportar(estado, nombre) {
  const data = JSON.stringify(estado);
  if (!nativo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(a.href);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: nombre, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: nombre, files: [uri] });
}

const REPO = 'alecklisto-dot/Time-keeper';
export const DESCARGA = `https://github.com/${REPO}/releases/latest/download/time-keeper.apk`;

// La revisión diaria con la app cerrada está en RevisarVersion.java.
export async function buscarVersion() {
  const actual = nativo ? (await App.getInfo()).version : '1.0.0';
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  const { tag_name: etiqueta } = await r.json();
  return { actual, nueva: esMasNueva(etiqueta, actual) ? etiqueta.replace(/^v/, '') : null };
}
