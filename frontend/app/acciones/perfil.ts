'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { llamarApi } from '../../lib/api';
import type { DetallePerfilCompleto } from '../../lib/api';
import { COOKIE_ACCESO } from '../../lib/cookies';

async function obtenerToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_ACCESO)?.value;
}

export async function obtenerPerfilCompleto(): Promise<DetallePerfilCompleto | null> {
  const token = await obtenerToken();
  if (!token) return null;

  const respuesta = await llamarApi<DetallePerfilCompleto>('/perfil', {
    token,
  });

  return respuesta.ok ? respuesta.datos : null;
}

export async function solicitarPresignedUrl(
  nombreArchivo: string,
  tipoMime: string,
  tamanoBytes: number,
  proposito: string,
) {
  const token = await obtenerToken();
  if (!token) {
    return { ok: false, error: 'No has iniciado sesión.' };
  }

  const respuesta = await llamarApi<{
    uploadUrl: string;
    clave: string;
    urlPublica: string;
  }>('/storage/presigned-url', {
    metodo: 'POST',
    token,
    cuerpo: {
      nombreArchivo,
      tipoMime,
      tamanoBytes,
      proposito,
    },
  });

  if (!respuesta.ok || !respuesta.datos) {
    return {
      ok: false,
      error: respuesta.codigo || 'No pudimos generar el enlace de subida seguro.',
    };
  }

  return { ok: true, datos: respuesta.datos };
}

// La cédula y la fecha de nacimiento las toma el backend del registro del usuario.
export async function verificarIdentidadAdulto(datos: {
  documentoFrontalUrl: string;
  documentoTraseroUrl: string;
}) {
  const token = await obtenerToken();
  if (!token) {
    return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };
  }

  const respuesta = await llamarApi<DetallePerfilCompleto>(
    '/perfil/verificar/adulto',
    {
      metodo: 'POST',
      token,
      cuerpo: datos,
    },
  );

  if (!respuesta.ok) {
    return {
      ok: false,
      error:
        respuesta.codigo ||
        'No pudimos completar la verificación. Revisa que la cédula sea válida y no esté registrada.',
    };
  }

  revalidatePath('/perfil');
  revalidatePath('/perfil/verificacion');
  revalidatePath('/');
  return { ok: true, perfil: respuesta.datos };
}

export async function verificarIdentidadMenor(datos: {
  documentoMenorUrl: string;
  representanteNombres: string;
  representanteApellidos: string;
  representanteCedula: string;
  representanteTelefono: string;
  documentoRepresentanteFrontalUrl: string;
  documentoRepresentanteTraseroUrl: string;
}) {
  const token = await obtenerToken();
  if (!token) {
    return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };
  }

  const respuesta = await llamarApi<DetallePerfilCompleto>(
    '/perfil/verificar/menor',
    {
      metodo: 'POST',
      token,
      cuerpo: datos,
    },
  );

  if (!respuesta.ok) {
    return {
      ok: false,
      error:
        respuesta.codigo ||
        'No pudimos registrar la verificación del menor. Verifica los datos del representante.',
    };
  }

  revalidatePath('/perfil');
  revalidatePath('/perfil/verificacion');
  revalidatePath('/');
  return { ok: true, perfil: respuesta.datos };
}

export async function actualizarDatosPerfil(datos: {
  nombres?: string;
  apellidos?: string;
  telefono?: string;
  avatarUrl?: string;
  fechaNacimiento?: string;
  genero?: string;
}) {
  const token = await obtenerToken();
  if (!token) {
    return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };
  }

  const respuesta = await llamarApi<DetallePerfilCompleto>('/perfil', {
    metodo: 'PATCH',
    token,
    cuerpo: datos,
  });

  if (!respuesta.ok) {
    return {
      ok: false,
      error: respuesta.codigo || 'No pudimos actualizar tus datos de perfil.',
    };
  }

  revalidatePath('/perfil');
  return { ok: true, perfil: respuesta.datos };
}
