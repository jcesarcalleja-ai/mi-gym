// Catálogo: solo máquinas, poleas y multipower que salen en la app del gimnasio.
// Nada de peso libre ni pierna. inc = incremento típico de peso (kg).
const CATALOGO = [
  // PECHO
  { id: 'pecho_plate',    nombre: 'Press de pecho (discos)',          grupo: 'Pecho',   tipo: 'Discos',   inc: 2.5 },
  { id: 'pecho_maq',      nombre: 'Press de pecho en máquina',        grupo: 'Pecho',   tipo: 'Máquina',  inc: 2.5 },
  { id: 'pecho_egym',     nombre: 'Press de pecho EGYM',              grupo: 'Pecho',   tipo: 'EGYM',     inc: 1 },
  { id: 'pecho_alt',      nombre: 'Press de pecho alterno (discos)',  grupo: 'Pecho',   tipo: 'Discos',   inc: 2.5 },
  { id: 'pecho_inc_mp',   nombre: 'Press inclinado en multipower',    grupo: 'Pecho',   tipo: 'Multipower', inc: 2.5 },
  { id: 'pecho_inc_pol',  nombre: 'Press inclinado en polea',         grupo: 'Pecho',   tipo: 'Polea',    inc: 2.5 },
  { id: 'mariposa_egym',  nombre: 'Mariposa / Pec deck EGYM',         grupo: 'Pecho',   tipo: 'EGYM',     inc: 1 },
  { id: 'cruce_plate',    nombre: 'Cruce de pecho (discos)',          grupo: 'Pecho',   tipo: 'Discos',   inc: 2.5 },
  { id: 'cruce_polea',    nombre: 'Cruces en polea (de alta a baja)', grupo: 'Pecho',   tipo: 'Polea',    inc: 2.5 },
  { id: 'cruce_polea_b',  nombre: 'Cruces en polea (de baja a alta)', grupo: 'Pecho',   tipo: 'Polea',    inc: 2.5 },
  // ESPALDA
  { id: 'jalon',          nombre: 'Jalón al pecho en polea',          grupo: 'Espalda', tipo: 'Polea',    inc: 5 },
  { id: 'jalon_1',        nombre: 'Jalón unilateral en máquina',      grupo: 'Espalda', tipo: 'Máquina',  inc: 2.5 },
  { id: 'espalda_egym',   nombre: 'Jalón / Espalda EGYM',             grupo: 'Espalda', tipo: 'EGYM',     inc: 1 },
  { id: 'remo_high',      nombre: 'Remo alto (discos)',               grupo: 'Espalda', tipo: 'Discos',   inc: 2.5 },
  { id: 'remo_plate',     nombre: 'Remo sentado (discos)',            grupo: 'Espalda', tipo: 'Discos',   inc: 2.5 },
  { id: 'remo_egym',      nombre: 'Remo EGYM',                        grupo: 'Espalda', tipo: 'EGYM',     inc: 1 },
  { id: 'remo_polea',     nombre: 'Remo en polea baja agarre estrecho', grupo: 'Espalda', tipo: 'Polea',  inc: 5 },
  { id: 'remo_polea_1',   nombre: 'Remo a una mano en polea',         grupo: 'Espalda', tipo: 'Polea',    inc: 2.5 },
  { id: 'remo_freemo',    nombre: 'Remo sentado Freemotion',          grupo: 'Espalda', tipo: 'Polea',    inc: 2.5 },
  { id: 'pullover_plate', nombre: 'Pullover (discos)',                grupo: 'Espalda', tipo: 'Discos',   inc: 2.5 },
  { id: 'pullover_polea', nombre: 'Pullover en polea alta (cuerda)',  grupo: 'Espalda', tipo: 'Polea',    inc: 2.5 },
  { id: 'dominada_asist', nombre: 'Dominadas asistidas (máquina)',    grupo: 'Espalda', tipo: 'Máquina',  inc: 5, asistida: true },
  // HOMBRO
  { id: 'hombro_plate',   nombre: 'Press de hombro (discos)',         grupo: 'Hombro',  tipo: 'Discos',   inc: 2.5 },
  { id: 'hombro_egym',    nombre: 'Press de hombro EGYM',             grupo: 'Hombro',  tipo: 'EGYM',     inc: 1 },
  { id: 'hombro_mp',      nombre: 'Press militar en multipower',      grupo: 'Hombro',  tipo: 'Multipower', inc: 2.5 },
  { id: 'lateral_maq',    nombre: 'Elevaciones laterales en máquina', grupo: 'Hombro',  tipo: 'Máquina',  inc: 2.5 },
  { id: 'lateral_polea',  nombre: 'Elevación lateral en polea (1 brazo)', grupo: 'Hombro', tipo: 'Polea', inc: 1.25 },
  { id: 'facepull',       nombre: 'Face pull en polea (cuerda)',      grupo: 'Hombro',  tipo: 'Polea',    inc: 2.5 },
  { id: 'pajaro_maq',     nombre: 'Pájaro / Deltoides posterior en pec deck', grupo: 'Hombro', tipo: 'Máquina', inc: 2.5 },
  { id: 'menton_polea',   nombre: 'Remo al mentón en polea',          grupo: 'Hombro',  tipo: 'Polea',    inc: 2.5 },
  { id: 'encogim_mp',     nombre: 'Encogimientos en multipower',      grupo: 'Hombro',  tipo: 'Multipower', inc: 5 },
  // BÍCEPS
  { id: 'curl_plate',     nombre: 'Curl predicador (discos)',         grupo: 'Bíceps',  tipo: 'Discos',   inc: 2.5 },
  { id: 'curl_egym',      nombre: 'Curl de bíceps EGYM',              grupo: 'Bíceps',  tipo: 'EGYM',     inc: 1 },
  { id: 'curl_polea',     nombre: 'Curl en polea baja (barra)',       grupo: 'Bíceps',  tipo: 'Polea',    inc: 2.5 },
  { id: 'curl_cuerda',    nombre: 'Curl martillo en polea (cuerda)',  grupo: 'Bíceps',  tipo: 'Polea',    inc: 2.5 },
  { id: 'curl_bayesian',  nombre: 'Curl en polea a una mano (de espaldas)', grupo: 'Bíceps', tipo: 'Polea', inc: 1.25 },
  // TRÍCEPS
  { id: 'triceps_plate',  nombre: 'Press de tríceps (discos)',        grupo: 'Tríceps', tipo: 'Discos',   inc: 2.5 },
  { id: 'triceps_egym',   nombre: 'Prensa de tríceps EGYM',           grupo: 'Tríceps', tipo: 'EGYM',     inc: 1 },
  { id: 'frances_maq',    nombre: 'Press francés en máquina',         grupo: 'Tríceps', tipo: 'Máquina',  inc: 2.5 },
  { id: 'triceps_cuerda', nombre: 'Extensión de tríceps en polea (cuerda)', grupo: 'Tríceps', tipo: 'Polea', inc: 2.5 },
  { id: 'triceps_barra',  nombre: 'Extensión de tríceps en polea (barra)',  grupo: 'Tríceps', tipo: 'Polea', inc: 2.5 },
  { id: 'triceps_cruz',   nombre: 'Extensión cruzada en polea',       grupo: 'Tríceps', tipo: 'Polea',    inc: 1.25 },
  { id: 'triceps_ovh',    nombre: 'Extensión por encima de la cabeza en polea', grupo: 'Tríceps', tipo: 'Polea', inc: 2.5 },
  // ABDOMEN
  { id: 'abs_maq',        nombre: 'Crunch abdominal en máquina',      grupo: 'Abdomen', tipo: 'Máquina',  inc: 2.5 },
  { id: 'abs_egym',       nombre: 'Abdomen EGYM',                     grupo: 'Abdomen', tipo: 'EGYM',     inc: 1 },
  { id: 'abs_polea',      nombre: 'Crunch de rodillas en polea',      grupo: 'Abdomen', tipo: 'Polea',    inc: 2.5 },
  { id: 'rotador_egym',   nombre: 'Rotador de tronco EGYM',           grupo: 'Abdomen', tipo: 'EGYM',     inc: 1 },
  { id: 'woodchop',       nombre: 'Leñador en polea',                 grupo: 'Abdomen', tipo: 'Polea',    inc: 2.5 },
];

// Rutina inicial: torso, 4 días en rotación. Básicos pesados 6-8, accesorios 8-12.
// s = series, r = [mín, máx] repeticiones, d = descanso en segundos.
const RUTINA_INICIAL = [
  { id: 'A', nombre: 'Pecho y tríceps', ejercicios: [
    { ej: 'pecho_plate',    s: 4, r: [6, 8],   d: 150 },
    { ej: 'pecho_inc_mp',   s: 3, r: [6, 10],  d: 120 },
    { ej: 'mariposa_egym',  s: 3, r: [10, 12], d: 90 },
    { ej: 'cruce_polea',    s: 3, r: [10, 15], d: 75 },
    { ej: 'triceps_plate',  s: 3, r: [8, 10],  d: 90 },
    { ej: 'triceps_ovh',    s: 3, r: [10, 12], d: 75 },
  ]},
  { id: 'B', nombre: 'Espalda y bíceps', ejercicios: [
    { ej: 'jalon',          s: 4, r: [6, 8],   d: 150 },
    { ej: 'remo_high',      s: 3, r: [8, 10],  d: 120 },
    { ej: 'remo_polea',     s: 3, r: [8, 10],  d: 120 },
    { ej: 'pullover_polea', s: 3, r: [10, 12], d: 75 },
    { ej: 'curl_plate',     s: 3, r: [8, 10],  d: 90 },
    { ej: 'curl_cuerda',    s: 3, r: [10, 12], d: 75 },
  ]},
  { id: 'C', nombre: 'Hombro y abdomen', ejercicios: [
    { ej: 'hombro_plate',   s: 4, r: [6, 8],   d: 150 },
    { ej: 'lateral_maq',    s: 3, r: [10, 12], d: 90 },
    { ej: 'lateral_polea',  s: 3, r: [12, 15], d: 60 },
    { ej: 'facepull',       s: 3, r: [12, 15], d: 75 },
    { ej: 'encogim_mp',     s: 3, r: [8, 12],  d: 90 },
    { ej: 'abs_maq',        s: 3, r: [10, 15], d: 75 },
    { ej: 'abs_polea',      s: 3, r: [12, 15], d: 60 },
  ]},
  { id: 'D', nombre: 'Torso completo', ejercicios: [
    { ej: 'pecho_egym',     s: 3, r: [6, 8],   d: 150 },
    { ej: 'jalon_1',        s: 3, r: [8, 10],  d: 90 },
    { ej: 'hombro_mp',      s: 3, r: [6, 8],   d: 150 },
    { ej: 'remo_plate',     s: 3, r: [8, 10],  d: 120 },
    { ej: 'frances_maq',    s: 3, r: [8, 12],  d: 75 },
    { ej: 'curl_egym',      s: 3, r: [8, 12],  d: 75 },
  ]},
];
