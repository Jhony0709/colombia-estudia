import type { Chunk } from '../components';

/** Algo que entra cuando la voz dice `palabra` (la vez número `vez`, desde 0). */
export interface Cue {
  palabra?: string;
  vez?: number;
}

export type Icono =
  | 'chat'
  | 'user'
  | 'check'
  | 'mail'
  | 'phone'
  | 'cap'
  | 'doc'
  | 'id'
  | 'calendar'
  | 'clock'
  | 'shield'
  | 'book'
  | 'lock'
  | 'spark'
  | 'route'
  | 'question'
  | 'card'
  | 'play';

export interface Paso extends Cue {
  titulo: string;
  texto?: string;
  icono?: Icono;
}

export interface Mensaje extends Cue {
  de: 'tu' | 'alba';
  texto: string;
  archivo?: boolean;
}

export interface Bloque {
  tipo: 'texto' | 'titulo' | 'casilla' | 'boton' | 'chips' | 'exito' | 'barra';
  texto: string;
  /** Para `barra`: el avance, 0–1. */
  valor?: number;
  /** Lo que toca el dedo en esta pantalla. */
  toque?: boolean;
}

export interface PantallaApp extends Cue {
  encabezado: string;
  bloques: Bloque[];
}

export interface Foco extends Cue {
  x: number;
  y: number;
  zoom?: number;
  nota?: string;
}

export interface Linea extends Cue {
  texto: string;
  destacar?: string;
}

/** Lo que se ve mientras suena una escena; una escena puede tener varias, cada una desde su palabra. */
export interface Fase extends Cue {
  tipo:
    'gancho' | 'chat' | 'pasos' | 'lista' | 'app' | 'pantalla' | 'pregunta' | 'cifra' | 'cierre';
  pill?: string;
  titulo?: string;
  sub?: string;
  lineas?: Linea[];
  mensajes?: Mensaje[];
  items?: Paso[];
  pantallas?: PantallaApp[];
  src?: string;
  /** Alto entre ancho de la captura, para poner la luz en su sitio. */
  proporcion?: number;
  focos?: Foco[];
  pregunta?: string;
  respuesta?: Cue & { puntos: string[] };
  valor?: string;
  cta?: string;
  /** El icono del botón de `cierre`; sin él, el de WhatsApp. */
  ctaIcono?: Icono;
}

export interface EscenaYT {
  id: string;
  texto: string;
  voz: string;
  capitulo: string;
  /** Solo en el horizontal (`h`) o en el Short (`v`). */
  en?: 'h' | 'v';
  fases: Fase[];
}

export interface Miniatura {
  lineas: string[];
  destacar?: string;
  sub?: string;
  icono?: Icono;
}

export interface GuionYT {
  id: string;
  tema: string;
  titulo: string;
  miniatura: Miniatura;
  escenas: EscenaYT[];
}

export interface EscenaLista extends EscenaYT {
  audio: string | null;
  lead: number;
  voiceFrames: number;
  frames: number;
  chunksH: Chunk[];
  chunksV: Chunk[];
  words: { w: string; f: number }[];
}

export type VideoYT = Omit<GuionYT, 'escenas'> & { escenas: EscenaLista[]; mudo: boolean };

/** Lo que recibe una fase: su escena con los tiempos movidos al inicio de la fase. */
export interface FaseProps extends Fase {
  lead: number;
  voiceFrames: number;
  frames: number;
  words: { w: string; f: number }[];
}
