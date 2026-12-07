import { sql } from 'drizzle-orm';
import { miembrosClub, usuarios } from '../database/schema';

/** Nombre completo de un miembro: el de su cuenta si está vinculado, o el de la ficha local. */
export const nombreMiembroSql = sql<string>`btrim(coalesce(${usuarios.nombres}, ${miembrosClub.nombres}, '') || ' ' || coalesce(${usuarios.apellidos}, ${miembrosClub.apellidos}, ''))`;

export function paginacion(pagina?: number, porPagina?: number) {
  const tamano = Math.min(Math.max(Math.trunc(porPagina ?? 10) || 10, 1), 100);
  const actual = Math.max(Math.trunc(pagina ?? 1) || 1, 1);
  return { limite: tamano, desplazamiento: (actual - 1) * tamano, pagina: actual, porPagina: tamano };
}

export const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
