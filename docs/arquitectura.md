# Stack y arquitectura

## 0. Decisiones aprobadas (fase 0)

| # | Decisión | Elección |
|---|---|---|
| 1 | Stack | Expo + React Native + TypeScript (Expo SDK 58) |
| 2 | Idioma de la biblioteca | ~150 ejercicios redactados en español; el resto con el texto original de free-exercise-db |
| 3 | ExerciseDB | Descartado (licencia de los GIF no libre) |
| 4 | Progresión en déficit | Modo prudente: +2,5 kg en pierna si la última sesión fue al RIR 0; nunca dos subidas seguidas |
| 5 | APK | EAS Build en la nube (perfil `preview`) |
| 6 | Copia de seguridad | JSON + opción ZIP con las fotos |

## Notas de implementación (fase 2)

- **Migraciones**: drizzle-kit genera el SQL en `drizzle/`; `scripts/build-migrations.mjs` lo incrusta en `src/db/migrations.ts`, que se aplica con `useMigrations` al arrancar. Así no hace falta ningún plugin de Babel y los tests usan el mismo SQL.
- **Datos iniciales** (`src/db/seed.ts`): son idempotentes. Crean el perfil (185 cm, 95 kg), la biblioteca (876 ejercicios de free-exercise-db + fichas en español) y la rutina por defecto. La biblioteca se reaplica al subir `LIBRARY_VERSION`, conservando los favoritos.
- **Apertura asíncrona** de la BD (`initDb`) antes de montar la navegación. `db` es un proxy hacia la instancia de Drizzle.
- **Tests**: Jest con `jest-expo`. Los tests de la base de datos usan `node:sqlite` en memoria con el driver `sqlite-proxy` de Drizzle.
- **Rotación de días**: el «día de hoy» es el siguiente al último entrenado. Con 4 días/semana se salta el día opcional.

## Notas de implementación (fase 3)

- **Sesión activa** (`src/app/sesion/index.tsx`): la base de datos es la fuente de verdad y cada cambio se guarda al instante, así que la sesión sobrevive si Android cierra la app. Solo puede haber una sesión abierta (`workout.ended_at` nulo).
- **Relleno con la última vez**: al empezar, cada serie de trabajo toma el peso y las reps de la serie equivalente de la última sesión terminada con ese ejercicio. Los calentamientos se calculan sobre el peso más alto (40/60/80 %, redondeado a 2,5 kg y con la barra como mínimo). Si repites lo mismo, basta un toque en ✓.
- **Temporizador**: guarda la hora de fin (`stores/restTimer.ts`) y programa una notificación local en el canal `descanso` (importancia máxima, vibración y sonido). Con la app abierta, esa notificación se suprime y `RestTimerWatcher` vibra. Al hacer ±15 s se reprograma.
- **Descanso**: el de la serie de trabajo es el del ejercicio en la rutina (si no hay, el del ejercicio y luego el del tipo); tras un calentamiento son 60 s.
- **Tema** centralizado en `src/ui/theme.ts`, con tests de contraste WCAG.

## Notas de implementación (fase 4)

- **Progresión** (`src/domain/progression.ts`, funciones puras con tests):
  - Se calcula al empezar la sesión a partir de las últimas 8 sesiones del ejercicio, sin contar las de descarga.
  - **Peso de trabajo**: el peso más repetido en las series de trabajo. Los calentamientos y drop sets no cuentan.
  - **Subir**: todas las series previstas en el techo del rango. Opción 4a: las series ya salen con el peso nuevo, las reps al mínimo y los calentamientos recalculados, y la tarjeta muestra «↑ +2,5 kg».
  - **Modo déficit**: si la pierna llegó al techo al límite (RIR 0, RPE ≥ 9,5 o serie al fallo), sube el incremento pequeño. Nunca hay dos subidas seguidas: la sesión siguiente a una subida se consolida.
  - **Mantener**: si no llegas al techo o fallas el mínimo, el peso **no baja**.
  - **Estancado**: tras 3 sesiones seguidas sin progreso (ni más peso, ni más reps al mismo peso, ni techo) se sugiere bajar un 10 % o cambiar de ejercicio. Solo se aplica si pulsas el botón.
- **Descarga**: se sugiere a las 6 semanas, se recomienda a las 8, y también se sugiere antes por fatiga (≥ 30 % de los ejercicios recientes con 2+ sesiones sin progreso, o RIR medio ≈ 0 en la semana). Dura 7 días con la mitad de series y el mismo peso. Se puede posponer una semana.
- **Récords**: peso máximo, 1RM estimado (Epley, ≤ 12 reps) y volumen por sesión. Se calculan al vuelo a partir del historial, así que borrar un entreno los corrige solos. La primera sesión de un ejercicio fija la base y no cuenta como récord. En la sesión se avisa en directo (trofeo en la serie, banner rojo y vibración).
- **Gráficas**: `src/ui/LineChart.tsx` con react-native-svg y los colores `chart` del tema.

## Notas de implementación (fase 5)

- **Registro rápido de peso** (`src/ui/QuickWeight.tsx`, arriba en Inicio): viene rellenado con el último peso. Si no hay ninguno, usa el peso inicial del perfil. Un registro por fecha: guardar dos veces el mismo día lo sustituye.
- **Gráficas**: peso diario como puntos grises y media móvil de 7 días como línea roja, con línea de objetivo y rangos de 1, 3, 6 meses o todo. Hay también una variante de IMC con la referencia en 25, y gráficas de perímetros (cintura por defecto).
- **Medidas**: cada fecha combina lo que se registre ese día. Un campo vacío no borra un valor anterior.
- **Fotos (decisión 5a)**: se guardan en `documentDirectory/progress-photos/`, privadas y fuera de la galería. Hay una por fecha y vista; si añades otra, sustituye a la anterior. El comparador permite elegir dos fechas cualquiera y cambiar entre frontal, lateral y espalda sin salir de la pantalla. Muestra la diferencia de peso (media de 7 días), de cintura y el tiempo transcurrido.
- **Resumen semanal** (Inicio y Progreso): entrenos de la semana, racha, cardio, peso medio y variación, cintura en 4 semanas y si vas en ritmo.
- **Racha**: semanas seguidas (de lunes a domingo) cumpliendo los días/semana del perfil. La semana en curso suma cuando se cumple y, mientras no se cumple, no rompe la racha.

## Notas de implementación (fase 6)

- **Fichas en español**: 154 (`src/data/curated.ts` + `curated2.ts`), con nombre, instrucciones, errores comunes y, en algunas, nota de técnica, tipo y descanso propio. Al subir `LIBRARY_VERSION` a 2 se reaplican en el primer arranque, sin perder favoritos ni ejercicios propios. Las fichas sin traducir muestran el texto original de free-exercise-db.
- **Vídeos de wger (decisión 6a)**: al abrir una ficha por primera vez, el móvil busca en `wger.de/api/v2/exerciseinfo/?name__search=…&language__code=en` (formato de wger ≥ 2.6, comprobado en su código fuente). Si el servidor fuera de una versión anterior, recurre a `exercise/search` + `video/`.
  - **Emparejado conservador** (`src/domain/wger.ts`, con tests): si el nombre no coincide claramente, no se asigna vídeo, porque es mejor ninguno que uno equivocado.
  - **Qué se guarda**: la URL, el autor y la licencia (que se muestran bajo el vídeo) y la fecha de búsqueda. Si no se encuentra vídeo, se vuelve a buscar a los 30 días; si falla la red, en la siguiente visita.
  - **Sin verificar desde el entorno de desarrollo**: `wger.de` está bloqueado ahí, así que esta búsqueda solo se ha probado con tests sobre respuestas de ejemplo.
- **Caché**: imágenes con expo-image (`cachePolicy="disk"`) y vídeos con la caché de expo-video (`useCaching`, máximo 400 MB, se descartan los menos usados). En *Ajustes → Almacenamiento y caché* se ve su tamaño y se puede vaciar.
- **Ejercicios propios**: tienen id `u_…`, foto propia en `documentDirectory/exercise-photos/` y se pueden editar. Solo se pueden borrar si no se usan en ninguna rutina ni en el historial.
- **Filtros**: por músculo, equipamiento, favoritos y «Mis ejercicios», combinables con la búsqueda sin tildes.

## Notas de implementación (fase 7)

- **Copia de seguridad** (`src/domain/backup.ts`, `src/repositories/backup.ts`, `src/services/backup.ts`):
  - **Formato**: JSON con `app`, `format`, `schemaVersion` (el número de migraciones) y todas las tablas salvo la caché. El ZIP (hecho con `fflate`, JS puro) añade las fotos de progreso y de ejercicios propios.
  - **Validación**: se rechazan archivos ajenos o de versiones más nuevas. Las copias de versiones anteriores se aceptan; las columnas que falten toman su valor por defecto.
  - **Importación (decisión 7a)**:
    1. Copia automática de los datos actuales en `documentDirectory/backups/` (se conservan 3).
    2. Se escriben las fotos del ZIP.
    3. Se borran las tablas en orden inverso y se insertan en orden, para respetar las claves ajenas.
    4. `runSeed`, para dejar el perfil y la biblioteca al día.
    5. Se reprograman los recordatorios.
  - **Tests**: hay uno de ida y vuelta que comprueba que exportar → importar en otra base de datos deja todas las tablas idénticas.
- **CSV**: separador «;», coma decimal y BOM UTF-8.
- **Recordatorios**: notificación semanal (`WEEKLY`) en el canal `recordatorios` por cada día activado. Al cambiar algo o restaurar una copia se cancelan y se vuelven a programar todos.
- **Calendario**: cuadrícula mensual empezando en lunes. Marca los días entrenados (relleno rojo), las descargas (borde rojo) y el cardio (punto). Al tocar un día se ven sus entrenos y su cardio.
- **Icono**: mancuerna roja sobre negro, con versión adaptativa y monocroma de Android. Se genera con un script de Pillow a partir de formas simples.

## Ronda de mejoras (después de la fase 7)

- **Plan semanal** (`src/domain/weekPlan.ts`, `src/repositories/plan.ts`):
  - **Días de entreno**: se eligen en Ajustes (`profile.training_weekdays`). Por defecto dependen de los días por semana: 4 → L-M-J-V; 5 → L-V.
  - **Rotación**: continúa desde el último entreno *de rutina* terminado. Un entreno libre ya no la reinicia, y saltarse un día no salta una sesión.
  - **Hoy**: si ya hay un entreno terminado hoy, está «completado» y la siguiente sesión va al próximo día de entreno, etiquetado «Mañana» o con el nombre del día.
  - **Fecha**: la de hoy se inyecta y se actualiza a medianoche y al volver a la app (`useToday`).
  - **Tests**: cubren terminar el entreno, cruzar la medianoche, saltarse un día, un día de descanso, el domingo y dos sesiones el mismo día.
- **Editar un entreno terminado** (`/sesion/editar/[id]`): reutiliza las tarjetas de la sesión. Al guardar o salir se descartan las series sin ✓ y se recalculan las kcal. Récords y progresión se derivan del historial, así que se recalculan solos.
- **Kcal** (`src/domain/kcal.ts`):
  - **Fuerza**: MET 3,5, 5 o 6 según el esfuerzo (RIR/RPE), la densidad (series por hora) y el volumen, por el peso más reciente y las horas efectivas (limitadas a 3,5 min por serie + 10 min, por si se olvida terminar la sesión).
  - **Cardio**: MET según el tipo y el ritmo.
  - **Almacenamiento**: se guardan en `workout.kcal`/`met` y `cardio_session.kcal`. Los entrenos anteriores se calculan una sola vez al arrancar.
- **Sugerencias semanales** (`src/domain/adapt.ts`, `src/repositories/adapt.ts`, tabla `routine_suggestion`):
  - **Cuándo**: se generan la primera vez que se abre la app cada semana, analizando las 2 semanas anteriores completas.
  - **Reglas**: refuerzo, avance y equilibrio.
  - **Límites**: los básicos son fijos. Como mucho 2 sugerencias por día de rutina y 4 por semana. Nunca el mismo ejercicio dos semanas seguidas, y nada se repite durante 4 semanas tras rechazarlo.
  - **Déficit y lesiones**: el modo déficit limita el volumen y se filtran las variantes de riesgo según las lesiones del perfil.
  - **Aplicación**: al aceptar se modifica la rutina. Si la rutina ha cambiado desde entonces, la sugerencia caduca. El historial (aceptadas, rechazadas y caducadas, con su motivo) está en *Rutinas → Historial de cambios sugeridos*.
- **Migración 0004** (aditiva): `routine_suggestion`, `profile.training_weekdays`, `workout.kcal/met` y `cardio_session.kcal`. La nueva tabla se incluye en la copia de seguridad.

## Ronda 2: discos, mover día, mapa muscular, compartir y superseries

- **Calculadora de discos** (`src/domain/plates.ts`, `src/ui/PlateSheet.tsx`): reparto voraz por lado según la barra del perfil y los discos disponibles (*Ajustes → Entrenamiento*, por defecto 25/20/15/10/5/2,5/1,25). Avisa si el peso no es exacto o queda por debajo de la barra. Se abre desde el menú del ejercicio.
- **Mover un día** (`src/ui/MoveDaySheet.tsx`, tabla `day_override`): «A mañana» o «Al siguiente día libre» marca el día de origen como descanso y el destino como entreno; la rotación se mantiene. «Deshacer cambios» borra los ajustes de la semana.
- **Mapa muscular semanal** (`src/domain/muscleMap.ts`): series efectivas por grupo (principal 1, secundario 0,5) frente al objetivo semanal. Está arriba en *Progreso → Fuerza*.
- **Compartir como texto** (`src/domain/shareText.ts`): desde el resumen del entreno, con `Share` de React Native (sin módulo nativo nuevo).
- **Superseries** (`src/domain/supersets.ts`): `superset_group` en rutina y sesión. Tras una serie se pasa al otro ejercicio sin descanso; al cerrar la ronda descansa el máximo del grupo.

## Ronda 3: plan de series automático

- **Rol del ejercicio** (`src/domain/setPlan.ts`): básico pesado, accesorio o aislamiento, deducido del ejercicio y editable (`exercise.role_override`). Esquemas: básico 3-4×5-8 (3 en déficit), accesorio 3×8-12, aislamiento 3×12-15. Se aplican al añadir el ejercicio o con «Aplicar esquema recomendado»; el plan no cambia series, rangos ni pesos de la rutina ni de la progresión.
- **Tipos de serie automáticos**: calentamiento 40/60/80 % solo en el primer básico de cada grupo muscular; serie top + descarga (−9 %, redondeado a 2,5 kg) opcional por básico; fallo o dropset (−22 % y −40 %, uno solo en déficit) solo en la última serie de aislamientos o máquinas, nunca en básicos ni en movimientos de riesgo, y como mucho 2 por sesión (1 en déficit, 0 en semana 1, semana 4 y descarga). Las lesiones del perfil bloquean las técnicas en los grupos afectados.
- **Mesociclo de 4 semanas**: RIR objetivo por semana y rol (S1 ≈3, S2 ≈2, S3 ≈1-2, S4 descarga). La semana 4 activa la descarga existente. Tras un fallo o RIR 0 en un básico, la sesión siguiente sube 1 el RIR objetivo y no hace serie top. «Empezar mesociclo esta semana» reinicia la cuenta.
- **Explicación**: el «?» de cada ejercicio muestra el porqué del esquema y de cada serie (`workout_exercise.plan_note`). El RIR objetivo sale como placeholder en la serie (`workout_set.target_rir`).
- **Modo manual**: *Ajustes → Entrenamiento → Plan automático de series* (activo por defecto). Desactivado, la sesión se crea como antes. Las series ya hechas nunca se modifican.
- **Migración 0005** (aditiva): `profile.available_plates/auto_set_plan/meso_start`, `exercise.role_override`, `routine_exercise.top_set`, `workout_exercise.role/plan_note`, `workout_set.target_rir` y la tabla `day_override` (incluida en la copia de seguridad).

## Ronda 4: cardio, gasto energético y nutrición

### Fase A · Cardio
- **Bug**: un ejercicio de cardio de la biblioteca (p. ej. «Caminar en cinta») añadido a un entreno se guardaba como series de fuerza. No contaba como cardio, y en las kcal de fuerza apenas sumaba, porque la duración efectiva se limita por series. Ahora:
  - elegirlo en la sesión abre el registro de cardio vinculado al entreno;
  - los que ya se guardaron así aparecen en *Entrenar* para convertirlos;
  - `computeWorkoutKcal` excluye los ejercicios de categoría cardio.
  - Además, el resumen semanal se quedaba con la fecha de apertura (ahora usa `useToday`) e Inicio no mostraba el cardio del día (*Actividad de hoy*).
- **Fórmulas** (`src/domain/cardio.ts`):
  - ACSM para caminar (≤ 6,5 km/h) y correr (≥ 8 km/h), con interpolación lineal entre ambas;
  - kcal = VO2 × kg × min / 1000 × 5;
  - el resto de tipos usa MET por tipo e intensidad;
  - la velocidad se calcula desde distancia o ritmo.
- **Migración 0006**: `cardio_session.speed_kmh/incline_pct/intensity/met/kcal_method`. Los registros antiguos (`kcal_method` null) se recalculan una vez (marca `kcal_backfill_v2`), aprovechando «5 km/h» o «12 %» si están en las notas.

### Fase B · Gasto y objetivo (`src/domain/energy.ts`, `src/repositories/energy.ts`)
- **Basal**: Mifflin-St Jeor con el peso más reciente. Si faltan la edad o el sexo, no se calcula y se piden.
- **Gasto del día**: basal × factor (sedentario 1,2 / ligero 1,3 / activo 1,45) + ejercicio **neto**. Las kcal brutas de cada actividad se reducen en lo que el factor ya asigna a esos minutos (minutos ≈ kcal × 60 / (MET × kg)), para no contarlas dos veces.
- **Objetivo**: gasto de un día medio (con el ejercicio neto medio de los 14 días anteriores) − déficit.
  - El déficit sale del ritmo: 0,5-0,75 kg/sem según el objetivo, o el elegido; 7700 kcal/kg.
  - El déficit nunca pasa del 25 % del gasto.
  - Suelo: max(basal, 1.500). Si un objetivo manual queda por debajo, se avisa y se propone uno más suave.
- **Macros**: proteína 2 g/kg y grasas 0,7 g/kg (editables); el resto, hidratos.
- **Ajuste adaptativo**:
  - Compara la media de 7 días del peso al principio y al final de las 3 últimas semanas con el balance «ingesta − gasto estimado».
  - Necesita ≥ 14 días con ingesta y ≥ 3 pesajes en cada extremo.
  - Si la diferencia es ≥ 100 kcal, propone un ajuste de como mucho ±300 kcal (tabla `energy_adjustment`).
  - Nunca se aplica solo, y no vuelve a proponer durante 14 días después de decidir.
- **Migración 0007**.

### Fase C · Diario (`src/domain/nutrition.ts`, `src/repositories/foods.ts`, `src/repositories/diary.ts`)
- **Tablas**:
  - `food` guarda la lista básica, los productos cacheados de Open Food Facts, los alimentos propios y las recetas (`source`). Los valores van por 100 g. `edited` protege lo editado frente a las actualizaciones de la lista y `archived` oculta los borrados.
  - `recipe_item` guarda los ingredientes de las recetas.
  - `diary_entry` guarda una instantánea de los valores, así que editar o borrar un alimento no cambia el historial.
- **Lista básica**: 248 alimentos generados desde USDA SR28 (`scripts/build-foods.mjs`). Se cargan de forma idempotente en `runSeed` (`BASE_FOODS_VERSION`).
- **Open Food Facts** (`src/services/openFoodFacts.ts`): búsqueda en es.openfoodfacts.org y producto por código (API v2), con User-Agent propio y tiempo límite de 10 s. Sin conexión, la app funciona con los alimentos locales y los cacheados.
- **Escáner**: `expo-camera` (`CameraView` con EAN-13/EAN-8/UPC). Primero busca en local y después en Open Food Facts. Si no encuentra el producto, se crea a mano con ese código.
- **Copias**: las tablas nuevas van en la copia JSON/ZIP, y hay CSV de comidas, alimentos, recetas, objetivos y ajustes. Hay tests de ida y vuelta.
- **Migración 0008**.

### Fase D · Recomendador (`src/domain/mealPlanner.ts`)
- **Exclusiones**: se aplican siempre (`no_gusta`, `alergia` y las preferencias de dieta por etiquetas o categoría).
- **Papel de cada alimento**: proteína (≥ 35 % de las kcal de proteína), hidrato, verdura, fruta o grasa.
- **Plantillas**: por comida.
- **Ingredientes**: si hay alimentos marcados de un tipo (en casa, me gusta o favorito), se combinan esos; si no, una lista de alimentos habituales.
- **Raciones**:
  - la fuente principal cubre la proteína (el resto aporta como mucho un 25 %);
  - la grasa entra si cabe;
  - el hidrato completa las kcal;
  - la verdura y la fruta van fijas por volumen;
  - todo se limita a gramos razonables.
- **Puntuación**: error de proteína y kcal, exceso de kcal, saciedad (proteína, fibra y gramos por kcal) y preferencias. Se eligen 3 opciones con proteína distinta, penalizando que se repita el resto.
- **Objetivo por comida**: el reparto 25/35/10/30 entre las comidas aún sin registros.
- **Compartir**: `dayPlanText`.
- **Migración 0009**: `food.pref/in_pantry` y `profile.diet_flags`.

### Nativo
- Módulo nativo nuevo: `expo-camera` (escáner). Funciona en Expo Go; el APK hay que recompilarlo.
- Permiso Android: `CAMERA`, que se pide solo al abrir el escáner. `RECORD_AUDIO` sigue bloqueado.

## Ronda 5: rutinas, descanso nativo, mapa muscular, máquina ocupada, copias y correr

- **Rutinas** (`src/domain/sessionPicker.ts`, `src/repositories/sessions.ts`, `src/data/sessionLibrary.ts`):
  - **Cola por ciclos**: `routineQueue` sustituye a «siguiente tras el último hecho». En cada vuelta se hacen todos los días; si haces otra sesión, la que tocaba queda pendiente. Las sesiones de la biblioteca o de otras rutinas no mueven la cola.
  - **Biblioteca**: 24 sesiones (8 tipos × A/B/C) en una rutina inactiva (`routine.is_library`), editable y duplicable. `routine_day.category` sirve para filtrar.
  - **Sugerencias**: puntúa cada sesión por los días sin entrenar de sus grupos musculares (media ponderada por series, con tope de 14 días) y penaliza los grupos entrenados hace menos de 2 días.
  - **Migración 0010**.
- **Temporizador de descanso nativo** (`modules/rest-timer`, módulo local de Expo en Kotlin):
  - **Notificación fija**: `Notification.Builder` con `setUsesChronometer` y `setChronometerCountDown`, y acciones −15 s/+15 s/Saltar vía `BroadcastReceiver`, así que funcionan con la app cerrada.
  - **Alarma**: `setAlarmClock` (exacta, sin retrasos en Doze). Al terminar publica una alerta en un canal de importancia alta con sonido de alarma (`USAGE_ALARM`), vibración y `fullScreenIntent`.
  - **Android 16**: pide la promoción (Live Update) y `ProgressStyle` por reflexión.
  - **Estado**: se guarda en SharedPreferences. JS lo lee al volver a la app y escucha `onChange`. En Expo Go sigue el temporizador anterior (expo-notifications).
  - **Permisos nuevos**: `USE_FULL_SCREEN_INTENT` y `POST_PROMOTED_NOTIFICATIONS`.
  - **Compilación**: el Kotlin del motor y del receptor se compila contra el framework de Android 16 (android-all de Robolectric). El puente `RestTimerModule` sigue los patrones de los módulos de Expo instalados.
- **Mapa muscular** (`src/domain/bodyMap.ts`, `src/ui/MuscleFigure.tsx`):
  - **Figura**: react-native-body-highlighter (MIT), dibujada en SVG con react-native-svg.
  - **Zonas**: cada músculo de free-exercise-db se asigna a una zona; principal en rojo fuerte, secundario en suave.
  - **Semanal**: series por zona frente a su objetivo.
  - **Descuidados**: menos de la mitad del objetivo y 7 o más días sin trabajarlos como principal.
- **Máquina ocupada** (`src/domain/equivalents.ts`):
  - **Puntuación**: músculos principales compartidos, mismo tipo de ejercicio, otro equipamiento, ya hecho antes, con ficha en español o favorito.
  - **Series**: al cambiar salen con la última vez del ejercicio nuevo; sin historial, con las repeticiones mínimas del rango.
- **Copia automática de Android** (`plugins/withAutoBackup.js`):
  - **Contenido**: `files/SQLite`, bases de datos y preferencias; sin fotos, por el límite de 25 MB.
  - **Consistencia**: checkpoint del WAL al pasar a segundo plano.
  - **Detección de restauración**: un marcador fuera de la copia frente al `install_id` guardado en la base de datos.
  - **Recordatorio semanal de exportar**: `profile.backup_reminder_*`, migración 0011.
- **Plan de correr** (`src/domain/runPlan.ts`, `src/stores/runTimer.ts`):
  - **Plan**: 10 semanas × 3 sesiones, cada una con 5 min de calentamiento y 5 de vuelta a la calma.
  - **Temporizador**: guarda la hora de inicio y las pausas, avisa en primer plano con vibración y programa una notificación por tramo para cuando el móvil está bloqueado.
  - **Registro**: cada sesión se guarda como cardio «Correr» con `run_plan_key`, y los días previstos aparecen en el calendario.
  - **Migración 0012**.

---

# Propuesta original (fase 0)

## 1. Stack recomendado

| Capa | Elección | Motivo |
|---|---|---|
| Framework | **React Native + Expo (SDK estable más reciente) + TypeScript** | Un solo código, APK instalable con EAS Build o con Gradle en local, y pruebas rápidas en el móvil |
| Navegación | **expo-router** (pestañas + pilas) | Navegación basada en archivos y con tipos |
| Base de datos | **expo-sqlite + Drizzle ORM** (con migraciones) | SQLite local, consultas con tipos y migraciones versionadas para no perder datos al actualizar |
| Estado | **Zustand** para la sesión activa y el temporizador; consultas directas a SQLite para el resto | Ligero; la sesión activa se guarda en la BD en cada serie, así que no se pierde si Android cierra la app |
| UI | Componentes propios con tema oscuro y botones grandes (mín. 56 dp) + **react-native-reanimated** | Al estilo de Hevy/Strong, rápido de usar con una mano |
| Gráficas | **victory-native** (Skia) | Rendimiento fluido; líneas para peso, media móvil, 1RM y volumen |
| Imágenes/GIF | **expo-image** con caché en disco (`cachePolicy="disk"`) | Cumple «no descargar dos veces» sin código extra |
| Vídeos | **expo-video** + caché propia con expo-file-system (se descarga una vez y se reproduce desde el archivo local) | Para los vídeos de wger |
| Notificaciones | **expo-notifications** (aviso local programado al terminar el descanso, canal Android con vibración y sonido) | Funciona con la app en segundo plano o con el móvil bloqueado |
| Fotos de progreso | expo-image-picker / cámara; se guardan en el almacenamiento privado de la app | Privadas, no aparecen en la galería |
| Copias de seguridad | expo-file-system + expo-sharing (exportar) + expo-document-picker (importar) | JSON completo (opción de incluir las fotos en .zip) y CSV por tabla |
| Pruebas | Jest para la lógica pura (progresión, 1RM, media móvil, IMC, ritmo) + `tsc` + ESLint | La lógica crítica se prueba sin emulador |

### ¿Por qué no Flutter o PWA?
- **PWA** ❌: en Android no puede garantizar el aviso de fin de descanso con la pantalla bloqueada ni la vibración en segundo plano, y no es un APK. Ese temporizador es crítico.
- **Flutter** 🟰: sería igual de válido (buen rendimiento y SQLite con drift), pero Expo permite probar en el móvil al instante y generar el APK en la nube sin instalar Android Studio. No hay una razón técnica de peso para cambiar.
- **Kotlin nativo**: lo máximo en integración (servicio en primer plano con cuenta atrás en vivo), pero es mucho más lento de desarrollar. Con Expo cubrimos lo necesario.

### Aviso importante sobre Expo Go
Expo Go sirve para probar la mayoría de las pantallas, pero desde hace varias versiones de SDK tiene limitaciones con las notificaciones en Android. Para probar **el temporizador en segundo plano** de forma fiable usaremos un **APK de desarrollo** (*development build*) o el APK de *preview*. En cada fase te diré qué se puede probar con Expo Go y qué necesita el APK.

## 2. Arquitectura

```
app/                      ← pantallas (expo-router)
  (tabs)/inicio, entrenar, rutinas, ejercicios, progreso, ajustes
  calendario, sesion/[id], ejercicio/[id], rutina/[id], fotos/comparar …
src/
  db/          schema.ts (Drizzle), migraciones, seed (plan por defecto + biblioteca)
  domain/      lógica pura y testeada:
               progression.ts · oneRm.ts · records.ts · bodyTrend.ts · goals.ts · deload.ts · warmup.ts
  repositories/ acceso a datos por agregado (workouts, routines, body, exercises)
  services/    restTimer (notificaciones), mediaCache, backup (JSON/CSV), reminders
  stores/      activeSession (Zustand)
  ui/          componentes (BigButton, SetRow, RestTimerBar, Chart…), tema oscuro
assets/data/   free-exercise-db.json + traducciones al español y textos propios
docs/          benchmark.md, arquitectura.md
```

**Principio clave**: la lógica de negocio (progresión, récords, tendencias) va en `domain/` como funciones puras, sin depender de React ni de SQLite. Así se prueba con Jest y se puede cambiar sin tocar la interfaz.

## 3. Modelo de datos (borrador; se cierra en la fase 2)

- `profile` (fila única): altura, edad, sexo, lesiones, peso objetivo, fecha objetivo, unidades, incrementos (tren superior / inferior), días por semana.
- `body_weight` (fecha, kg) · `body_measurement` (fecha, cintura, pecho, brazo, muslo, cadera, % grasa) · `progress_photo` (fecha, vista frontal/lateral/espalda, ruta del archivo).
- `exercise` (id, nombre_es, fuente, id_externo, músculos principales/secundarios, equipamiento, tren superior/inferior/core, tipo compuesto/accesorio/abs → descanso por defecto, instrucciones, errores comunes, nota de técnica, imágenes, vídeo, favorito, personalizado, foto propia).
- `routine` (nombre, orden, activa) → `routine_day` (nombre, día de la semana, orden) → `routine_exercise` (orden, series, reps mín./máx., descanso en s, nota, grupo de superserie).
- `workout` (inicio, fin, routine_day_id, notas, descarga sí/no) → `workout_exercise` (orden, ejercicio, nota) → `workout_set` (orden, tipo calentamiento/normal/fallo/drop, kg, reps, RIR, RPE, completada, hora).
- `exercise_progress` (ejercicio, peso de trabajo actual, sesiones estancado, última recomendación) para que la progresión sea rápida y transparente.
- `personal_record` (ejercicio, tipo peso máx./1RM estimado/volumen, valor, set_id, fecha).
- `cardio_session` (fecha, tipo, minutos, pasos, km, notas) · `reminder` (día de la semana, hora, activo) · `media_cache` (url → ruta local, bytes, último uso).

## 4. Reglas de dominio propuestas

- **IMC** = kg / m². Con 185 cm y 95 kg sale 27,8.
- **Media móvil de 7 días**: media de los registros de los últimos 7 días naturales (si un día no hay dato, no se inventa). El resumen semanal compara la media de esta semana con la anterior.
- **Ritmo hacia el objetivo**: (peso de tendencia actual − objetivo) / semanas hasta la fecha objetivo. Por encima de 0,75 kg/semana sale aviso de «agresivo»; por encima de 1 % del peso corporal por semana, aviso fuerte. Recomendado: 0,5-0,75 kg/semana.
- **1RM estimado**: fórmula de Epley `kg × (1 + reps/30)`, solo con series de ≤ 12 reps y sin contar los calentamientos.
- **Doble progresión** (por ejercicio, solo series de trabajo):
  - Todas las series en el techo del rango (con RIR ≥ 1 si se registró) → siguiente sesión: +2,5 kg tren superior / +5 kg tren inferior (configurable) y reps al suelo del rango.
  - **Ajuste por déficit** (activado por defecto): si sube la carga del tren inferior pero la última sesión fue «justa» (RIR 0), se sugiere +2,5 kg en vez de +5. Nunca se encadenan dos subidas sin una sesión de consolidación.
  - Alguna serie por debajo del suelo → mantener la carga.
  - 3 sesiones sin mejorar (ni carga ni reps totales) → sugerir −10 % o sustituir el ejercicio.
  - La app **sugiere**; tú confirmas o cambias el peso en la sesión.
- **Descarga**: se sugiere a las 6-8 semanas desde la última, o antes si en 2 semanas seguidas hay ≥ 30 % de ejercicios estancados o el RPE medio sube. En la semana de descarga: mitad de series y la misma carga (o −10 %).
- **Descansos por defecto**: compuestos pesados 150 s (rango 2-3 min), accesorios 75 s, abs 50 s; editables por ejercicio.
- **Temporizador de descanso**: guarda la hora de fin (no una cuenta atrás en memoria) y programa una notificación local para esa hora. Al extender o reducir el descanso, se reprograma. Así sigue siendo correcto aunque Android pause la app.

## 5. Plan por fases (sin cambios respecto a lo que pediste)

1. Benchmark y arquitectura ← **esta fase**
2. Proyecto Expo, BD, migraciones, datos iniciales (plan por defecto + biblioteca), navegación con las 7 pantallas vacías, perfil, tests de dominio
3. Sesión activa, registro de series, temporizador con notificación, cronómetro, «la última vez», cardio
4. Progresión, récords, historial y gráficas por ejercicio, descarga
5. Peso, medidas, fotos, comparador, resumen semanal, objetivo y avisos
6. Biblioteca multimedia (filtros, favoritos, caché de imágenes y vídeos, ejercicios propios, créditos)
7. Calendario, recordatorios, copias de seguridad JSON/CSV, pulido, README final y APK

Tras cada fase: `tsc` + tests + exportación del bundle para comprobar que compila, commit y push, e instrucciones para probar en el móvil.
