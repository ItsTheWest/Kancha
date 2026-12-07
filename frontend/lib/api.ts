// Cliente del backend (solo servidor). El navegador nunca habla con el backend: lo hace
// este BFF por la red interna de Docker.

export interface RepresentanteLegal {
  id: string;
  atletaId: string;
  nombres: string;
  apellidos: string;
  cedula: string;
  telefono: string;
  documentoMenorUrl: string | null;
  documentoRepresentanteFrontalUrl: string | null;
  documentoRepresentanteTraseroUrl: string | null;
}

export interface Perfil {
  id: string;
  codigoPublico: string;
  correo: string;
  nombres: string;
  apellidos: string;
  rol: 'jugador' | 'propietario' | null;
  deporte?: string | null;
  cedula: string | null;
  telefono: string | null;
  avatarUrl: string | null;
  fechaNacimiento: string | null;
  genero: string | null;
  esMenor: boolean;
  estadoVerificacion: 'no_verificado' | 'pendiente' | 'verificado' | 'rechazado';
  tipoVerificacion: 'propia' | 'representante' | null;
  verificadoEn: string | null;
  correoVerificadoEn: string | null;
  estado: 'activo' | 'suspendido';
}

export interface DetallePerfilCompleto {
  usuario: Perfil;
  representante: RepresentanteLegal | null;
  membresias: Array<{
    miembroId: string;
    clubId: string;
    clubNombre: string;
    clubSlug: string;
    clubDeporte: string;
    clubLogoUrl: string | null;
    numeroCamiseta: number | null;
    posicion: string | null;
    estado: string;
    rolNombre: string | null;
  }>;
}

export interface ClubItem {
  id: string;
  nombre: string;
  slug: string;
  deporte: string;
  ciudad: string | null;
  logoUrl: string | null;
  colorPrimario: string;
  colorSecundario: string;
  colorAcento: string;
  colorFondo?: string;
  esPropietario: boolean;
  estadoMiembro: string;
  miembroId: string;
  categoria: string;
  roles: string[];
}

export interface CategoriaClub {
  id: string;
  clubId: string;
  nombre: string;
  descripcion: string | null;
  totalMiembros: number;
  esGeneral: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

export interface MiembroPlantilla {
  id: string;
  clubId: string;
  usuarioId: string | null;
  categoriaId: string | null;
  categoriaNombre: string;
  numeroCamiseta: number | null;
  posicion: string | null;
  estado: 'activo' | 'invitado' | 'inactivo' | 'suspendido';
  nombres: string;
  apellidos: string;
  fechaNacimiento: string | null;
  telefono: string | null;
  cedula: string | null;
  codigoPublico: string | null;
  avatarUrl: string | null;
  // Foto de plantilla subida por el club; respaldo cuando la cuenta no tiene avatar.
  fotoClubUrl: string | null;
  vinculado: boolean;
  verificado: boolean;
  esCreador?: boolean;
  codigoVinculacion: string | null;
  roles: string[];
}

export interface RolClubItem {
  id: string;
  nombre: string;
  descripcion: string | null;
}

export interface RespuestaPlantilla {
  miembros: MiembroPlantilla[];
  rolesDisponibles: RolClubItem[];
}

export interface JugadorAlineacion {
  id?: string;
  miembroId: string;
  rolConvocatoria: 'titular' | 'suplente';
  posicionTactica: string;
  posX: number;
  posY: number;
  orden: number;
  esCapitan: boolean;
  numeroCamiseta?: number | null;
  posicion?: string | null;
  nombres?: string;
  apellidos?: string;
  vinculado?: boolean;
  verificado?: boolean;
}

export interface AlineacionClub {
  id: string;
  clubId: string;
  categoriaId: string | null;
  categoriaNombre: string;
  nombre: string;
  esquema: string;
  deporte: string;
  notas: string | null;
  esPrincipal?: boolean;
  creadoEn: string;
  actualizadoEn: string;
  jugadores: JugadorAlineacion[];
}

export interface RespuestaApi<T> {
  ok: boolean;
  status: number;
  datos: T | null;
  // Código de error del backend (p. ej. "credenciales_invalidas").
  codigo: string | null;
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  token?: string;
  cuerpo?: unknown;
  ip?: string;
  agente?: string | null;
  // Por defecto 15 s; el OCR de documentos necesita más.
  timeoutMs?: number;
}

// El backend limita por IP: hay que reenviar la del cliente o todos parecerían el BFF.
export const ipDe = (cabeceras: Headers): string | undefined =>
  cabeceras.get('x-forwarded-for')?.split(',')[0]?.trim() || cabeceras.get('x-real-ip') || undefined;

export async function llamarApi<T>(ruta: string, opciones: Opciones = {}): Promise<RespuestaApi<T>> {
  const base = process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:3001';
  const cabeceras: Record<string, string> = { 'content-type': 'application/json' };
  if (opciones.token) cabeceras.authorization = `Bearer ${opciones.token}`;
  if (opciones.ip) cabeceras['x-forwarded-for'] = opciones.ip;
  if (opciones.agente) cabeceras['user-agent'] = opciones.agente;

  try {
    const respuesta = await fetch(`${base}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: cabeceras,
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
      cache: 'no-store',
      signal: AbortSignal.timeout(opciones.timeoutMs ?? 15_000),
    });
    let cuerpo: unknown = null;
    try {
      cuerpo = await respuesta.json();
    } catch {
      // 204 No Content u otras respuestas sin JSON válido en el cuerpo.
    }
    const codigo =
      typeof cuerpo === 'object' && cuerpo !== null && 'message' in cuerpo
        ? String((cuerpo as { message: unknown }).message)
        : null;
    return {
      ok: respuesta.ok,
      status: respuesta.status,
      datos: (respuesta.ok ? cuerpo : null) as T | null,
      codigo,
    };
  } catch (error) {
    console.log(`[bff] error llamando a ${ruta}: ${(error as Error).message}`);
    return { ok: false, status: 0, datos: null, codigo: 'sin_conexion' };
  }
}

// ----------------------------------------------------------------------------
// Archivos del club (explorador de carpetas por jugador)
// ----------------------------------------------------------------------------

export type SubcarpetaJugador = 'documentos' | 'comprobantes';

export interface CarpetaJugadorResumen {
  miembroId: string;
  usuarioId: string | null;
  nombres: string;
  apellidos: string;
  avatarUrl: string | null;
  numeroCamiseta: number | null;
  categoriaId: string | null;
  categoriaNombre: string;
  totalDocumentos: number;
  totalComprobantes: number;
  totalArchivos: number;
  ultimoArchivoEn: string;
}

export interface ArchivoJugador {
  id: string;
  nombre: string;
  proposito: string;
  carpeta: SubcarpetaJugador;
  tipoMime: string;
  tamanoBytes: number;
  urlPublica: string;
  creadoEn: string;
}
