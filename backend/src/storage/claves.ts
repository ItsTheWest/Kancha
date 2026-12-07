import { randomUUID } from 'node:crypto';

// Estructura de carpetas del bucket de Cloudflare R2 (ver migración 011).
//   usuarios/{usuarioId}/{proposito}/{uuid}.{ext}
//   clubes/{clubId}/logo/{uuid}.{ext}
//   clubes/{clubId}/jugadores/{miembroId}/documentos/{uuid}.{ext}
//   clubes/{clubId}/jugadores/{miembroId}/comprobantes-pago/{uuid}.{ext}
//   clubes/{clubId}/alineaciones/{alineacionId}/{uuid}.{ext}

export type CarpetaJugador = 'documentos' | 'comprobantes';

const SUBCARPETA: Record<CarpetaJugador, string> = {
  documentos: 'documentos',
  comprobantes: 'comprobantes-pago',
};

export function extensionDe(nombreArchivo: string, porDefecto = 'bin'): string {
  const ext = nombreArchivo.includes('.') ? nombreArchivo.split('.').pop() : undefined;
  const limpia = (ext ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  return limpia || porDefecto;
}

export function claveUsuario(usuarioId: string, proposito: string, extension: string): string {
  return `usuarios/${usuarioId}/${proposito}/${randomUUID()}.${extension}`;
}

export function claveJugador(
  clubId: string,
  miembroId: string,
  carpeta: CarpetaJugador,
  extension: string,
): string {
  return `clubes/${clubId}/jugadores/${miembroId}/${SUBCARPETA[carpeta]}/${randomUUID()}.${extension}`;
}

export function claveLogoClub(clubId: string, extension: string): string {
  return `clubes/${clubId}/logo/${randomUUID()}.${extension}`;
}

export function claveGasto(clubId: string, extension: string): string {
  return `clubes/${clubId}/gastos/${randomUUID()}.${extension}`;
}

export function claveAlineacion(clubId: string, alineacionId: string, extension: string): string {
  return `clubes/${clubId}/alineaciones/${alineacionId}/${randomUUID()}.${extension}`;
}
