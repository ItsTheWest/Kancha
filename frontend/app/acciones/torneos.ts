'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ipDe, llamarApi } from '../../lib/api';
import { COOKIE_ACCESO } from '../../lib/cookies';
import {
  mensajeErrorTorneo,
  type CriterioDesempate,
  type DeporteTorneo,
  type DetalleMarcadorTorneo,
  type EquipoSistemaClub,
  type EstadoPartido,
  type EstadoTorneo,
  type JugadorTemporalTorneo,
  type ModalidadTorneo,
  type TorneoDetalle,
  type TorneoEquipo,
  type TorneoResumen,
} from '../../lib/torneos';

type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string };

async function metaCliente() {
  const cabeceras = await headers();
  return { ip: ipDe(cabeceras), agente: cabeceras.get('user-agent') };
}

async function llamar<T>(
  ruta: string,
  opciones: {
    metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    cuerpo?: unknown;
    errorPorDefecto?: string;
  } = {},
): Promise<Resultado<T>> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<T>(ruta, {
    metodo: opciones.metodo,
    cuerpo: opciones.cuerpo,
    token,
    ...(await metaCliente()),
  });
  if (!res.ok || res.datos === null) {
    if (res.status === 403) {
      return {
        ok: false,
        error: mensajeErrorTorneo(res.codigo, 'No tienes permiso para realizar esta acción.'),
      };
    }
    return {
      ok: false,
      error: mensajeErrorTorneo(res.codigo, opciones.errorPorDefecto ?? 'No se pudo completar la acción.'),
    };
  }
  return { ok: true, datos: res.datos };
}

const refrescar = (torneoId?: string) => {
  revalidatePath('/torneos');
  if (torneoId) revalidatePath(`/torneos/${torneoId}`);
};

// ----------------------------------------------------------------------------
// Lecturas
// ----------------------------------------------------------------------------

export async function obtenerTorneosClub(clubId: string): Promise<TorneoResumen[]> {
  const r = await llamar<TorneoResumen[]>(`/clubes/${clubId}/torneos`);
  return r.ok ? r.datos : [];
}

export async function obtenerTorneoDetalle(clubId: string, torneoId: string): Promise<Resultado<TorneoDetalle>> {
  return llamar<TorneoDetalle>(`/clubes/${clubId}/torneos/${torneoId}`, {
    errorPorDefecto: 'No se pudo cargar el torneo.',
  });
}

export async function buscarEquiposSistemaAction(
  clubId: string,
  q?: string,
  deporte?: string,
): Promise<Resultado<EquipoSistemaClub[]>> {
  const params = new URLSearchParams();
  if (q?.trim()) params.set('q', q.trim());
  if (deporte?.trim()) params.set('deporte', deporte.trim());
  const qs = params.toString();
  return llamar<EquipoSistemaClub[]>(`/clubes/${clubId}/torneos/equipos-sistema${qs ? `?${qs}` : ''}`);
}

// ----------------------------------------------------------------------------
// Escritura (solo organizador)
// ----------------------------------------------------------------------------

export interface EntradaTorneo {
  nombre: string;
  descripcion?: string;
  deporte?: DeporteTorneo;
  modalidad: ModalidadTorneo;
  cantidadEquipos: number;
  numGrupos?: number;
  clasificanPorGrupo?: number;
  idaYVuelta?: boolean;
  tercerPuesto?: boolean;
  ptsVictoria?: number;
  ptsEmpate?: number;
  ptsDerrota?: number;
  criteriosDesempate?: CriterioDesempate[];
  fechaInicio?: string;
}

export async function crearTorneoAction(clubId: string, datos: EntradaTorneo): Promise<Resultado<TorneoDetalle>> {
  const r = await llamar<TorneoDetalle>(`/clubes/${clubId}/torneos`, {
    metodo: 'POST',
    cuerpo: datos,
    errorPorDefecto: 'Revisa los datos del torneo.',
  });
  if (r.ok) refrescar(r.datos.id);
  return r;
}

export async function actualizarTorneoAction(
  clubId: string,
  torneoId: string,
  datos: Partial<EntradaTorneo> & { estado?: EstadoTorneo },
): Promise<Resultado<TorneoDetalle>> {
  const r = await llamar<TorneoDetalle>(`/clubes/${clubId}/torneos/${torneoId}`, {
    metodo: 'PATCH',
    cuerpo: datos,
    errorPorDefecto: 'No se pudo actualizar el torneo.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function eliminarTorneoAction(clubId: string, torneoId: string): Promise<Resultado<{ ok: true }>> {
  const r = await llamar<{ ok: true }>(`/clubes/${clubId}/torneos/${torneoId}`, { metodo: 'DELETE' });
  if (r.ok) refrescar(torneoId);
  return r;
}

export interface EntradaEquipoTorneo {
  esTemporal: boolean;
  equipoClubId?: string;
  categoriaId?: string;
  nombre?: string;
  siglas?: string;
  colorPrimario?: string;
  contactoDelegado?: string;
  grupo?: string;
  semilla?: number;
  jugadoresTemporales?: JugadorTemporalTorneo[];
}

export async function agregarEquipoTorneoAction(
  clubId: string,
  torneoId: string,
  datos: EntradaEquipoTorneo,
): Promise<Resultado<TorneoEquipo>> {
  const r = await llamar<TorneoEquipo>(`/clubes/${clubId}/torneos/${torneoId}/equipos`, {
    metodo: 'POST',
    cuerpo: datos,
    errorPorDefecto: 'No se pudo inscribir el equipo.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function actualizarEquipoTorneoAction(
  clubId: string,
  torneoId: string,
  equipoId: string,
  datos: Partial<Omit<EntradaEquipoTorneo, 'esTemporal' | 'equipoClubId' | 'categoriaId' | 'grupo' | 'semilla'>> & {
    grupo?: string | null;
    semilla?: number | null;
  },
): Promise<Resultado<TorneoEquipo>> {
  const r = await llamar<TorneoEquipo>(`/clubes/${clubId}/torneos/${torneoId}/equipos/${equipoId}`, {
    metodo: 'PATCH',
    cuerpo: datos,
    errorPorDefecto: 'No se pudo actualizar el equipo.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function retirarEquipoTorneoAction(
  clubId: string,
  torneoId: string,
  equipoId: string,
): Promise<Resultado<{ ok: true }>> {
  const r = await llamar<{ ok: true }>(`/clubes/${clubId}/torneos/${torneoId}/equipos/${equipoId}`, {
    metodo: 'DELETE',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function iniciarTorneoAction(clubId: string, torneoId: string): Promise<Resultado<TorneoDetalle>> {
  const r = await llamar<TorneoDetalle>(`/clubes/${clubId}/torneos/${torneoId}/iniciar`, {
    metodo: 'POST',
    errorPorDefecto: 'No se pudo iniciar el torneo.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function cerrarGruposTorneoAction(clubId: string, torneoId: string): Promise<Resultado<TorneoDetalle>> {
  const r = await llamar<TorneoDetalle>(`/clubes/${clubId}/torneos/${torneoId}/cerrar-grupos`, {
    metodo: 'POST',
    errorPorDefecto: 'No se pudieron cerrar los grupos.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}

export async function registrarResultadoTorneoAction(
  clubId: string,
  torneoId: string,
  partidoId: string,
  datos: {
    marcadorLocal?: number;
    marcadorVisita?: number;
    detalleMarcador?: DetalleMarcadorTorneo;
    fechaHora?: string | null;
    cancha?: string | null;
    estado?: EstadoPartido;
  },
): Promise<Resultado<TorneoDetalle>> {
  const r = await llamar<TorneoDetalle>(`/clubes/${clubId}/torneos/${torneoId}/partidos/${partidoId}`, {
    metodo: 'PATCH',
    cuerpo: datos,
    errorPorDefecto: 'No se pudo guardar el resultado.',
  });
  if (r.ok) refrescar(torneoId);
  return r;
}
