# Decisiones técnicas — 17 de diciembre de 2026

| Decisión | Evidencia y motivo | Revisión |
| --- | --- | --- |
| Calcular metas sin cambiar el esquema v2 | Las metas se derivan del historial y se copian a series sin completar; así se conservan respaldos y entrenamientos previos | Validar con datos reales migrados |
| Exigir confirmación explícita de cada serie | Precargar una meta no equivale a registrar un resultado; el botón confirma y arranca el descanso | Verificar cierre inmediato y doble pulsación en navegador |
| Pedir peso y repeticiones en la primera sesión | No hay base para inferir una carga inicial; la primera serie confirmada puede sugerir la siguiente sin confirmarla | Verificar claridad del flujo en Android |
| Subir carga tras dos sesiones consistentes | Evita incrementos por un único buen día; RIR y calidad solo influyen cuando están registrados | Revisar resultados con historiales variados |
| Mostrar un ejercicio a la vez | Reduce la interacción durante el entrenamiento y mantiene acceso a series y ejercicios anteriores | Medir usabilidad con una mano |
| Mantener kg como unidad canónica | Evita alterar historial al cambiar kg/lb; las pruebas de conversión pasan; la entrada de carga acepta coma o punto y los valores previos se convierten a la unidad visible | Verificar teclado Android |
| Guardar instantáneas de ejercicio en cada sesión | Editar una rutina no modifica el historial | Probar edición histórica en navegador |
| Recalcular récords desde sesiones finalizadas | Editar o eliminar una sesión no deja marcas derivadas obsoletas | Medir con historial grande |
| Conservar IndexedDB nativo y SW propio por ahora | Compilan y el precaché está completo; npm no resuelve DNS. Reescribirlos antes de pruebas de navegador añadiría riesgo sin evidencia de mejora | Evaluar Dexie y Workbox/Vite PWA Plugin con npm disponible |
| Mantener barras CSS e iconos SVG locales por ahora | No dependen de red y son pequeños; Recharts y Lucide no están en caché | Evaluar accesibilidad y utilidad de bibliotecas cuando puedan instalarse |
| Evaluar shadcn/ui después de prueba visual | Los formularios existentes funcionan a nivel de código y no hay acceso al paquete | Integrar componentes solo donde resuelvan problemas comprobados |
| Sembrar solo una base vacía | Una base migrada sin marca `seeded` podía sufrir sobrescritura de ejercicios o rutinas | Probar migración v1→v2 en Chrome |
| Fusionar respaldos sin sobrescribir IDs existentes | Una importación repetida es idempotente y conserva ediciones locales; se rechazan IDs duplicados dentro del archivo y dos sesiones activas distintas | Probar importación transaccional real |
| Mostrar escrituras pendientes y error de almacenamiento | El estado visual es optimista y no equivale a transacción confirmada | Añadir recuperación comprobada ante fallos |
| Diferir actualización SW durante sesión activa | Evita recargar la interfaz a mitad del entrenamiento | Verificar actualización offline y con sesión activa |
| Usar `--configLoader runner` | `node_modules` enlaza a un directorio de solo lectura y Vite fallaba con `EROFS` | Instalar dependencias propias cuando npm esté disponible |

No hay solicitudes externas en el flujo principal implementado. Esto se comprobó por lectura del código y del SW; falta verificarlo en red de navegador. Las reglas de progresión solo sugieren cambios y no modifican cargas automáticamente.
