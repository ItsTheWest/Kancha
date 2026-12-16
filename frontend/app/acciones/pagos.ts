'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ipDe, llamarApi } from '../../lib/api';
import { COOKIE_ACCESO } from '../../lib/cookies';
import { mensajeDeError } from '../../lib/pagos';
import type {
  CargoPago,
  ConceptoPago,
  CuentaCobro,
  Destinatario,
  EstadisticasPagos,
  GastoClub,
  Pagina,
  PagoRegistro,
  ResumenTasas,
} from '../../lib/pagos';

type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string };

async function metaCliente() {
  const cabeceras = await headers();
  return { ip: ipDe(cabeceras), agente: cabeceras.get('user-agent') };
}

async function llamar<T>(
  ruta: string,
  opciones: { metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; cuerpo?: unknown; errorPorDefecto?: string; timeoutMs?: number } = {},
): Promise<Resultado<T>> {
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) return { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' };

  const res = await llamarApi<T>(ruta, {
    metodo: opciones.metodo,
    cuerpo: opciones.cuerpo,
    timeoutMs: opciones.timeoutMs,
    token,
    ...(await metaCliente()),
  });
  if (!res.ok || res.datos === null) {
    if (res.status === 403) return { ok: false, error: 'No tienes permiso para esta acción.' };
    return { ok: false, error: mensajeDeError(res.codigo, opciones.errorPorDefecto ?? 'No se pudo completar la acción.') };
  }
  return { ok: true, datos: res.datos };
}

function consulta(filtros: Record<string, string | number | boolean | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) {
    if (v !== undefined && v !== '' && v !== 'todos' && v !== 'todas') p.set(k, String(v));
  }
  const q = p.toString();
  return q ? `?${q}` : '';
}

const refrescar = () => {
  revalidatePath('/pagos');
  revalidatePath('/pagos/registrar');
  revalidatePath('/pagos/conceptos');
  revalidatePath('/pagos/cobro');
};

// ----------------------------------------------------------------------------
// Lecturas
// ----------------------------------------------------------------------------
export async function obtenerResumenTasas(clubId: string): Promise<ResumenTasas | null> {
  const r = await llamar<ResumenTasas>(`/clubes/${clubId}/pagos/configuracion`);
  return r.ok ? r.datos : null;
}

export async function obtenerEstadisticasPagos(clubId: string, mes?: string): Promise<EstadisticasPagos | null> {
  const r = await llamar<EstadisticasPagos>(`/clubes/${clubId}/pagos/estadisticas${consulta({ mes })}`);
  return r.ok ? r.datos : null;
}

export async function obtenerPagosClub(
  clubId: string,
  filtros: Record<string, string | number | undefined> = {},
): Promise<Pagina<PagoRegistro>> {
  const r = await llamar<Pagina<PagoRegistro>>(`/clubes/${clubId}/pagos/pagos${consulta(filtros)}`);
  return r.ok ? r.datos : { items: [], total: 0, pagina: 1, porPagina: 10 };
}

export async function consultarPagosAction(
  clubId: string,
  filtros: Record<string, string | number | undefined>,
): Promise<Resultado<Pagina<PagoRegistro>>> {
  return llamar<Pagina<PagoRegistro>>(`/clubes/${clubId}/pagos/pagos${consulta(filtros)}`);
}

export async function obtenerConceptosClub(clubId: string): Promise<ConceptoPago[]> {
  const r = await llamar<ConceptoPago[]>(`/clubes/${clubId}/pagos/conceptos`);
  return r.ok ? r.datos : [];
}

export async function obtenerCuentasCobro(clubId: string): Promise<CuentaCobro[]> {
  const r = await llamar<CuentaCobro[]>(`/clubes/${clubId}/pagos/cuentas`);
  return r.ok ? r.datos : [];
}

export async function obtenerGastosClub(
  clubId: string,
  filtros: Record<string, string | number | boolean | undefined> = {},
): Promise<Pagina<GastoClub>> {
  const r = await llamar<Pagina<GastoClub>>(`/clubes/${clubId}/pagos/gastos${consulta(filtros)}`);
  return r.ok ? r.datos : { items: [], total: 0, pagina: 1, porPagina: 10 };
}

export async function consultarGastosAction(
  clubId: string,
  filtros: Record<string, string | number | boolean | undefined>,
): Promise<Resultado<Pagina<GastoClub>>> {
  return llamar<Pagina<GastoClub>>(`/clubes/${clubId}/pagos/gastos${consulta(filtros)}`);
}

export async function consultarCargosAction(
  clubId: string,
  filtros: Record<string, string | number | undefined>,
): Promise<Resultado<Pagina<CargoPago>>> {
  return llamar<Pagina<CargoPago>>(`/clubes/${clubId}/pagos/cargos${consulta(filtros)}`);
}

export async function obtenerDestinatariosAction(clubId: string, conceptoId: string): Promise<Resultado<Destinatario[]>> {
  return llamar<Destinatario[]>(`/clubes/${clubId}/pagos/conceptos/${conceptoId}/destinatarios`);
}

// ----------------------------------------------------------------------------
// Configuración, tasas y cuentas
// ----------------------------------------------------------------------------
export async function actualizarConfiguracionAction(
  clubId: string,
  cambios: { monedaCobro?: 'USD' | 'EUR'; tipoTasa?: 'bcv' | 'personalizada' },
): Promise<Resultado<ResumenTasas>> {
  const r = await llamar<ResumenTasas>(`/clubes/${clubId}/pagos/configuracion`, { metodo: 'PUT', cuerpo: cambios });
  if (r.ok) refrescar();
  return r;
}

export async function definirTasaPersonalizadaAction(
  clubId: string,
  tasa: number,
  activar = false,
): Promise<Resultado<ResumenTasas>> {
  const r = await llamar<ResumenTasas>(`/clubes/${clubId}/pagos/tasa-personalizada`, {
    metodo: 'PUT',
    cuerpo: { tasa, activar },
    errorPorDefecto: 'La tasa debe ser un número mayor a cero.',
  });
  if (r.ok) refrescar();
  return r;
}

export async function sincronizarTasasAction(
  clubId: string,
): Promise<Resultado<{ nuevas: number; leidas: number; resumen: ResumenTasas }>> {
  const r = await llamar<{ nuevas: number; leidas: number; resumen: ResumenTasas }>(`/clubes/${clubId}/pagos/tasas/sincronizar`, {
    metodo: 'POST',
    timeoutMs: 30_000,
  });
  if (r.ok) refrescar();
  return r;
}

export interface EntradaCuenta {
  metodo: string;
  titular: string;
  banco?: string;
  identificador: string;
  documentoTitular?: string;
  instrucciones?: string;
  activa?: boolean;
}

export async function guardarCuentaAction(clubId: string, cuentaId: string | null, datos: EntradaCuenta): Promise<Resultado<CuentaCobro>> {
  const r = await llamar<CuentaCobro>(
    cuentaId ? `/clubes/${clubId}/pagos/cuentas/${cuentaId}` : `/clubes/${clubId}/pagos/cuentas`,
    { metodo: cuentaId ? 'PATCH' : 'POST', cuerpo: datos, errorPorDefecto: 'Revisa los datos de la cuenta.' },
  );
  if (r.ok) refrescar();
  return r;
}

export async function eliminarCuentaAction(clubId: string, cuentaId: string): Promise<Resultado<{ ok: true }>> {
  const r = await llamar<{ ok: true }>(`/clubes/${clubId}/pagos/cuentas/${cuentaId}`, { metodo: 'DELETE' });
  if (r.ok) refrescar();
  return r;
}

// ----------------------------------------------------------------------------
// Conceptos y cargos
// ----------------------------------------------------------------------------
export interface EntradaConcepto {
  nombre: string;
  descripcion?: string;
  tipo?: string;
  montoBase: number;
  frecuencia: string;
  diaEmision?: number;
  vencimientoModo?: string;
  vencimientoValor?: number;
  vencimientoFecha?: string;
  alcance?: string;
  categoriaId?: string;
  activo?: boolean;
}

export async function guardarConceptoAction(clubId: string, conceptoId: string | null, datos: EntradaConcepto): Promise<Resultado<ConceptoPago>> {
  const r = await llamar<ConceptoPago>(
    conceptoId ? `/clubes/${clubId}/pagos/conceptos/${conceptoId}` : `/clubes/${clubId}/pagos/conceptos`,
    { metodo: conceptoId ? 'PATCH' : 'POST', cuerpo: datos, errorPorDefecto: 'Revisa los datos del concepto.' },
  );
  if (r.ok) refrescar();
  return r;
}

export async function eliminarConceptoAction(clubId: string, conceptoId: string): Promise<Resultado<{ ok: true }>> {
  const r = await llamar<{ ok: true }>(`/clubes/${clubId}/pagos/conceptos/${conceptoId}`, { metodo: 'DELETE' });
  if (r.ok) refrescar();
  return r;
}

export async function definirDestinatariosAction(
  clubId: string,
  conceptoId: string,
  destinatarios: Array<{ miembroId: string; descuentoTipo?: string; descuentoValor?: number; motivo?: string }>,
): Promise<Resultado<{ destinatarios: Destinatario[]; cargosActualizados: number }>> {
  const r = await llamar<{ destinatarios: Destinatario[]; cargosActualizados: number }>(`/clubes/${clubId}/pagos/conceptos/${conceptoId}/destinatarios`, {
    metodo: 'PUT',
    cuerpo: { destinatarios },
  });
  if (r.ok) refrescar();
  return r;
}

export interface ResultadoEmision {
  creados: number;
  yaExistian: number;
  omitidosPorBeca: number;
  sinDestinatarios: boolean;
  periodo: string;
}

export async function generarCargosAction(clubId: string, conceptoId: string, miembroIds?: string[]): Promise<Resultado<ResultadoEmision>> {
  const r = await llamar<ResultadoEmision>(`/clubes/${clubId}/pagos/conceptos/${conceptoId}/generar`, {
    metodo: 'POST',
    cuerpo: miembroIds ? { miembroIds } : {},
  });
  if (r.ok) refrescar();
  return r;
}

export async function emitirPeriodicosAction(clubId: string): Promise<Resultado<{ creados: number; yaExistian: number; omitidosPorBeca: number; conceptos: number }>> {
  const r = await llamar<{ creados: number; yaExistian: number; omitidosPorBeca: number; conceptos: number }>(
    `/clubes/${clubId}/pagos/conceptos/emitir-periodicos`,
    { metodo: 'POST' },
  );
  if (r.ok) refrescar();
  return r;
}

// ----------------------------------------------------------------------------
// Pagos
// ----------------------------------------------------------------------------
export interface EntradaPago {
  miembroId: string;
  metodo: string;
  monedaPago: string;
  montoPagado: number;
  referencia?: string;
  fechaPago?: string;
  cargoIds?: string[];
  notas?: string;
  aprobar?: boolean;
  tasaManual?: number;
  comprobante?: { nombreArchivo: string; tipoMime: string; contenidoBase64: string };
}

export async function registrarPagoAction(clubId: string, datos: EntradaPago): Promise<Resultado<PagoRegistro>> {
  const r = await llamar<PagoRegistro>(`/clubes/${clubId}/pagos/pagos`, {
    metodo: 'POST',
    cuerpo: datos,
    timeoutMs: 60_000,
    errorPorDefecto: 'Revisa los datos del pago.',
  });
  if (r.ok) refrescar();
  return r;
}

export async function aprobarPagoAction(clubId: string, pagoId: string, tasaManual?: number): Promise<Resultado<PagoRegistro>> {
  const r = await llamar<PagoRegistro>(`/clubes/${clubId}/pagos/pagos/${pagoId}/aprobar`, {
    metodo: 'POST',
    cuerpo: tasaManual ? { tasaManual } : {},
  });
  if (r.ok) refrescar();
  return r;
}

export async function rechazarPagoAction(clubId: string, pagoId: string, motivo: string): Promise<Resultado<PagoRegistro>> {
  const r = await llamar<PagoRegistro>(`/clubes/${clubId}/pagos/pagos/${pagoId}/rechazar`, {
    metodo: 'POST',
    cuerpo: { motivo },
  });
  if (r.ok) refrescar();
  return r;
}

export async function reversarPagoAction(clubId: string, pagoId: string, motivo: string): Promise<Resultado<PagoRegistro>> {
  const r = await llamar<PagoRegistro>(`/clubes/${clubId}/pagos/pagos/${pagoId}/reversar`, {
    metodo: 'POST',
    cuerpo: { motivo },
  });
  if (r.ok) refrescar();
  return r;
}

// ----------------------------------------------------------------------------
// Gastos
// ----------------------------------------------------------------------------
export interface EntradaGasto {
  concepto: string;
  categoriaGasto?: string;
  moneda: string;
  monto: number;
  fechaGasto?: string;
  notas?: string;
  comprobante?: { nombreArchivo: string; tipoMime: string; contenidoBase64: string };
}

export async function crearGastoAction(clubId: string, datos: EntradaGasto): Promise<Resultado<GastoClub>> {
  const r = await llamar<GastoClub>(`/clubes/${clubId}/pagos/gastos`, {
    metodo: 'POST',
    cuerpo: datos,
    timeoutMs: 60_000,
    errorPorDefecto: 'Revisa los datos del gasto.',
  });
  if (r.ok) refrescar();
  return r;
}

export async function anularGastoAction(clubId: string, gastoId: string): Promise<Resultado<{ ok: true }>> {
  const r = await llamar<{ ok: true }>(`/clubes/${clubId}/pagos/gastos/${gastoId}/anular`, { metodo: 'POST' });
  if (r.ok) refrescar();
  return r;
}
