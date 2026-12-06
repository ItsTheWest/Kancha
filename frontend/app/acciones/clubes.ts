'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ipDe, llamarApi } from '../../lib/api';
import type {
  AlineacionClub,
  CategoriaClub,
  ClubItem,
  MiembroPlantilla,
  RespuestaPlantilla,
} from '../../lib/api';
import {
  COOKIE_ACCESO,
  COOKIE_CLUB_ACTIVO,
  TTL_CLUB_ACTIVO_SEG,
  opcionesCookieCliente,
} from '../../lib/cookies';

export type EstadoCrearClub =
  | {
      error?: string;
      limiteAlcanzado?: boolean;
      errores?: Record<string, string>;
      campos?: Record<string, string>;
      exito?: boolean;
    }
  | undefined;

export type EstadoActualizarClub =
  | {
      error?: string;
      errores?: Record<string, string>;
      campos?: Record<string, string>;
      exito?: boolean;
    }
  | undefined;

async function metaCliente() {
  const cabeceras = await headers();
  return { ip: ipDe(cabeceras), agente: cabeceras.get('user-agent') };
}

const texto = (datos: FormData, nombre: string) => String(datos.get(nombre) ?? '').trim();

export async function obtenerMisClubes(): Promise<ClubItem[]> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return [];

  const res = await llamarApi<ClubItem[]>('/clubes/mis-clubes', {
    token,
    ...(await metaCliente()),
  });

  return res.ok && res.datos ? res.datos : [];
}

export async function cambiarClubActivo(clubId: string) {
  const jar = await cookies();
  jar.set(COOKIE_CLUB_ACTIVO, clubId, opcionesCookieCliente(TTL_CLUB_ACTIVO_SEG));
  revalidatePath('/', 'layout');
}

export async function crearClubAction(
  _anterior: EstadoCrearClub,
  datos: FormData
): Promise<EstadoCrearClub> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) redirect('/login');

  const nombre = texto(datos, 'nombre');
  const slug = texto(datos, 'slug') || undefined;
  const deporte = texto(datos, 'deporte') || 'futbol';
  const ciudad = texto(datos, 'ciudad') || undefined;
  const logoUrl = texto(datos, 'logoUrl') || undefined;
  const colorPrimario = texto(datos, 'colorPrimario') || '#3ecf8e';
  const colorSecundario = texto(datos, 'colorSecundario') || '#1f7a52';
  const colorAcento = texto(datos, 'colorAcento') || '#6ef0b0';
  const colorFondo = texto(datos, 'colorFondo') || '#0b0f14';

  const campos = {
    nombre,
    slug: slug ?? '',
    deporte,
    ciudad: ciudad ?? '',
    colorPrimario,
    colorSecundario,
    colorAcento,
    colorFondo,
  };

  const errores: Record<string, string> = {};
  if (!nombre) {
    errores.nombre = 'Ingresa el nombre del club.';
  } else if (nombre.length < 2) {
    errores.nombre = 'El nombre debe tener al menos 2 caracteres.';
  }

  if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errores.slug = 'El enlace solo puede contener letras minúsculas, números y guiones.';
  }

  if (Object.keys(errores).length > 0) {
    return { errores, campos };
  }

  const respuesta = await llamarApi<ClubItem>('/clubes', {
    metodo: 'POST',
    token,
    cuerpo: {
      nombre,
      slug,
      deporte,
      ciudad,
      logoUrl,
      colorPrimario,
      colorSecundario,
      colorAcento,
      colorFondo,
    },
    ...(await metaCliente()),
  });

  if (!respuesta.ok || !respuesta.datos) {
    if (respuesta.codigo === 'limite_clubes_alcanzado') {
      return {
        error:
          'Has alcanzado el límite de 1 club propio en tu plan actual. Para administrar múltiples clubes desde una sola cuenta, actualiza a un plan PRO.',
        limiteAlcanzado: true,
        campos,
      };
    }
    return {
      error: 'No pudimos crear el club. Verifica los datos e inténtalo nuevamente.',
      campos,
    };
  }

  // Activar automáticamente el club recién creado
  const jar = await cookies();
  jar.set(COOKIE_CLUB_ACTIVO, respuesta.datos.id, opcionesCookieCliente(TTL_CLUB_ACTIVO_SEG));

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function actualizarClubAction(
  _anterior: EstadoActualizarClub,
  datos: FormData
): Promise<EstadoActualizarClub> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) redirect('/login');

  const clubId = texto(datos, 'clubId');
  if (!clubId) {
    return { error: 'Identificador del club no proporcionado.' };
  }

  const nombre = texto(datos, 'nombre');
  const deporte = texto(datos, 'deporte') || 'futbol';
  const ciudad = texto(datos, 'ciudad') || undefined;
  const logoUrl = texto(datos, 'logoUrl') || undefined;
  const colorPrimario = texto(datos, 'colorPrimario') || '#3ecf8e';
  const colorSecundario = texto(datos, 'colorSecundario') || '#1f7a52';
  const colorAcento = texto(datos, 'colorAcento') || '#6ef0b0';
  const colorFondo = texto(datos, 'colorFondo') || '#0b0f14';

  const campos = {
    clubId,
    nombre,
    deporte,
    ciudad: ciudad ?? '',
    colorPrimario,
    colorSecundario,
    colorAcento,
    colorFondo,
  };

  const errores: Record<string, string> = {};
  if (!nombre) {
    errores.nombre = 'Ingresa el nombre del club.';
  } else if (nombre.length < 2) {
    errores.nombre = 'El nombre debe tener al menos 2 caracteres.';
  }

  if (Object.keys(errores).length > 0) {
    return { errores, campos };
  }

  const respuesta = await llamarApi<ClubItem>(`/clubes/${clubId}`, {
    metodo: 'PATCH',
    token,
    cuerpo: {
      nombre,
      ciudad,
      logoUrl,
      colorPrimario,
      colorSecundario,
      colorAcento,
      colorFondo,
    },
    ...(await metaCliente()),
  });

  if (!respuesta.ok || !respuesta.datos) {
    return {
      error: 'No pudimos actualizar los datos del club. Verifica los datos e inténtalo nuevamente.',
      campos,
    };
  }

  // Activar y sincronizar la cookie con el club recién actualizado para que el layout SSR refleje los nuevos colores
  const jar = await cookies();
  jar.set(COOKIE_CLUB_ACTIVO, clubId, opcionesCookieCliente(TTL_CLUB_ACTIVO_SEG));

  revalidatePath('/', 'layout');
  revalidatePath('/clubes/editar');
  redirect('/');
}

// ============================================================================
// Categorías del Club
// ============================================================================

export async function obtenerCategoriasClub(clubId: string): Promise<CategoriaClub[]> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return [];

  const res = await llamarApi<CategoriaClub[]>(`/clubes/${clubId}/categorias`, {
    token,
    ...(await metaCliente()),
  });

  return res.ok && res.datos ? res.datos : [];
}

export async function crearCategoriaAction(
  clubId: string,
  datos: { nombre: string; descripcion?: string },
): Promise<{ ok: true; categoria: CategoriaClub } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const nombre = datos.nombre.trim();
  if (!nombre) return { ok: false, error: 'Ingresa el nombre de la categoría.' };

  const res = await llamarApi<CategoriaClub>(`/clubes/${clubId}/categorias`, {
    metodo: 'POST',
    token,
    cuerpo: {
      nombre,
      descripcion: datos.descripcion?.trim() || undefined,
    },
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    if (res.codigo === 'categoria_duplicada') {
      return { ok: false, error: 'Ya existe una categoría con ese nombre en el club.' };
    }
    if (res.codigo === 'no_autorizado_administrar_club') {
      return { ok: false, error: 'Solo administradores o entrenadores pueden gestionar categorías.' };
    }
    return { ok: false, error: 'No se pudo crear la categoría.' };
  }

  revalidatePath('/clubes/categorias');
  revalidatePath('/');
  return { ok: true, categoria: res.datos };
}

export async function actualizarCategoriaAction(
  clubId: string,
  categoriaId: string,
  datos: { nombre?: string; descripcion?: string },
): Promise<{ ok: true; categoria: CategoriaClub } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<CategoriaClub>(`/clubes/${clubId}/categorias/${categoriaId}`, {
    metodo: 'PATCH',
    token,
    cuerpo: {
      ...(datos.nombre !== undefined ? { nombre: datos.nombre.trim() } : {}),
      ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion.trim() } : {}),
    },
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    if (res.codigo === 'categoria_duplicada') {
      return { ok: false, error: 'Ya existe otra categoría con ese nombre.' };
    }
    if (res.codigo === 'categoria_general_protegida') {
      return { ok: false, error: 'La categoría General no puede ser renombrada.' };
    }
    return { ok: false, error: 'No se pudo actualizar la categoría.' };
  }

  revalidatePath('/clubes/categorias');
  return { ok: true, categoria: res.datos };
}

export async function eliminarCategoriaAction(
  clubId: string,
  categoriaId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ ok: true }>(`/clubes/${clubId}/categorias/${categoriaId}`, {
    metodo: 'DELETE',
    token,
    ...(await metaCliente()),
  });

  if (!res.ok) {
    if (res.codigo === 'categoria_general_protegida') {
      return { ok: false, error: 'No puedes eliminar la categoría por defecto (General).' };
    }
    return { ok: false, error: 'No se pudo eliminar la categoría.' };
  }

  revalidatePath('/clubes/categorias');
  return { ok: true };
}

// ============================================================================
// Plantilla de Miembros (Manuales + Vinculados)
// ============================================================================

export async function obtenerPlantillaClub(
  clubId: string,
  categoriaId?: string,
): Promise<RespuestaPlantilla> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { miembros: [], rolesDisponibles: [] };

  const query = categoriaId ? `?categoriaId=${encodeURIComponent(categoriaId)}` : '';
  const res = await llamarApi<RespuestaPlantilla>(`/clubes/${clubId}/miembros${query}`, {
    token,
    ...(await metaCliente()),
  });

  return res.ok && res.datos ? res.datos : { miembros: [], rolesDisponibles: [] };
}

export async function crearMiembroManualAction(
  clubId: string,
  datos: {
    nombres: string;
    apellidos: string;
    categoriaId?: string;
    numeroCamiseta?: number;
    posicion?: string;
    fechaNacimiento?: string;
    telefonoContacto?: string;
    cedulaReferencia?: string;
    rolNombre?: string;
  },
): Promise<{ ok: true; miembro: MiembroPlantilla } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<MiembroPlantilla>(`/clubes/${clubId}/miembros/manual`, {
    metodo: 'POST',
    token,
    cuerpo: datos,
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    return { ok: false, error: res.codigo || 'No se pudo registrar al jugador.' };
  }

  revalidatePath('/clubes/plantilla');
  revalidatePath('/clubes/categorias');
  revalidatePath('/');
  return { ok: true, miembro: res.datos };
}

export async function vincularUsuarioClubAction(
  clubId: string,
  datos: {
    identificador: string;
    miembroManualId?: string;
    categoriaId?: string;
    numeroCamiseta?: number;
    posicion?: string;
    rolNombre?: string;
  },
): Promise<{ ok: true; miembro: MiembroPlantilla } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<MiembroPlantilla>(`/clubes/${clubId}/miembros/vincular`, {
    metodo: 'POST',
    token,
    cuerpo: datos,
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    if (res.codigo === 'usuario_no_encontrado') {
      return { ok: false, error: 'No existe ningún usuario en Kancha con ese correo o código público.' };
    }
    if (res.codigo === 'usuario_ya_es_miembro') {
      return { ok: false, error: 'Ese usuario ya forma parte de este club.' };
    }
    return { ok: false, error: 'No se pudo vincular al usuario.' };
  }

  revalidatePath('/clubes/plantilla');
  revalidatePath('/clubes/categorias');
  revalidatePath('/');
  return { ok: true, miembro: res.datos };
}

export async function actualizarMiembroAction(
  clubId: string,
  miembroId: string,
  datos: {
    nombres?: string;
    apellidos?: string;
    categoriaId?: string;
    numeroCamiseta?: number | null;
    posicion?: string | null;
    fechaNacimiento?: string;
    telefonoContacto?: string;
    cedulaReferencia?: string;
    estado?: 'activo' | 'inactivo' | 'suspendido';
    rolNombre?: string;
  },
): Promise<{ ok: true; miembro: MiembroPlantilla } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<MiembroPlantilla>(`/clubes/${clubId}/miembros/${miembroId}`, {
    metodo: 'PATCH',
    token,
    cuerpo: datos,
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    if (res.codigo === 'rol_administrador_protegido') {
      return { ok: false, error: 'El rol de Administrador está predefinido y no puede modificarse.' };
    }
    return { ok: false, error: 'No se pudo actualizar la ficha del miembro.' };
  }

  revalidatePath('/clubes/plantilla');
  revalidatePath('/clubes/categorias');
  revalidatePath('/');
  return { ok: true, miembro: res.datos };
}

export async function eliminarMiembroAction(
  clubId: string,
  miembroId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ ok: true }>(`/clubes/${clubId}/miembros/${miembroId}`, {
    metodo: 'DELETE',
    token,
    ...(await metaCliente()),
  });

  if (!res.ok) {
    if (res.codigo === 'no_puedes_eliminar_creador' || res.codigo === 'no_puedes_eliminar_administrador') {
      return { ok: false, error: 'El usuario Administrador del club no se puede eliminar.' };
    }
    return { ok: false, error: 'No se pudo retirar al miembro.' };
  }

  revalidatePath('/clubes/plantilla');
  revalidatePath('/clubes/categorias');
  revalidatePath('/');
  return { ok: true };
}

export async function unirseConCodigoAction(
  codigo: string,
): Promise<{ ok: true; clubId: string; clubNombre: string } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const limpio = codigo.trim().toUpperCase();
  if (!limpio) return { ok: false, error: 'Ingresa un código de vinculación.' };

  const res = await llamarApi<{ ok: true; clubId: string; clubNombre: string }>('/clubes/unirse', {
    metodo: 'POST',
    token,
    cuerpo: { codigo: limpio },
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    if (res.codigo === 'codigo_vinculacion_invalido') {
      return { ok: false, error: 'Código inválido o ya utilizado.' };
    }
    if (res.codigo === 'usuario_ya_es_miembro') {
      return { ok: false, error: 'Ya formas parte de ese club.' };
    }
    return { ok: false, error: 'No se pudo reclamar la ficha.' };
  }

  const jar = await cookies();
  jar.set(COOKIE_CLUB_ACTIVO, res.datos.clubId, opcionesCookieCliente(TTL_CLUB_ACTIVO_SEG));

  revalidatePath('/', 'layout');
  revalidatePath('/perfil');
  return { ok: true, clubId: res.datos.clubId, clubNombre: res.datos.clubNombre };
}

// ============================================================================
// Alineaciones y Formaciones
// ============================================================================

export async function obtenerAlineacionesClub(
  clubId: string,
  categoriaId?: string,
): Promise<AlineacionClub[]> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return [];

  const query = categoriaId ? `?categoriaId=${encodeURIComponent(categoriaId)}` : '';
  const res = await llamarApi<AlineacionClub[]>(`/clubes/${clubId}/alineaciones${query}`, {
    token,
    ...(await metaCliente()),
  });

  return res.ok && res.datos ? res.datos : [];
}

export interface EntradaGuardarAlineacion {
  nombre: string;
  categoriaId?: string;
  esquema: string;
  notas?: string;
  esPrincipal?: boolean;
  jugadores: Array<{
    miembroId: string;
    rolConvocatoria: 'titular' | 'suplente';
    posicionTactica: string;
    posX: number;
    posY: number;
    orden: number;
    esCapitan: boolean;
  }>;
}

export async function crearAlineacionAction(
  clubId: string,
  datos: EntradaGuardarAlineacion,
): Promise<{ ok: true; alineacion: AlineacionClub } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<AlineacionClub>(`/clubes/${clubId}/alineaciones`, {
    metodo: 'POST',
    token,
    cuerpo: datos,
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    return { ok: false, error: res.codigo || 'No se pudo guardar la alineación.' };
  }

  revalidatePath('/clubes/alineaciones');
  revalidatePath('/');
  return { ok: true, alineacion: res.datos };
}

export async function actualizarAlineacionAction(
  clubId: string,
  alineacionId: string,
  datos: EntradaGuardarAlineacion,
): Promise<{ ok: true; alineacion: AlineacionClub } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<AlineacionClub>(`/clubes/${clubId}/alineaciones/${alineacionId}`, {
    metodo: 'PATCH',
    token,
    cuerpo: datos,
    ...(await metaCliente()),
  });

  if (!res.ok || !res.datos) {
    return { ok: false, error: res.codigo || 'No se pudo actualizar la alineación.' };
  }

  revalidatePath('/clubes/alineaciones');
  revalidatePath('/');
  return { ok: true, alineacion: res.datos };
}

export async function marcarAlineacionPrincipalAction(
  clubId: string,
  alineacionId: string,
): Promise<{ ok: true; alineacion: AlineacionClub } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<AlineacionClub>(
    `/clubes/${clubId}/alineaciones/${alineacionId}/principal`,
    {
      metodo: 'PATCH',
      token,
      ...(await metaCliente()),
    },
  );

  if (!res.ok || !res.datos) {
    return { ok: false, error: res.codigo || 'No se pudo marcar como alineación principal.' };
  }

  revalidatePath('/clubes/alineaciones');
  revalidatePath('/');
  return { ok: true, alineacion: res.datos };
}

export async function eliminarAlineacionAction(
  clubId: string,
  alineacionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<{ ok: true }>(`/clubes/${clubId}/alineaciones/${alineacionId}`, {
    metodo: 'DELETE',
    token,
    ...(await metaCliente()),
  });

  if (!res.ok) {
    return { ok: false, error: 'No se pudo eliminar la alineación.' };
  }

  revalidatePath('/clubes/alineaciones');
  revalidatePath('/');
  return { ok: true };
}
