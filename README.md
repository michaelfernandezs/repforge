# RepForge

Entrenador local de fuerza e hipertrofia. RepForge propone el siguiente ejercicio, peso, repeticiones y descanso a partir del historial. Los datos se guardan en IndexedDB del navegador; no hay cuenta, servidor ni telemetría.

## Estado

El entrenamiento guía un ejercicio y una serie a la vez. Propone valores comparables, permite ajustarlos y solo registra una serie tras pulsar **Confirmar serie**. La prueba E2E completa pasó en Chrome local, incluidas recargas online y offline, recuperación de la posición y actualización del Service Worker. El usuario informó **0 errores en 5,12 s**. Las 34 pruebas de dominio, la compilación y la comprobación estática de la PWA también pasan. La instalación en Android y el despliegue en Vercel aún requieren comprobación en el dispositivo y dominio reales; consulta [TESTING.md](TESTING.md).

## Desarrollo

Requiere Node 24.x.

```bash
npm ci
npm run dev
npm test
npm run build
npm run check:pwa
npm run preview
npm run test:e2e
```

La PWA y la prueba offline requieren una compilación de producción servida en `localhost` o HTTPS.

## Publicación en GitHub y Vercel Hobby

El repositorio contiene una aplicación estática Vite. [vercel.json](vercel.json) fija `npm ci`, `npm run build`, salida `dist`, un rewrite de las rutas de React a `index.html` y cabeceras de caché para el Service Worker, el manifiesto y los recursos con hash, conforme a la [guía de Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite). El build genera `dist/sw.js`; no hay funciones de Vercel, backend, variables de entorno ni servicios de pago.

1. Publica este código en un repositorio de tu cuenta personal de GitHub. `node_modules/`, `dist/`, `test-results/`, `.vercel/`, `.env.local` y `.env.*.local` están excluidos de Git. [Vercel Hobby](https://vercel.com/docs/plans/hobby) está destinado a uso personal y no comercial; [no permite desplegar un repositorio privado de una organización de GitHub](https://vercel.com/docs/git).
2. En Vercel, importa el repositorio como proyecto **Vite** bajo tu cuenta Hobby. Usa la raíz del repositorio; `vercel.json` establece los comandos y la salida. `package.json` fija Node 24.x. No configures base de datos, variables de entorno ni funciones.
3. Tras desplegar, abre directamente `/entrenar`, `/rutinas`, `/progreso` y `/ajustes` en la URL HTTPS de producción. Comprueba que `/sw.js` y `/manifest.webmanifest` responden y que el navegador indica que la app está lista sin conexión. Prueba una sesión y una recarga offline en ese mismo origen antes de instalarla en Android.

La instalación en Chrome Android usa el manifiesto con `id`, `start_url` y `scope` en `/`, modo `standalone` e iconos PNG de 192 y 512 px aptos para máscara, de acuerdo con los [requisitos de instalación de Chrome](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest/). Abre la URL de producción con conexión, espera a que el Service Worker termine de almacenar los recursos y usa **Instalar aplicación** en el menú de Chrome. Después prueba el modo avión y exporta un respaldo JSON desde Ajustes.

Los datos de entrenamientos, rutinas, ejercicios y ajustes se guardan únicamente en IndexedDB del origen del navegador. El Service Worker usa Cache Storage solo para archivos de la aplicación. Una URL de vista previa y el dominio de producción tienen almacenes distintos; cambiar de dominio, borrar datos del navegador o desinstalar la PWA puede dejar el historial inaccesible. Exporta un respaldo antes de cambiar de origen y vuelve a importarlo allí.

## Funciones actuales

- Biblioteca inicial de 29 ejercicios, categorías musculares, favoritos, archivo y restauración, y campos de máquina y carga.
- Cuatro rutinas editables, duplicación, días, orden, superseries y objetivos de series, repeticiones, RIR y descanso.
- Entrenamiento guiado con rutina sugerida, un ejercicio a la vez, metas de cada serie derivadas del historial, ajustes rápidos y confirmación de una pulsación. El descanso comienza al confirmar; se puede saltar y volver a ejercicios.
- Primera sesión sin pesos inventados: se pide peso y repeticiones reales; las siguientes series pueden tomar esa referencia sin quedar confirmadas automáticamente. RIR, RPE, notas y calidad están en opciones secundarias.
- Doble progresión con dos sesiones consistentes antes de proponer subir carga, revisión de caídas, estancamientos y serie principal Heavy Duty.
- Historial editable y borrable con confirmación, calendario, estadísticas por ejercicio, récords recalculados desde el historial, recuento muscular directo e indirecto y sugerencias explicadas.
- Exportación JSON y CSV, importación con vista previa y fusión idempotente que conserva IDs locales, respaldo previo al reemplazo, almacenamiento persistente cuando el navegador lo concede.
- Herramientas de discos, 1RM, macros y conversión kg/lb.

## Límites actuales

La aplicación usa IndexedDB nativo, un Service Worker generado en la compilación, barras CSS e iconos SVG. No se han incorporado Dexie, Workbox, Recharts, Lucide ni shadcn/ui. La validación de instalación y recuperación en Android sigue pendiente.

No se implementaron sincronización ni asistente de IA; los datos y reglas están aislados de la interfaz para permitir integrarlos de forma opcional después.
