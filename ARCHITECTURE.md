# Arquitectura

## Módulos

- `src/domain`: tipos y funciones puras de métricas, progresión, planes de series y temporizador.
- `src/db/store.ts`: acceso local transaccional a IndexedDB, esquema, importación y exportación.
- `src/useData.ts`: estado React y cola de escrituras; actualiza la interfaz antes de completar cada escritura y muestra errores de almacenamiento.
- `src/pages`: pantallas de Inicio, Entrenar, Rutinas, Progreso y Ajustes.
- `scripts/generate-sw.mjs`: precaché de todos los archivos publicados en `dist`.

## Modelo

`Exercise` guarda identidad, grupos musculares, equipo, modalidad de carga, incremento y notas. `Routine` contiene referencias a ejercicios y configuración de cada movimiento. `Workout` guarda instantáneas completas de nombre, modalidad, equipo y objetivos por ejercicio; editar una rutina no cambia sesiones antiguas. Cada `WorkoutSet` conserva tipo, peso, repeticiones, RIR, RPE, descanso real, nota, calidad y estado de completado.

`src/domain/coach.ts` calcula metas desde sesiones finalizadas con la misma modalidad y equipo. Una primera sesión deja peso y repeticiones vacíos. Después propone una repetición más con la misma carga; dos sesiones consecutivas en el techo del rango, sin caída de rendimiento y con RIR/calidad adecuados cuando existen, permiten proponer el incremento configurado. En asistencia se reduce la ayuda; en Heavy Duty se progresa la serie principal y se conservan las aproximaciones. Una caída de repeticiones mantiene la carga y ajusta la meta. Las metas se escriben como valores **sin completar** en la sesión nueva; solo la confirmación explícita marca la serie como realizada. No cambió el esquema IndexedDB v2.

Las cargas se almacenan en kg. En la interfaz pueden mostrarse en lb. El volumen usa carga externa conocida; en ejercicios asistidos no se inventa el peso corporal. Para `por_lado`, se usa `2 × peso por lado + peso de barra configurado`, con barra de 0 kg si el usuario no la especificó. Las comparaciones por ejercicio restringen modalidad y equipo. El 1RM estimado usa Epley, `peso × (1 + repeticiones/30)`, sólo en series efectivas o al fallo de 1 a 10 repeticiones, y excluye asistencia y series sin carga. Los récords se recalculan a partir de sesiones finalizadas tras cada edición.

## Persistencia y actualizaciones

La base `repforge` tiene versión 2 y almacenes `exercises`, `routines`, `workouts`, `settings` y `meta`. Las migraciones de IndexedDB añaden almacenes sin borrar los anteriores. El sembrado inicial solo añade ejercicios y rutinas si ambos almacenes están vacíos; conserva datos de una base previa sin marca de sembrado. Las modificaciones se encolan y se escriben individualmente; la interfaz muestra escrituras pendientes y errores. El respaldo JSON lleva versión de esquema; la importación valida estructura, números e identificadores repetidos y se ejecuta en una sola transacción. La fusión añade solo IDs nuevos y conserva ediciones locales; el reemplazo borra los almacenes de datos en esa misma transacción. Antes de importar se descarga un respaldo previo.

La compilación genera un Service Worker con precaché. No activa automáticamente una versión nueva: la interfaz ofrece actualizar cuando no hay una sesión activa. El temporizador persiste `endsAt` y `remainingMs` para reconstruir el tiempo tras reabrir la aplicación. Sonido, vibración y Wake Lock son opcionales según disponibilidad del dispositivo.

## Evolución

El dominio no depende de React ni de un proveedor remoto. Un futuro adaptador de sincronización puede consumir y producir respaldos versionados. Un futuro asistente puede leer estadísticas derivadas, sin cambiar las reglas locales ni escribir cargas automáticamente.
