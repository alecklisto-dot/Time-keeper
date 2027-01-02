# Time Keeper: especificación

Los puntos marcados con (supuesto) los propuso Claude en la entrevista y no fueron corregidos, pero tampoco confirmados uno por uno.

## 1. Objetivo del proceso
Registrar actividades diarias con una meta de tiempo cada una, y ver la constancia en un calendario y un dashboard.

## 2. Usuario
Una sola persona, en un celular Android. Sin cuentas ni nube: los datos viven en el teléfono.

## 3. Flujo paso a paso
1. Crear una actividad: nombre, meta en minutos, días de la semana, color y recordatorio opcional.
2. Cada día, la pestaña Hoy muestra las actividades que tocan.
3. Registrar de tres formas, que suman al mismo total del día (supuesto):
   - Marcar rápido: completa la meta con un toque.
   - Cronómetro: cuenta el tiempo real.
   - Tiempo personalizado: minutos anotados a mano.
4. Revisar el avance en Calendario y Dashboard.

## 4. Inputs
De fábrica no trae actividades. Ejemplos de uso:
- Inglés: 60 min, todos los días
- Gym: 60 min, lunes, miércoles y viernes
- Leer: 20 min, todos los días (supuesto)

## 5. Outputs
- **Hoy:** checklist con avance por actividad y porcentaje del día.
- **Calendario:** cada día coloreado según su porcentaje; al tocarlo, detalle por actividad.
- **Dashboard:** rachas por actividad, porcentaje de la semana y horas totales por actividad.

## 6. Reglas principales
- Porcentaje del día = minutos hechos / minutos meta. Cada actividad aporta como máximo su meta, así que el día no pasa de 100% (supuesto).
- El tiempo extra sí suma a las horas totales (supuesto).
- La racha cuenta días programados cumplidos al 100%. Los días que no tocan no la rompen; un día a medias sí (supuesto).
- Solo se puede registrar o corregir hoy y ayer.
- El cronómetro avisa al llegar a la meta y sigue contando hasta que se detiene.
- Cada actividad puede tener su recordatorio, a la hora elegida; solo suena los días que toca y si falta completarla.
- Sonidos cortos al marcar, iniciar el cronómetro, guardar tiempo, completar el día, cambiar de pestaña y tocar botones. Se apagan en Dashboard.
- Botón para buscar actualización y revisión diaria en segundo plano, con una notificación por versión nueva. La app la descarga, muestra el avance y abre el instalador de Android.
- Transiciones de menos de medio segundo. No se muestran si el celular tiene activado reducir o quitar animaciones.

### Tareas (acordado el 2027-01-02)
Son lo que se hace una vez; lo que se repite es una actividad. No miden tiempo ni cambian porcentajes, rachas u horas.
- **Hoja semanal**, de domingo a sábado. Lo pendiente pasa solo a la semana nueva con `→`; las hojas anteriores quedan como estaban y solo se consultan.
- **Estados:** pendiente, `*` urgente, `-` en espera (no depende de mí: pasa de semana, pero no sale en Hoy ni avisa) y hecha (tachada).
- **Grupos con color y códigos** creados en la app. Un código en uso se archiva, no se borra.
- **Partes:** un solo nivel. Tachar la última cierra la tarea y tachar la tarea cierra sus partes; deshacer devuelve solo las que se cerraron así.
- **Hoy** y Resumen diario muestran urgentes, vencidas y lo que vence en 3 días.
- **Aviso** 3 días y 1 día antes, a las 7:00 p. m. (se cambia en Dashboard), una sola notificación por día.

### Nano (acordado el 2027-01-02)
Sale solo en Hoy, con una frase que cambia cada día y al tocarla. Se oculta en Dashboard. Su expresión sigue este orden:
1. **Cronómetro:** hay uno corriendo.
2. **Alerta:** hay una tarea urgente, vencida o que vence hoy o mañana.
3. **Sonrisa:** el día va al 100%, o no toca nada y ya están hechas las tareas de Hoy.
4. **Apenada:** hoy no toca ninguna actividad.
5. **Serena:** lo demás, también cuando aún no hay actividades.

## 7. Excepciones y casos límite
- Cronómetro olvidado: al doble de la meta se detiene y pregunta cuánto se hizo de verdad (supuesto).
- Cambiar la meta aplica desde hoy; los días pasados conservan su meta anterior.
- Dejar una actividad la archiva: sale del checklist, conserva su historial y se puede reactivar.
- Eliminar una actividad pide confirmación y borra también su historial. Eliminar actividades, tareas y registros de tiempo se confirma manteniendo presionado.
- Mantener presionada una actividad abre un menú rápido para editarla o eliminarla.
- Deslizar el dedo a los lados cambia de pestaña.
- Solo corre un cronómetro a la vez, y su tiempo cuenta para el día en que empezó, aunque cruce la medianoche (supuesto).
- El cronómetro debe seguir bien con el celular bloqueado o la app cerrada.

## 8. Criterios de calidad
Ejemplo de referencia, un miércoles:

| Actividad | Hecho | Meta |
|---|---|---|
| Inglés | 60 | 60 |
| Gym | 0 | 60 |
| Leer | 10 | 20 |

Resultado: 50% (70 de 140 min), día a medio color.

## 9. Riesgos o ambigüedades pendientes
- Estilo: minimalista, un color por actividad, claro u oscuro según el celular (supuesto).
- Pérdida del teléfono: se cubre con exportar e importar un respaldo en archivo (supuesto).
- Algunos fabricantes de Android retrasan avisos para ahorrar batería.

## 10. Siguiente acción
Subir el repositorio a GitHub e instalar el APK. Ver README.md y VERIFICACION.md.
