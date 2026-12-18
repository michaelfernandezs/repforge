# Roadmap y auditoría — 17 de diciembre de 2026

`Implementado` describe código revisado; `verificado` requiere una prueba ejecutada. La compilación y las pruebas puras no demuestran funcionamiento offline en Android.

| Área | Estado comprobado | Pendiente para cerrar |
| --- | --- | --- |
| Entrenador guiado | Un ejercicio a la vez, rutina sugerida, metas por serie, valores anteriores, botones de ajuste, confirmación explícita, descanso automático, navegación y progreso implementados; reglas puras y E2E local aprobadas | Validar accesibilidad táctil y persistencia offline en Android |
| Modelo local | Tipos, instantáneas históricas, esquema IndexedDB v2, sembrado que conserva datos existentes y respaldo transaccional implementados | Migración v1→v2 y recuperación tras cierre forzado en Chrome |
| PWA | Manifiesto, iconos y precaché de 10 recursos implementados; E2E local completa aprobada, incluidas recargas offline y actualización del Service Worker | Probar rutas, cabeceras y primera instalación en Vercel; actualización durante sesión y Android |
| Biblioteca y rutinas | 29 ejercicios, 4 plantillas, favoritos, archivo, días, orden y superseries en código | Flujo completo de creación y edición en navegador |
| Entrenamiento | Inicio libre o desde rutina, series, notas, recuperación por IndexedDB, temporizador por marcas de tiempo y Wake Lock opcional en código; entrada decimal y repeticiones enteras validadas | Cierre inmediato, reinicio tras fallo, teclado Android y temporizador real offline |
| Historial y progreso | Edición, calendario, filtros, récords recalculados, volumen, 1RM, seguimiento muscular y comparaciones en código; reglas puras probadas | Validación visual y de persistencia en navegador; grandes volúmenes de datos |
| Heavy Duty y estancamiento | Aproximaciones separadas de la serie principal, tipos especiales, comparación de serie principal, doble progresión consistente y detección de estancamiento en código; reglas puras probadas | Flujo E2E con sesiones reales y revisión de recomendaciones |
| Herramientas | Discos, 1RM, macros y conversión implementados; cálculos puros probados | Validación de interfaz y teclado Android |
| Respaldo | Exportación JSON/CSV, importación transaccional, validación de IDs y números, fusión idempotente sin sobrescribir IDs locales implementadas | Probar archivos inválidos, duplicados y recuperación en navegador |
| Dependencias solicitadas | IndexedDB nativo, SW propio, barras CSS e iconos SVG cumplen una función básica | Evaluar Dexie, Workbox/Vite PWA Plugin, Recharts, Lucide y shadcn/ui cuando npm esté disponible; sustituir solo donde mejoren fiabilidad, accesibilidad o mantenimiento |

## Bloqueos observados

- Node v24.22.1 y npm 11.19.1 están instalados fuera del `PATH` de esta sesión. `node_modules` es un enlace a otro proyecto de solo lectura. Vite fallaba con `EROFS` al escribir `.vite-temp`; el modo `--configLoader runner` permite compilar y probar sin escribir allí.
- `getent hosts registry.npmjs.org` no devuelve dirección; `npm ping` falla con `EAI_AGAIN`. La comprobación elevada se interrumpió, por lo que no hay base para afirmar que el registro funcione fuera del sandbox. No hay paquetes solicitados en el caché local.
- Dentro del sandbox, abrir `127.0.0.1` falla con `listen EPERM` y `npm run test:e2e` no llega a Chrome. El usuario sí ejecutó la E2E desde su terminal.
- Google Chrome 159.0.8154.58 existe y `ldd` no muestra bibliotecas faltantes. Playwright Core 1.58.2 está instalado, pero su caché de navegadores está vacío. El arranque de Chrome desde Playwright termina con `SIGTRAP` después de `crashpad ... setsockopt: Operation not permitted`.

## Riesgos abiertos

1. IndexedDB confirma escrituras de forma asíncrona. Un cierre forzado antes de completar la transacción puede perder el último cambio. La interfaz ahora indica escrituras pendientes y errores, pero falta una prueba real de cierre inmediato y recuperación.
2. El estado React es optimista. Un fallo de escritura deja valores visibles hasta recargar; el mensaje de error informa que deben recuperarse los datos confirmados. Falta una estrategia de reintento o reversión comprobada.
3. Dos pestañas que editen el mismo entrenamiento pueden sobrescribir cambios entre sí; no hay bloqueo entre pestañas.
4. La entrada decimal de carga conserva el texto mientras se edita y acepta coma o punto, pero falta verificar el teclado Android real.
5. La E2E local completa pasó en Chrome de escritorio; falta validar instalación y actualización en Android y el dominio real de Vercel.

El usuario comprobó manualmente que la compilación previa abría sin conexión y permitía iniciar una sesión. Esto no verifica el nuevo flujo ni la persistencia de series.

## Siguiente fase verificable

1. Verificar rutas directas, cabeceras, instalación y recuperación offline en el despliegue HTTPS de Vercel.
2. Añadir pruebas de IndexedDB v1→v2, escritura interrumpida, importación y actualización SW en navegador.
3. Probar instalación, modo avión y actualización en Chrome Android; medir inicio, memoria y latencia de guardado.
4. Instalar y evaluar las dependencias solicitadas con un registro accesible y un `node_modules` propio del proyecto.
