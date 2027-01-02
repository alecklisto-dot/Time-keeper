# Time Keeper

Una app de Android para dedicarle tiempo todos los días a lo que te importa. Le pones a cada actividad una meta en minutos, la vas registrando y ves tu constancia en un calendario y un dashboard.

**[Descargar la última versión (APK)](https://github.com/alecklisto-dot/Time-keeper/releases/latest/download/time-keeper.apk)** para Android 8 o superior.

![Pantallas de Hoy, Calendario y Dashboard con actividades de ejemplo](docs/pantallas.png)

## Qué puedes hacer

- **Registrar como te acomode:** marca la actividad con un toque, usa el cronómetro o anota los minutos a mano.
- **Elegir los días de cada actividad.** Si el gym solo toca lunes, miércoles y viernes, el martes no te rompe la racha.
- **Ver tu mes de un vistazo.** Cada día se colorea según cuánto cumpliste, y al tocarlo ves el detalle.
- **Llevar tus tareas de la semana** por grupos y códigos de color, con partes, fecha de entrega y aviso 3 días y 1 día antes. Lo que no terminas pasa solo a la semana siguiente.
- **Seguir tus rachas,** tu avance de la semana y las horas que llevas en cada actividad.
- **Recibir avisos** cuando el cronómetro llega a tu meta, y un recordatorio por actividad a la hora que elijas.
- **Corregir lo de ayer** si se te olvidó registrarlo.

No pide cuenta. Solo usa internet para revisar en GitHub si hay una versión nueva. Tus datos se quedan en tu teléfono y puedes exportar un respaldo cuando quieras.

## Instalar

1. Abre el enlace de descarga desde tu celular.
2. Abre el archivo y acepta instalar desde el navegador. Android puede advertirte porque la app no viene de Play Store.
3. Cuando salga una versión nueva te llega una notificación; también puedes buscarla desde Dashboard. Se descarga e instala encima desde la misma app. **No desinstales la anterior:** se borrarían tus datos.

## Conviene saber

- Los recordatorios se programan para 14 días y se renuevan al abrir la app. Si pasas más tiempo sin abrirla, dejan de sonar.
- Algunas marcas retrasan los avisos para ahorrar batería. Si te pasa, quítale la restricción de batería a Time Keeper.

## Para desarrollar

Está hecha con JavaScript, [Vite](https://vite.dev) y [Capacitor](https://capacitorjs.com). Necesitas Node 24.

```sh
npm ci
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm test` | Prueba las reglas de metas, rachas y avisos |
| `npm run build` | Compila la parte web |
| `npm run verificar` | Revisa velocidad y seguridad de lo compilado |

Las reglas están en `src/logic.js`, las pantallas en `src/main.js` y lo que toca el teléfono en `src/device.js`. Hay más detalle en la [especificación](ESPECIFICACION.md) y en los [criterios de verificación](VERIFICACION.md).

<details>
<summary>Publicar tu propia copia</summary>

GitHub Actions compila, firma y publica el APK con cada cambio de código en `main`. Para que funcione en tu copia:

1. Crea tu llave de firma en Windows, con Java instalado: `powershell -ExecutionPolicy Bypass -File scripts\crear-llave.ps1`
2. En *Settings > Secrets and variables > Actions*, crea los secretos `KEYSTORE_BASE64` y `KEYSTORE_PASSWORD` con el contenido de los archivos del mismo nombre en `firma`.
3. Sube un cambio a `main`.

Guarda una copia de la carpeta `firma` en un lugar seguro. Sin esa llave no podrás publicar actualizaciones que se instalen encima.

</details>
