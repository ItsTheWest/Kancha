'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ipDe, llamarApi } from '../../lib/api';
import type { ArchivoJugador, CarpetaJugadorResumen, SubcarpetaJugador } from '../../lib/api';
import { COOKIE_ACCESO } from '../../lib/cookies';

async function metaCliente() {
  const cabeceras = await headers();
  return { ip: ipDe(cabeceras), agente: cabeceras.get('user-agent') };
}

export async function obtenerCarpetasClub(clubId: string): Promise<CarpetaJugadorResumen[]> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return [];

  const res = await llamarApi<CarpetaJugadorResumen[]>(`/clubes/${clubId}/archivos`, {
    token,
    ...(await metaCliente()),
  });
  return res.ok && res.datos ? res.datos : [];
}

export async function obtenerArchivosJugadorAction(
  clubId: string,
  miembroId: string,
): Promise<{ ok: true; archivos: ArchivoJugador[] } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<ArchivoJugador[]>(`/clubes/${clubId}/miembros/${miembroId}/archivos`, {
    token,
    ...(await metaCliente()),
  });
  if (!res.ok || !res.datos) return { ok: false, error: 'No se pudieron cargar los archivos.' };
  return { ok: true, archivos: res.datos };
}

export async function subirArchivoJugadorAction(
  clubId: string,
  miembroId: string,
  datos: {
    carpeta: SubcarpetaJugador;
    nombreArchivo: string;
    tipoMime: string;
    contenidoBase64: string;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ urlPublica: string }>(
    `/clubes/${clubId}/miembros/${miembroId}/archivos`,
    { metodo: 'POST', token, cuerpo: datos, timeoutMs: 60_000, ...(await metaCliente()) },
  );
  if (!res.ok) {
    return {
      ok: false,
      error: res.status === 400 ? 'Archivo no válido (JPG, PNG, WebP o PDF de hasta 7 MB).' : 'No se pudo subir el archivo.',
    };
  }

  revalidatePath('/clubes/archivos');
  return { ok: true };
}

export async function eliminarArchivoClubAction(
  clubId: string,
  archivoId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ ok: true }>(`/clubes/${clubId}/archivos/${archivoId}`, {
    metodo: 'DELETE',
    token,
    ...(await metaCliente()),
  });
  if (!res.ok) {
    return {
      ok: false,
      error:
        res.codigo === 'archivo_de_otro_club'
          ? 'Este archivo pertenece a la cuenta del jugador y se gestiona desde su perfil.'
          : 'No se pudo eliminar el archivo.',
    };
  }

  revalidatePath('/clubes/archivos');
  return { ok: true };
}

export async function subirFotoJugadorAction(
  clubId: string,
  miembroId: string,
  datos: { nombreArchivo: string; tipoMime: string; contenidoBase64: string },
): Promise<{ ok: true; urlPublica: string } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ urlPublica: string }>(
    `/clubes/${clubId}/miembros/${miembroId}/foto`,
    { metodo: 'POST', token, cuerpo: datos, timeoutMs: 60_000, ...(await metaCliente()) },
  );
  if (!res.ok || !res.datos) {
    return { ok: false, error: 'No se pudo guardar la foto del jugador.' };
  }

  revalidatePath('/clubes/plantilla');
  revalidatePath('/clubes/archivos');
  return { ok: true, urlPublica: res.datos.urlPublica };
}
