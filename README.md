# Time Keeper

App de Android para llevar tus actividades diarias con una meta de tiempo: checklist, cronómetro, calendario y dashboard. Sin cuentas y sin nube.

- [Especificación](ESPECIFICACION.md)
- [Parámetros de verificación](VERIFICACION.md)

## Publicarla en GitHub (una sola vez)

1. Crea la llave que firma la app, desde esta carpeta en PowerShell:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\crear-llave.ps1
   ```

   Guarda una copia de la carpeta `firma` en un lugar seguro. **Si la pierdes, no podrás actualizar la app sin desinstalarla, y eso borra tus datos.** Git la ignora, así que no se sube.

2. Crea un repositorio vacío en https://github.com/new. Elige **Private** si no quieres que copien el código.

3. En el repositorio, entra a *Settings > Secrets and variables > Actions* y crea dos secretos con el contenido de los archivos del mismo nombre en `firma`:
   - `KEYSTORE_BASE64`
   - `KEYSTORE_PASSWORD`

4. Sube el código, con la dirección de tu repositorio:

   ```powershell
   git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
   git push -u origin main
   ```

Cada cambio que subas a `main` pasa las pruebas, compila el APK y lo publica en *Releases*.

## Instalarla en el celular

Abre *Releases* desde el navegador del celular con tu sesión iniciada, descarga `time-keeper.apk` y ábrelo. Android te pedirá permiso para instalar desde el navegador. Requiere Android 8 o superior.

## Desarrollo

Requiere Node 24.

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala las dependencias |
| `npm run dev` | Abre la app en el navegador (sin avisos) |
| `npm test` | Prueba las reglas de metas, rachas y avisos |
| `npm run build` y `npm run verificar` | Compila y revisa los parámetros |

- `src/logic.js`: reglas, sin pantalla ni Android.
- `src/device.js`: guardado, avisos y respaldo.
- `src/sonidos.js`: sonidos (los archivos están en `src/sonidos`).
- `src/main.js` y `src/style.css`: pantallas.

## Límites conocidos

- Los recordatorios se programan con 14 días de anticipación y se renuevan al abrir la app. Si pasas más de 14 días sin abrirla, dejan de sonar.
- Los datos viven en el teléfono. Android puede incluirlos en su copia de seguridad de Google si la tienes activa; aun así, exporta un respaldo de vez en cuando.
- Algunas marcas retrasan avisos para ahorrar batería. Si te pasa, quita la restricción de batería a Time Keeper.
