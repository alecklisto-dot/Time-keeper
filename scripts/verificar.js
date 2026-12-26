// Criterios de arranque rápido y de protección. Ver VERIFICACION.md.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const archivos = readdirSync('dist', { recursive: true }).map((f) => join('dist', f)).filter((f) => statSync(f).isFile());
const texto = archivos.filter((f) => /\.(js|css|html)$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
const js = archivos.filter((f) => f.endsWith('.js')).reduce((t, f) => t + statSync(f).size, 0);
const enGit = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n');
const gradle = readFileSync('android/app/build.gradle', 'utf8');

const pruebas = [
  ['Ninguna dirección de internet en la app', texto.every(([, t]) => !/(https?|wss?):\/\//.test(t.replaceAll('http://www.w3.org/', '')))],
  [`JavaScript total menor a 150 kB (${Math.round(js / 1000)} kB)`, js < 150_000],
  ['Sin mapas de código', archivos.every((f) => !f.endsWith('.map')) && texto.every(([, t]) => !t.includes('sourceMappingURL'))],
  ['Sin llaves ni secretos en el repositorio', enGit.every((f) => !/\.(jks|keystore|env|pem|p12)$|^firma\//.test(f))],
  ['Código de Android compactado con R8', /minifyEnabled true/.test(gradle)],
];
for (const [nombre, ok] of pruebas) console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}`);
if (pruebas.some(([, ok]) => !ok)) process.exitCode = 1;
