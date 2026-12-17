// Catálogo sacado del vídeo de la app del gimnasio: solo máquinas, poleas y multipower de torso.
// Generado desde catalogo.tsv. inc = incremento de peso (kg).
const VERSION_RUTINA = 2;
const CATALOGO = [
{
"id": "pecho_egym",
"nombre": "EGYM Prensa de pecho",
"grupo": "Pecho",
"tipo": "EGYM",
"inc": 1.0,
"img": "pecho_egym.jpg"
},
{
"id": "pecho_maq",
"nombre": "Press de pecho en máquina",
"grupo": "Pecho",
"tipo": "Máquina",
"inc": 2.5,
"img": "pecho_maq.jpg"
},
{
"id": "pecho_inc_maq",
"nombre": "Press de pecho inclinado en máquina",
"grupo": "Pecho",
"tipo": "Máquina",
"inc": 2.5,
"img": "pecho_inc_maq.jpg"
},
{
"id": "pecho_martillo",
"nombre": "Press de pecho agarre martillo",
"grupo": "Pecho",
"tipo": "Máquina",
"inc": 2.5,
"img": "pecho_martillo.jpg"
},
{
"id": "pecho_plate",
"nombre": "Press de pecho de pie (discos)",
"grupo": "Pecho",
"tipo": "Discos",
"inc": 2.5,
"img": "pecho_plate.jpg"
},
{
"id": "pecho_cerrado",
"nombre": "Press de pecho cerrado (discos)",
"grupo": "Pecho",
"tipo": "Discos",
"inc": 2.5,
"img": "pecho_cerrado.jpg"
},
{
"id": "pecho_alt",
"nombre": "Press de banca alterno (discos)",
"grupo": "Pecho",
"tipo": "Discos",
"inc": 2.5,
"img": "pecho_alt.jpg"
},
{
"id": "banca_mp",
"nombre": "Press de banca en multipower",
"grupo": "Pecho",
"tipo": "Multipower",
"inc": 2.5,
"img": "banca_mp.jpg"
},
{
"id": "inclinado_mp",
"nombre": "Press inclinado en multipower",
"grupo": "Pecho",
"tipo": "Multipower",
"inc": 2.5,
"img": "inclinado_mp.jpg"
},
{
"id": "declinado_mp",
"nombre": "Press declinado en multipower",
"grupo": "Pecho",
"tipo": "Multipower",
"inc": 2.5,
"img": "declinado_mp.jpg"
},
{
"id": "mariposa",
"nombre": "Aperturas en máquina de mariposa",
"grupo": "Pecho",
"tipo": "Máquina",
"inc": 2.5,
"img": "mariposa.jpg"
},
{
"id": "mariposa_egym",
"nombre": "EGYM Mariposa",
"grupo": "Pecho",
"tipo": "EGYM",
"inc": 1.0,
"img": "mariposa_egym.jpg"
},
{
"id": "cruce_alta",
"nombre": "Aperturas de arriba a abajo en polea alta",
"grupo": "Pecho",
"tipo": "Polea",
"inc": 2.5,
"img": "cruce_alta.jpg"
},
{
"id": "cruce_baja",
"nombre": "Aperturas en polea baja",
"grupo": "Pecho",
"tipo": "Polea",
"inc": 2.5,
"img": "cruce_baja.jpg"
},
{
"id": "press_polea",
"nombre": "Press de pecho de pie en polea",
"grupo": "Pecho",
"tipo": "Polea",
"inc": 2.5,
"img": "press_polea.jpg"
},
{
"id": "cruce_plate",
"nombre": "Cruce de pecho (discos)",
"grupo": "Pecho",
"tipo": "Discos",
"inc": 2.5,
"img": "cruce_plate.jpg"
},
{
"id": "jalon",
"nombre": "Jalón al pecho en polea",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 5.0,
"img": "jalon.jpg"
},
{
"id": "jalon_supino",
"nombre": "Jalón al pecho agarre supino",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 5.0,
"img": "jalon_supino.jpg"
},
{
"id": "jalon_maq",
"nombre": "Jalón al pecho en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 2.5,
"img": "jalon_maq.jpg"
},
{
"id": "jalon_egym",
"nombre": "EGYM Máquina de jalones",
"grupo": "Espalda",
"tipo": "EGYM",
"inc": 1.0,
"img": "jalon_egym.jpg"
},
{
"id": "jalon_uni",
"nombre": "Jalón unilateral en polea",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 2.5,
"img": "jalon_uni.jpg"
},
{
"id": "jalon_uni_maq",
"nombre": "Jalón unilateral en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 2.5,
"img": "jalon_uni_maq.jpg"
},
{
"id": "dominadas_asist",
"nombre": "Dominadas asistidas en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 5.0,
"img": "dominadas_asist.jpg",
"asistida": true
},
{
"id": "remo_polea",
"nombre": "Remo agarre estrecho en polea",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 5.0,
"img": "remo_polea.jpg"
},
{
"id": "remo_maq",
"nombre": "Remo sentado en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 2.5,
"img": "remo_maq.jpg"
},
{
"id": "remo_freemo",
"nombre": "Remo sentado Freemotion",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 2.5,
"img": "remo_freemo.jpg"
},
{
"id": "remo_uni_maq",
"nombre": "Remo unilateral sentado en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 2.5,
"img": "remo_uni_maq.jpg"
},
{
"id": "remo_martillo",
"nombre": "Remo sentado en polea agarre martillo",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 5.0,
"img": "remo_martillo.jpg"
},
{
"id": "remo_uni_polea",
"nombre": "Remo unilateral sentado en polea",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 2.5,
"img": "remo_uni_polea.jpg"
},
{
"id": "remo_alto_plate",
"nombre": "Remo alto (discos)",
"grupo": "Espalda",
"tipo": "Discos",
"inc": 2.5,
"img": "remo_alto_plate.jpg"
},
{
"id": "remo_plate",
"nombre": "Remo con apoyo de pecho (discos)",
"grupo": "Espalda",
"tipo": "Discos",
"inc": 2.5,
"img": "remo_plate.jpg"
},
{
"id": "remo_egym",
"nombre": "EGYM Remo",
"grupo": "Espalda",
"tipo": "EGYM",
"inc": 1.0,
"img": "remo_egym.jpg"
},
{
"id": "pullover_maq",
"nombre": "Pullover en máquina",
"grupo": "Espalda",
"tipo": "Máquina",
"inc": 2.5,
"img": "pullover_maq.jpg"
},
{
"id": "pullover_polea",
"nombre": "Pullover en polea",
"grupo": "Espalda",
"tipo": "Polea",
"inc": 2.5,
"img": "pullover_polea.jpg"
},
{
"id": "pullover_plate",
"nombre": "Pullover (discos)",
"grupo": "Espalda",
"tipo": "Discos",
"inc": 2.5,
"img": "pullover_plate.jpg"
},
{
"id": "hombro_egym",
"nombre": "EGYM Prensa de hombros",
"grupo": "Hombro",
"tipo": "EGYM",
"inc": 1.0,
"img": "hombro_egym.jpg"
},
{
"id": "hombro_plate",
"nombre": "Press de hombro (discos)",
"grupo": "Hombro",
"tipo": "Discos",
"inc": 2.5,
"img": "hombro_plate.jpg"
},
{
"id": "hombro_mp",
"nombre": "Press de hombros en multipower",
"grupo": "Hombro",
"tipo": "Multipower",
"inc": 2.5,
"img": "hombro_mp.jpg"
},
{
"id": "lateral_maq",
"nombre": "Elevaciones laterales en máquina",
"grupo": "Hombro",
"tipo": "Máquina",
"inc": 2.5,
"img": "lateral_maq.jpg"
},
{
"id": "lateral_polea",
"nombre": "Elevaciones laterales en polea",
"grupo": "Hombro",
"tipo": "Polea",
"inc": 1.25,
"img": "lateral_polea.jpg"
},
{
"id": "pajaro_maq",
"nombre": "Aperturas inversas en máquina",
"grupo": "Hombro",
"tipo": "Máquina",
"inc": 2.5,
"img": "pajaro_maq.jpg"
},
{
"id": "pajaro_egym",
"nombre": "EGYM Mariposa inversa",
"grupo": "Hombro",
"tipo": "EGYM",
"inc": 1.0,
"img": "pajaro_egym.jpg"
},
{
"id": "facepull",
"nombre": "Face pull en polea",
"grupo": "Hombro",
"tipo": "Polea",
"inc": 2.5,
"img": "facepull.jpg"
},
{
"id": "pajaro_polea",
"nombre": "Aperturas inversas en polea",
"grupo": "Hombro",
"tipo": "Polea",
"inc": 1.25,
"img": "pajaro_polea.jpg"
},
{
"id": "encogim_mp",
"nombre": "Encogimientos en multipower",
"grupo": "Hombro",
"tipo": "Multipower",
"inc": 5.0,
"img": "encogim_mp.jpg"
},
{
"id": "menton_mp",
"nombre": "Remo al mentón en multipower",
"grupo": "Hombro",
"tipo": "Multipower",
"inc": 2.5,
"img": "menton_mp.jpg"
},
{
"id": "frontal_polea",
"nombre": "Elevaciones frontales en polea",
"grupo": "Hombro",
"tipo": "Polea",
"inc": 2.5,
"img": "frontal_polea.jpg"
},
{
"id": "curl_egym",
"nombre": "EGYM Bíceps",
"grupo": "Bíceps",
"tipo": "EGYM",
"inc": 1.0,
"img": "curl_egym.jpg"
},
{
"id": "curl_maq",
"nombre": "Curl de bíceps en máquina",
"grupo": "Bíceps",
"tipo": "Máquina",
"inc": 2.5,
"img": "curl_maq.jpg"
},
{
"id": "curl_pred_maq",
"nombre": "Curl predicador en máquina",
"grupo": "Bíceps",
"tipo": "Máquina",
"inc": 2.5,
"img": "curl_pred_maq.jpg"
},
{
"id": "curl_plate",
"nombre": "Curl predicador (discos)",
"grupo": "Bíceps",
"tipo": "Discos",
"inc": 2.5,
"img": "curl_plate.jpg"
},
{
"id": "curl_polea",
"nombre": "Curl de bíceps de pie en polea",
"grupo": "Bíceps",
"tipo": "Polea",
"inc": 2.5,
"img": "curl_polea.jpg"
},
{
"id": "curl_martillo",
"nombre": "Curl martillo con polea",
"grupo": "Bíceps",
"tipo": "Polea",
"inc": 2.5,
"img": "curl_martillo.jpg"
},
{
"id": "curl_bayesian",
"nombre": "Curl bayesian en polea",
"grupo": "Bíceps",
"tipo": "Polea",
"inc": 1.25,
"img": "curl_bayesian.jpg"
},
{
"id": "curl_cristo",
"nombre": "Curl cristo en polea",
"grupo": "Bíceps",
"tipo": "Polea",
"inc": 1.25,
"img": "curl_cristo.jpg"
},
{
"id": "curl_freemo",
"nombre": "Bíceps Freemotion",
"grupo": "Bíceps",
"tipo": "Polea",
"inc": 2.5,
"img": "curl_freemo.jpg"
},
{
"id": "triceps_egym",
"nombre": "EGYM Prensa de tríceps",
"grupo": "Tríceps",
"tipo": "EGYM",
"inc": 1.0,
"img": "triceps_egym.jpg"
},
{
"id": "triceps_maq",
"nombre": "Extensión de tríceps en máquina",
"grupo": "Tríceps",
"tipo": "Máquina",
"inc": 2.5,
"img": "triceps_maq.jpg"
},
{
"id": "fondos_maq",
"nombre": "Fondos de tríceps en máquina",
"grupo": "Tríceps",
"tipo": "Máquina",
"inc": 5.0,
"img": "fondos_maq.jpg"
},
{
"id": "triceps_plate",
"nombre": "Press de tríceps (discos)",
"grupo": "Tríceps",
"tipo": "Discos",
"inc": 2.5,
"img": "triceps_plate.jpg"
},
{
"id": "triceps_cuerda",
"nombre": "Extensión de tríceps en polea con cuerda",
"grupo": "Tríceps",
"tipo": "Polea",
"inc": 2.5,
"img": "triceps_cuerda.jpg"
},
{
"id": "frances_polea",
"nombre": "Press francés en polea con cuerda",
"grupo": "Tríceps",
"tipo": "Polea",
"inc": 2.5,
"img": "frances_polea.jpg"
},
{
"id": "triceps_uni",
"nombre": "Extensión de tríceps unilateral en polea",
"grupo": "Tríceps",
"tipo": "Polea",
"inc": 1.25,
"img": "triceps_uni.jpg"
},
{
"id": "frances_maq",
"nombre": "Press francés en máquina",
"grupo": "Tríceps",
"tipo": "Máquina",
"inc": 2.5,
"img": "frances_maq.jpg"
},
{
"id": "triceps_sentado",
"nombre": "Extensión de tríceps sentado en polea",
"grupo": "Tríceps",
"tipo": "Polea",
"inc": 2.5,
"img": "triceps_sentado.jpg"
},
{
"id": "abs_egym",
"nombre": "EGYM Abdomen",
"grupo": "Abdomen",
"tipo": "EGYM",
"inc": 1.0,
"img": "abs_egym.jpg"
},
{
"id": "abs_maq",
"nombre": "Abdominales en máquina",
"grupo": "Abdomen",
"tipo": "Máquina",
"inc": 2.5,
"img": "abs_maq.jpg"
},
{
"id": "abs_plate",
"nombre": "Crunch en máquina de discos",
"grupo": "Abdomen",
"tipo": "Discos",
"inc": 2.5,
"img": "abs_plate.jpg"
},
{
"id": "abs_polea",
"nombre": "Crunch de rodillas en polea",
"grupo": "Abdomen",
"tipo": "Polea",
"inc": 2.5,
"img": "abs_polea.jpg"
},
{
"id": "oblicuos_polea",
"nombre": "Oblicuos en polea",
"grupo": "Abdomen",
"tipo": "Polea",
"inc": 2.5,
"img": "oblicuos_polea.jpg"
},
{
"id": "rotador_egym",
"nombre": "EGYM Rotador",
"grupo": "Abdomen",
"tipo": "EGYM",
"inc": 1.0,
"img": "rotador_egym.jpg"
},
{
"id": "rotacion_polea",
"nombre": "Rotación de tronco con polea",
"grupo": "Abdomen",
"tipo": "Polea",
"inc": 2.5,
"img": "rotacion_polea.jpg"
}
];
// s = series, r = [mín, máx] reps, d = descanso (s). Básicos pesados 6-8, accesorios 8-15.
const RUTINA_INICIAL = [{"id": "A", "nombre": "Pecho y tríceps", "ejercicios": [{"ej": "pecho_maq", "s": 4, "r": [6, 8], "d": 150}, {"ej": "inclinado_mp", "s": 3, "r": [6, 10], "d": 120}, {"ej": "mariposa", "s": 3, "r": [10, 12], "d": 90}, {"ej": "cruce_alta", "s": 3, "r": [10, 15], "d": 75}, {"ej": "fondos_maq", "s": 3, "r": [8, 10], "d": 90}, {"ej": "triceps_cuerda", "s": 3, "r": [10, 12], "d": 75}]}, {"id": "B", "nombre": "Espalda y bíceps", "ejercicios": [{"ej": "jalon", "s": 4, "r": [6, 8], "d": 150}, {"ej": "remo_alto_plate", "s": 3, "r": [8, 10], "d": 120}, {"ej": "remo_polea", "s": 3, "r": [8, 10], "d": 120}, {"ej": "pullover_polea", "s": 3, "r": [10, 12], "d": 75}, {"ej": "curl_plate", "s": 3, "r": [8, 10], "d": 90}, {"ej": "curl_martillo", "s": 3, "r": [10, 12], "d": 75}]}, {"id": "C", "nombre": "Hombro y abdomen", "ejercicios": [{"ej": "hombro_plate", "s": 4, "r": [6, 8], "d": 150}, {"ej": "lateral_maq", "s": 3, "r": [10, 12], "d": 90}, {"ej": "lateral_polea", "s": 3, "r": [12, 15], "d": 60}, {"ej": "facepull", "s": 3, "r": [12, 15], "d": 75}, {"ej": "encogim_mp", "s": 3, "r": [8, 12], "d": 90}, {"ej": "abs_plate", "s": 3, "r": [10, 15], "d": 75}, {"ej": "abs_polea", "s": 3, "r": [12, 15], "d": 60}]}, {"id": "D", "nombre": "Torso completo", "ejercicios": [{"ej": "pecho_egym", "s": 3, "r": [6, 8], "d": 150}, {"ej": "jalon_uni_maq", "s": 3, "r": [8, 10], "d": 90}, {"ej": "hombro_mp", "s": 3, "r": [6, 8], "d": 150}, {"ej": "remo_maq", "s": 3, "r": [8, 10], "d": 120}, {"ej": "frances_maq", "s": 3, "r": [8, 12], "d": 75}, {"ej": "curl_bayesian", "s": 3, "r": [10, 12], "d": 75}]}];
