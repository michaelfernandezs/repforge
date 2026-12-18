# Pruebas — 17 de diciembre de 2026

## Estado para v0.1.0

El usuario ejecutó `npm run test:e2e` en su entorno local y comunicó **0 errores en 5,12 s**. La prueba completa cubre las recargas online y offline, la recuperación de ejercicio, serie y valores editados, el historial, las estadísticas, el respaldo y la actualización del Service Worker. Esta ejecución fue comunicada por el usuario; no se repitió dentro del sandbox. La instalación en Chrome Android y la URL real de Vercel siguen pendientes de verificación.

## Evidencia ejecutada

Los comandos se ejecutaron con `PATH=/home/michael/.nvm/versions/node/v24.22.1/bin:$PATH`.

| Comando | Resultado |
| --- | --- |
| `npm test` | 34/34 pruebas pasaron: métricas, respaldo, temporizador, primera sesión sin carga inventada, doble progresión, caída de rendimiento, Heavy Duty, ajuste de serie siguiente y validación estricta de repeticiones y peso |
| `npm run build` | TypeScript y Vite 8.3.8 pasaron; 41 módulos transformados; entrada 277,96 kB y 88,02 kB gzip; SW generado con 10 recursos |
| `npm run check:pwa` | Precaché completo y manifiesto con iconos 192/512 px |
| `npm run test:e2e` en sandbox | El intento inicial falló antes de abrir la página: el proceso hijo del servidor salió con código 1 sin salida capturada; el arranque directo de Vite confirma `listen EPERM` |
| `vite preview --configLoader runner --host 127.0.0.1 --port 4178` | `listen EPERM: operation not permitted 127.0.0.1:4178` |
| Arranque directo de Chrome con Playwright | `SIGTRAP` tras `crashpad ... setsockopt: Operation not permitted` |
| `npm ping --registry=https://registry.npmjs.org` | `EAI_AGAIN`; `getent hosts` no resolvió el dominio |

La compilación no mide inicio, memoria ni latencia de guardado en Android. `ldd /opt/google/chrome/chrome` no reportó bibliotecas faltantes. `playwright-core install --dry-run` mostró las rutas esperadas, pero no hay navegadores descargados en `~/.cache/ms-playwright`; se intentó el Chrome del sistema.

## Cobertura de navegador y pendientes Android

`tests/e2e.mjs` cubre primera sesión sin metas inventadas, rechazo de repeticiones decimales, confirmación explícita, precarga de la siguiente serie sin marcarla realizada, descanso automático, salto y regreso entre ejercicios, recargas online y offline con `context.setOffline(true)`, historial, estadísticas, respaldo y actualización SW. Aún deben comprobarse por separado: cierre inmediato tras serie, cierre inesperado, temporizador tras reapertura, importación inválida y repetida, migración IndexedDB, dos pestañas y actualización SW durante una sesión activa.

Para completar la validación del despliegue, repetir las rutas directas y la recarga offline en la URL HTTPS de producción y probar instalación y modo avión en Chrome Android. La prueba E2E local ya pasó.

## Recuperación de la posición activa — 17 de diciembre de 2026

`WorkoutPage` mantenía el ejercicio y la serie seleccionados solo en memoria. Al recargar, elegía la primera serie pendiente y podía dejar de mostrar la serie que el usuario estaba editando. Ahora guarda `activeExerciseId` y `activeSetId` en el mismo registro IndexedDB del entrenamiento. La selección de ejercicio o serie, la confirmación de una serie y la adición de una serie actualizan esa posición. Las sesiones existentes sin esos campos siguen usando la primera serie pendiente.

La prueba E2E espera explícitamente a que IndexedDB contenga la posición seleccionada antes de recargar. Comprueba también que una serie ya confirmada siga seleccionada tras la recarga, en vez de elegir la primera pendiente. En modo offline comprueba la recuperación del ejercicio y la serie, cambia el peso a 72 kg y las repeticiones a 11, espera a que ambos valores estén guardados y verifica los dos tras otra recarga. No se aumentó el timeout ni se quitaron las comprobaciones de persistencia.

Tras ese cambio pasaron `npm test` (34/34), `npm run build`, `npm run check:pwa` y `node --check tests/e2e.mjs`. En esa revisión no se intentó iniciar el servidor local; la ejecución posterior del usuario se describe abajo.

## Fallo de recursos al recargar offline — 17 de diciembre de 2026

El usuario ejecutó la E2E y aportó los artefactos de `test-results/e2e-2026-12-17T23-46-03-192Z`. La captura muestra una página blanca y `page.html` conserva únicamente `<div id="root"></div>`. La URL sigue siendo `/entrenar`. IndexedDB contiene el mismo entrenamiento activo antes y después de la recarga, con `activeExerciseId` y `activeSetId` apuntando a Press de banca, serie 2. El Service Worker sigue activado y controlando la página, con su caché presente. La consola registra `net::ERR_FAILED` para el JS y el CSS principales.

La traza muestra que el precaché solicitó esos recursos sin cabecera `Origin`, mientras que la página los solicitó con `Origin: http://127.0.0.1:4178`. El servidor respondió al precaché con `Vary: Origin`. La búsqueda normal de Cache Storage no coincidía con las solicitudes de la página; sin red, fallaba la carga del JS y CSS. El documento HTML sí llegó por la navegación offline, pero React no pudo iniciarse. Las instantáneas descartan pérdida de datos o de los IDs seleccionados; la aplicación no llegó a ejecutar su recuperación tras esa recarga.

`generate-sw.mjs` ahora consulta el caché activo con `ignoreVary: true` para las solicitudes GET del mismo origen y para el fallback de `index.html`. Se regeneró `dist/sw.js`. Pasaron `npm test` (34/34), `npm run build`, `npm run check:pwa` y la comprobación sintáctica del Service Worker generado. La nueva E2E del usuario superó las recargas offline, como se describe a continuación; no se cambió su timeout ni se retiraron verificaciones.

## E2E hasta historial — 17 de diciembre de 2026

Los artefactos de `test-results/e2e-2026-12-17T23-53-43-098Z` muestran que las recargas online y offline superaron la recuperación del ejercicio, la serie y los valores editados. La traza registra respuestas 200 del JS y CSS en las recargas offline y la consola no contiene errores. Tras finalizar, IndexedDB muestra el entrenamiento con estado `done`; la captura y `page.html` muestran su tarjeta visible en Historial.

El siguiente timeout se debió a `getByText('Rutina de prueba').first()`: tomó el `<option>` oculto del filtro de rutinas, anterior a la tarjeta visible. La E2E ahora busca la tarjeta `.card` que contiene el `<strong>` exacto, espera a que ese nombre sea visible y usa el enlace `Editar` dentro de la tarjeta. La misma búsqueda se aplica tras la actualización del Service Worker. También se hicieron exactas las esperas de «Mayor carga comparable» y «Vista previa». La posterior ejecución completa del usuario pasó sin errores.

## Revisión de publicación Vercel

`vercel.json` fija framework Vite, instalación con `npm ci`, build con `npm run build`, salida `dist`, rewrite SPA hacia `/index.html` y cabeceras que revalidan `sw.js` y el manifiesto y permiten cachear por largo tiempo los recursos con hash. Se validó su JSON y se comprobó que `dist` contiene el HTML, el SW, el manifiesto y ambos iconos. `package-lock.json` se regeneró sin enlaces ni rutas a `../bt3-web/node_modules`; `package.json` fija Node 24.x. El manifiesto declara `id`, inicio y alcance en `/`, modo `standalone` e iconos PNG reales de 192 y 512 px. El script `check:pwa` comprueba estos campos, las dimensiones PNG y el precaché. No se ejecutó una instalación limpia con `npm ci` en este entorno.

La revisión de `src/db/store.ts`, `src/useData.ts` y las llamadas de red del código confirmó que los datos de entrenamiento, rutinas, ejercicios y ajustes se guardan en IndexedDB. Cache Storage contiene archivos estáticos de la aplicación. No hay API, autenticación, sincronización, telemetría ni almacenamiento remoto de esos datos. `dist/`, `node_modules/`, `test-results/` y `.vercel/` están excluidos de Git. La configuración de rutas y cabeceras aún debe comprobarse en una implementación real de Vercel.
