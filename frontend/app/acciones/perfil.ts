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

// Sube un documento de identidad al backend, que calcula el hash del contenido y,
// si es el frente de una cédula, lee el número con OCR.
export async function subirDocumento(datos: {
  proposito: 'cedula_frontal' | 'cedula_trasera' | 'partida_nacimiento';
  tipoMime: string;
  nombreArchivo: string;
  contenidoBase64: string;
}): Promise<
  | { ok: true; urlPublica: string; cedulasDetectadas: string[] | null }
  | { ok: false; error: string }
> {
  const token = await obtenerToken();
  if (!token) {
    return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };
  }

  const respuesta = await llamarApi<{ urlPublica: string; cedulasDetectadas: string[] | null }>(
    '/storage/documento',
    { metodo: 'POST', token, cuerpo: datos, timeoutMs: 60_000 },
  );

  if (!respuesta.ok || !respuesta.datos) {
    return {
      ok: false,
      error:
        respuesta.codigo === 'sin_conexion'
          ? 'No pudimos conectar con el servidor. Inténtalo de nuevo.'
          : respuesta.codigo || 'No pudimos subir la imagen. Intenta con otra foto.',
    };
  }

  return { ok: true, ...respuesta.datos };
}

// La fecha de nacimiento sale del registro; la cédula puede venir de ahí o ingresarse al verificar.
export async function verificarIdentidadAdulto(datos: {
  cedula: string;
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
  cedula?: string;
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
