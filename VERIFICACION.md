# Parámetros de verificación

Salen de dos videos que eligió el dueño del proyecto. `npm run verificar` revisa los marcados como automáticos, y GitHub no publica el APK si alguno falla.

## 1. Arranque rápido
Fuente: https://www.instagram.com/p/DefHIfUp_jw/

| Criterio | Cómo se cumple | Revisión |
|---|---|---|
| Cero peticiones de red antes de la primera pantalla | Datos y tipografía viajan con la app. Solo se conecta a GitHub para buscar versiones: al tocar el botón, o una vez al día en segundo plano | Automática (direcciones permitidas) |
| Mostrar primero lo guardado en el teléfono | La pantalla se pinta con el estado local | En el navegador |
| Lo que no es urgente va en segundo plano | Los avisos se programan después de pintar | Lectura del código |
| Medir el arranque | Marca `primera-pantalla` en `src/main.js` | Falta medir en el celular |
| App ligera | Menos de 150 kB de JavaScript | Automática |

El video también aconseja lanzar las peticiones en paralelo. Aquí no aplica: solo existe la de buscar versiones.

## 2. Dificultar que clonen la app
Fuente: https://www.instagram.com/p/DhWxjqcRG9c/

| Criterio | Cómo se cumple | Revisión |
|---|---|---|
| No entregar el código legible | JavaScript minificado y R8 en Android | Automática (R8) |
| No publicar mapas de código | `sourcemap: false` | Automática |
| No filtrar secretos | La llave vive en `firma/`, que Git ignora, y en los secretos de GitHub | Automática |
| Repositorio privado | **No se cumple, por decisión del dueño (2026-12-26):** el repositorio es público y cualquiera puede leer el código. Lo que sigue protegido es la llave de firma | Manual |
| Escudo BLA (`npx bla-agents harden .`) | **No aplicado.** Es código de terceros sin revisar que modifica el proyecto. El propio video dice que no frena a una IA insistente y que la app pesa más | Descartado por el dueño (2026-12-26) |
