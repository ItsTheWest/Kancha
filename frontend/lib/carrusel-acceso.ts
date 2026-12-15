// Material del carrusel de las pantallas de acceso.
// Son clips y fotos reales de partidos, tomados de Wikimedia Commons con licencia libre.
// La atribución completa vive en public/media/CREDITOS.md y se muestra bajo cada slide.

export type Slide = {
  id: string;
  deporte: string;
  titular: string;
  /** Ruta del clip (mp4). */
  video: string;
  /** Fotograma del propio clip: se ve mientras carga el video o si el usuario reduce el movimiento. */
  poster: string;
  /** Texto accesible que describe la escena. */
  descripcion: string;
  autor: string;
  licencia: string;
  /** Página de origen del archivo, para cumplir la atribución. */
  origen: string;
};

// Pendientes de sumar (clips reales de fútbol, béisbol y voleibol): se agregan aquí cuando estén en public/media.
export const SLIDES: Slide[] = [
  {
    id: 'baloncesto',
    deporte: 'Baloncesto',
    titular: 'Cada jugada cuenta',
    video: '/media/baloncesto.mp4',
    poster: '/media/baloncesto.jpg',
    descripcion: 'Un jugador machaca el aro durante un partido de baloncesto profesional.',
    autor: 'Francesco Canu',
    licencia: 'CC BY-SA 4.0',
    origen: 'https://commons.wikimedia.org/wiki/File:Dunk_in_Serie_A_Basket.ogg',
  },
];

/** Milisegundos que permanece cada slide antes de pasar al siguiente. */
export const DURACION_SLIDE_MS = 7000;
