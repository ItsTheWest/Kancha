// Tipos, etiquetas y utilidades compartidas del módulo de torneos.

export type ModalidadTorneo = 'liga' | 'eliminatoria' | 'grupos_eliminatoria';
export type EstadoTorneo = 'borrador' | 'inscripcion' | 'en_curso' | 'finalizado';
export type FasePartido =
  | 'liga'
  | 'grupos'
  | 'dieciseisavos'
  | 'octavos'
  | 'cuartos'
  | 'semis'
  | 'tercer_puesto'
  | 'final';
export type EstadoPartido = 'programado' | 'en_juego' | 'finalizado' | 'suspendido';
export type CriterioDesempate = 'puntos' | 'diferencia' | 'favor' | 'directo';
export type DeporteTorneo = 'futbol' | 'baloncesto' | 'beisbol' | 'voleibol' | 'tenis' | 'padel';

export interface JugadorTemporalTorneo {
  nombre: string;
  dorsal?: number;
  posicion?: string;
}

export interface DetalleMarcadorTorneo {
  penalesLocal?: number;
  penalesVisita?: number;
  sets?: Array<{ local: number; visita: number }>;
  notas?: string;
}

export interface TorneoResumen {
  id: string;
  clubOrganizadorId: string;
  clubOrganizadorNombre: string;
  nombre: string;
  descripcion: string | null;
  deporte: DeporteTorneo;
  modalidad: ModalidadTorneo;
  cantidadEquipos: number;
  numGrupos: number | null;
  clasificanPorGrupo: number | null;
  idaYVuelta: boolean;
  tercerPuesto: boolean;
  ptsVictoria: number;
  ptsEmpate: number;
  ptsDerrota: number;
  criteriosDesempate: CriterioDesempate[];
  estado: EstadoTorneo;
  fechaInicio: string | null;
  equiposInscritos: number;
  esOrganizador: boolean;
  puedeEditar: boolean;
  creadoEn: string;
}

export interface TorneoEquipo {
  id: string;
  torneoId: string;
  esTemporal: boolean;
  clubId: string | null;
  categoriaId: string | null;
  clubNombre: string | null;
  categoriaNombre: string | null;
  nombre: string;
  siglas: string | null;
  colorPrimario: string;
  logoUrl: string | null;
  contactoDelegado: string | null;
  grupo: string | null;
  semilla: number | null;
  jugadoresTemporales: JugadorTemporalTorneo[];
}

export interface TorneoPartido {
  id: string;
  torneoId: string;
  fase: FasePartido;
  grupo: string | null;
  jornada: number;
  ordenLlave: number | null;
  localEquipoId: string | null;
  visitaEquipoId: string | null;
  siguientePartidoId: string | null;
  slotSiguiente: 'local' | 'visita' | null;
  origenLocalTexto: string | null;
  origenVisitaTexto: string | null;
  marcadorLocal: number | null;
  marcadorVisita: number | null;
  detalleMarcador: DetalleMarcadorTorneo;
  ganadorEquipoId: string | null;
  esBye: boolean;
  fechaHora: string | null;
  cancha: string | null;
  estado: EstadoPartido;
}

export type ResultadoRacha = 'G' | 'E' | 'P';

export interface FilaTablaTorneo {
  posicion: number;
  equipoId: string;
  nombre: string;
  siglas: string | null;
  colorPrimario: string;
  logoUrl: string | null;
  esTemporal: boolean;
  grupo: string | null;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
  racha: ResultadoRacha[];
  clasificado: boolean;
}

export interface TablaGrupoTorneo {
  grupo: string | null;
  filas: FilaTablaTorneo[];
}

export interface TorneoDetalle extends Omit<TorneoResumen, 'equiposInscritos'> {
  equipos: TorneoEquipo[];
  partidos: TorneoPartido[];
  tablas: TablaGrupoTorneo[];
}

export interface EquipoSistemaClub {
  id: string;
  nombre: string;
  deporte: string;
  ciudad: string | null;
  logoUrl: string | null;
  colorPrimario: string;
  categorias: Array<{ id: string; clubId: string; nombre: string }>;
}

// ----------------------------------------------------------------------------
// Etiquetas de presentación
// ----------------------------------------------------------------------------

export const ETIQUETA_MODALIDAD: Record<ModalidadTorneo, string> = {
  liga: 'Liga (todos contra todos)',
  eliminatoria: 'Eliminación directa',
  grupos_eliminatoria: 'Grupos + Eliminación',
};

export const DESCRIPCION_MODALIDAD: Record<ModalidadTorneo, string> = {
  liga: 'Todos los equipos se enfrentan en una tabla única acumulada.',
  eliminatoria: 'Cuadro de llaves directas hasta la final (con byes automáticos si hace falta).',
  grupos_eliminatoria: 'Primero fase de clasificación en tablas por grupo y luego rama eliminatoria.',
};

export const ETIQUETA_ESTADO_TORNEO: Record<EstadoTorneo, string> = {
  borrador: 'BORRADOR',
  inscripcion: 'INSCRIPCIÓN',
  en_curso: 'EN CURSO',
  finalizado: 'FINALIZADO',
};

export const ETIQUETA_FASE: Record<FasePartido, string> = {
  liga: 'Liga',
  grupos: 'Fase de grupos',
  dieciseisavos: 'Dieciseisavos',
  octavos: 'Octavos de final',
  cuartos: 'Cuartos de final',
  semis: 'Semifinales',
  tercer_puesto: '3er puesto',
  final: 'Final',
};

export const ETIQUETA_ESTADO_PARTIDO: Record<EstadoPartido, string> = {
  programado: 'PROGRAMADO',
  en_juego: 'EN JUEGO',
  finalizado: 'FINALIZADO',
  suspendido: 'SUSPENDIDO',
};

export const ETIQUETA_DEPORTE: Record<DeporteTorneo, string> = {
  futbol: 'Fútbol',
  baloncesto: 'Baloncesto',
  beisbol: 'Béisbol',
  voleibol: 'Voleibol',
  tenis: 'Tenis',
  padel: 'Pádel',
};

export const ETIQUETA_CRITERIO_DESEMPATE: Record<CriterioDesempate, string> = {
  puntos: 'Puntos',
  diferencia: 'Diferencia de tantos/goles',
  favor: 'Tantos/goles a favor',
  directo: 'Enfrentamiento directo',
};

export function describirFormatoLlave(totalClasificados: number): string {
  if (totalClasificados <= 2) return 'Final directa';
  if (totalClasificados <= 4) return 'Semifinales y Final';
  if (totalClasificados <= 8) return 'Cuartos, Semifinales y Final';
  if (totalClasificados <= 16) return 'Octavos, Cuartos, Semifinales y Final';
  return 'Dieciseisavos hasta la Final';
}

// ----------------------------------------------------------------------------
// Errores de dominio
// ----------------------------------------------------------------------------

const MENSAJES_TORNEO: Record<string, string> = {
  torneo_no_encontrado: 'No se encontró el torneo solicitado.',
  solo_organizador_puede_editar: 'Solo el club organizador puede editar este torneo (vista de solo lectura).',
  no_autorizado_torneo: 'Tu club no participa ni organiza este torneo.',
  eliminatoria_maximo_32_equipos: 'La eliminación directa soporta hasta 32 equipos.',
  grupos_configuracion_requerida: 'Indica la cantidad de grupos y cuántos clasifican por grupo.',
  equipos_insuficientes_para_grupos: 'Debe haber al menos 2 equipos por cada grupo configurado.',
  clasificados_superan_maximo_llave: 'El total de clasificados a llaves no puede superar 32 equipos.',
  clasificados_minimo_2: 'Deben clasificar al menos 2 equipos a la fase eliminatoria.',
  torneo_ya_iniciado_no_cambia_estructura: 'El torneo ya inició: no se puede cambiar la estructura de modalidad o grupos.',
  torneo_con_partidos_jugados: 'No se puede eliminar un torneo que ya tiene partidos jugados.',
  torneo_ya_iniciado_inscripcion_cerrada: 'El torneo ya está en curso: la inscripción de equipos está cerrada.',
  cupo_torneo_completo: 'Ya se alcanzó el cupo máximo de equipos configurado para este torneo.',
  club_equipo_requerido: 'Selecciona el club del sistema que deseas inscribir.',
  club_equipo_no_encontrado: 'El club elegido no existe o no está activo.',
  categoria_no_pertenece_al_club: 'La categoría elegida no pertenece a ese club.',
  equipo_ya_inscrito: 'Ese equipo ya está inscrito en este torneo.',
  nombre_equipo_requerido: 'Indica el nombre del equipo temporal.',
  equipo_no_encontrado: 'No se encontró el equipo en este torneo.',
  torneo_ya_iniciado_no_retirar_equipo: 'No se pueden retirar equipos una vez iniciado el torneo.',
  torneo_ya_iniciado: 'El torneo ya fue iniciado.',
  minimo_2_equipos: 'Inscribe al menos 2 equipos para poder iniciar el torneo.',
  solo_aplica_grupos_eliminatoria: 'Esta acción solo aplica a torneos con fase de grupos + eliminación.',
  torneo_no_en_curso: 'El torneo debe estar en curso para cerrar la fase de grupos.',
  aun_hay_partidos_de_grupos_pendientes: 'Completa o finaliza todos los partidos de grupos antes de generar las llaves.',
  llaves_ya_tienen_resultados: 'La fase eliminatoria ya tiene resultados cargados.',
  partido_no_encontrado: 'No se encontró el partido.',
  partido_bye_no_editable: 'Un partido de pase directo (bye) no es editable.',
  marcador_requerido_para_finalizar: 'Ingresa el marcador completo antes de finalizar el partido.',
  siguiente_ronda_ya_finalizada: 'No puedes modificar este partido porque la siguiente ronda ya finalizó.',
  partido_sin_equipos_definidos: 'Aún faltan por definirse los equipos de este cruce.',
  eliminatoria_requiere_ganador: 'En fase eliminatoria debe haber un ganador (indica el desempate por penales si empataron).',
  fecha_hora_invalida: 'La fecha u hora indicada no es válida.',
};

export function mensajeErrorTorneo(codigo: string | null | undefined, porDefecto: string): string {
  if (!codigo) return porDefecto;
  const limpio = codigo.split(',')[0].trim();
  return MENSAJES_TORNEO[limpio] ?? porDefecto;
}
