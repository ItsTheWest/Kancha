'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import type { DetallePerfilCompleto } from '../../../lib/api';
import { formatearTelefono, telefonoInternacional } from '../../../lib/datos-personales';
import {
  IconoAlerta,
  IconoBalon,
  IconoGirar,
  IconoImprimir,
  IconoVerificacion,
} from '../deporte/iconos-deporte';
import { etiquetaDeporte, PelotaDeporteSVG } from '../deporte/pelota-deporte';

interface Props {
  perfilCompleto: DetallePerfilCompleto;
}

export function CarnetDigital({ perfilCompleto }: Props) {
  const { usuario, representante, membresias } = perfilCompleto;
  const clubPrincipal = membresias[0] || null;
  const [qrUrl, setQrUrl] = useState<string>('');
  const [vistaReverso, setVistaReverso] = useState(false);

  const verificado = usuario.estadoVerificacion === 'verificado';

  useEffect(() => {
    const enlaceValidacion = `${window.location.origin}/carnet/${usuario.codigoPublico}`;
    QRCode.toDataURL(enlaceValidacion, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0b0f14',
        light: '#ffffff',
      },
    })
      .then((url) => setQrUrl(url))
      .catch((err) => console.error('Error generando QR:', err));
  }, [usuario.codigoPublico]);

  return (
    <div className="kancha-carnet-contenedor">
      <div className="kancha-carnet-escena">
        <div className={`kancha-carnet-tarjeta${vistaReverso ? ' volteada' : ''}`}>
          {/* ANVERSO VERTICAL: CREDENCIAL Y DATOS DEL ATLETA */}
          <div className="kancha-carnet-cara kancha-carnet-cara--frente">
            <div className="kancha-carnet-cinta" aria-hidden="true" />

            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {clubPrincipal?.clubLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={clubPrincipal.clubLogoUrl}
                    alt={clubPrincipal.clubNombre}
                    className="h-9 w-9 shrink-0 object-contain"
                  />
                ) : (
                  <div className="kancha-carnet-emblema">
                    <IconoBalon width={18} height={18} />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="kancha-titulo-equipo truncate text-base text-[var(--texto)]">
                    {clubPrincipal?.clubNombre || 'KANCHA ATHLETICS'}
                  </div>
                  <div className="text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--texto-suave)]">
                    {clubPrincipal?.clubDeporte || 'Carnet Oficial'}
                  </div>
                </div>
              </div>

              <span className={`kancha-badge shrink-0 ${verificado ? 'ok' : 'alerta'}`}>
                {verificado ? (
                  <IconoVerificacion width={12} height={12} className="mr-1" />
                ) : (
                  <IconoAlerta width={12} height={12} className="mr-1" />
                )}
                {verificado ? 'OFICIAL' : 'NO VERIFICADO'}
              </span>
            </div>

            {/* Avatar centrado + Nombre y Tags */}
            <div className="my-4 flex flex-col items-center text-center">
              <div className="kancha-carnet-avatar">
                {usuario.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={usuario.avatarUrl}
                    alt={usuario.nombres}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="kancha-titulo-equipo text-3xl text-[var(--ok)]">
                    {usuario.nombres[0]?.toUpperCase()}
                  </span>
                )}
              </div>

              <h2 className="kancha-titulo-equipo mt-3 mb-0 text-[1.4rem] leading-tight text-[var(--texto)]">
                {usuario.nombres} {usuario.apellidos}
              </h2>

              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                <span className="kancha-badge base">
                  DORSAL #{clubPrincipal?.numeroCamiseta ?? '—'}
                </span>
                <span className="kancha-badge">
                  {(clubPrincipal?.posicion || usuario.rol || 'ATLETA').toUpperCase()}
                </span>
                {usuario.deporte && (
                  <span className="kancha-badge inline-flex items-center gap-1">
                    <PelotaDeporteSVG deporte={usuario.deporte} size={12} />
                    {etiquetaDeporte(usuario.deporte).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            {/* Datos clave del atleta en formato vertical */}
            <div className="grid grid-cols-2 gap-2 border-y border-[var(--borde)] py-2.5 text-left">
              <div>
                <span className="kancha-panel__etiqueta">CÉDULA / ID</span>
                <div className="text-xs font-bold text-[var(--texto)]">
                  {usuario.cedula || 'Sin registrar'}
                </div>
              </div>
              <div>
                <span className="kancha-panel__etiqueta">NACIMIENTO</span>
                <div className="text-xs font-bold text-[var(--texto)]">
                  {usuario.fechaNacimiento || 'Sin especificar'}
                </div>
              </div>
              <div>
                <span className="kancha-panel__etiqueta">CONDICIÓN</span>
                <div className="text-xs font-bold text-[var(--texto)]">
                  {usuario.esMenor ? 'Menor de edad' : 'Mayor de edad'}
                </div>
              </div>
              <div>
                <span className="kancha-panel__etiqueta">ROL</span>
                <div className="text-xs font-bold capitalize text-[var(--texto)]">
                  {usuario.rol === 'propietario' ? 'Propietario' : 'Atleta'}
                </div>
              </div>
            </div>

            {/* Pie del carnet: Código Público y QR */}
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <span className="kancha-panel__etiqueta">ID PÚBLICO DEL ATLETA</span>
                <div className="font-mono text-base font-extrabold tracking-widest text-[var(--ok)]">
                  #{usuario.codigoPublico}
                </div>
                {usuario.esMenor && (
                  <span className="mt-0.5 block text-[0.68rem] font-semibold text-blue-400">
                    Control Parental Activo
                  </span>
                )}
              </div>

              {qrUrl && (
                <div className="shrink-0 bg-white p-1.5 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`QR de ${usuario.nombres}`}
                    className="block h-16 w-16"
                  />
                </div>
              )}
            </div>
          </div>

          {/* REVERSO VERTICAL: FICHA COMPLETA, CONTACTO Y CONTROL PARENTAL */}
          <div className="kancha-carnet-cara kancha-carnet-cara--reverso">
            <div className="kancha-carnet-cinta" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)] pb-2.5">
                <div>
                  <span className="kancha-panel__etiqueta">REVERSO OFICIAL</span>
                  <h3 className="kancha-titulo-equipo m-0 text-lg text-[var(--texto)]">
                    Datos del Atleta
                  </h3>
                </div>
                <span className="kancha-badge">#{usuario.codigoPublico}</span>
              </div>

              <div className="mt-3 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)]/60 pb-1.5">
                  <span className="text-[var(--texto-suave)]">Nombre completo</span>
                  <strong className="text-right text-[var(--texto)]">
                    {usuario.nombres} {usuario.apellidos}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)]/60 pb-1.5">
                  <span className="text-[var(--texto-suave)]">Correo</span>
                  <strong className="truncate text-right text-[var(--texto)]">{usuario.correo}</strong>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)]/60 pb-1.5">
                  <span className="text-[var(--texto-suave)]">Teléfono</span>
                  <strong className="text-right text-[var(--texto)]">
                    {usuario.telefono || 'No registrado'}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)]/60 pb-1.5">
                  <span className="text-[var(--texto-suave)]">Cédula / ID</span>
                  <strong className="text-right text-[var(--texto)]">
                    {usuario.cedula || 'Sin registrar'}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[var(--borde)]/60 pb-1.5">
                  <span className="text-[var(--texto-suave)]">Nacimiento</span>
                  <strong className="text-right text-[var(--texto)]">
                    {usuario.fechaNacimiento || 'Sin especificar'}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--texto-suave)]">Verificación</span>
                  <span className={`kancha-badge ${verificado ? 'ok' : 'alerta'}`}>
                    {verificado ? 'VERIFICADO' : 'PENDIENTE'}
                  </span>
                </div>
              </div>

              {usuario.esMenor && representante ? (
                <div className="mt-3.5 border border-[var(--borde)] bg-[var(--fondo)] p-3">
                  <span className="kancha-panel__etiqueta">REPRESENTANTE LEGAL AVALADO</span>
                  <div className="mt-1 text-xs font-bold text-[var(--texto)]">
                    {representante.nombres} {representante.apellidos}
                  </div>
                  <div className="text-[0.72rem] text-[var(--texto-suave)]">
                    C.I.: {representante.cedula}
                  </div>
                  <a
                    href={`tel:+${telefonoInternacional(representante.telefono)}`}
                    className="mt-1.5 inline-block text-xs font-bold text-[var(--ok)] no-underline"
                  >
                    Emergencia: {formatearTelefono(representante.telefono)}
                  </a>
                </div>
              ) : (
                <div className="mt-3.5 border border-[var(--borde)] bg-[var(--fondo)] p-3 text-[0.74rem] leading-relaxed text-[var(--texto-suave)]">
                  Credencial deportiva expedida por Kancha para competencias, torneos y control de
                  plantilla.
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-dashed border-[var(--borde)] pt-2.5 text-center text-[0.68rem] text-[var(--texto-suave)]">
              Escanea el QR del anverso para validar autenticidad pública.
            </div>
          </div>
        </div>
      </div>

      {/* Acciones bajo la tarjeta: Voltear + único botón de Verificación (o Imprimir si ya está verificado) */}
      <div className="flex w-full flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setVistaReverso((prev) => !prev)}
          className="boton boton-secundario boton-chico flex-1"
        >
          <span className="inline-flex items-center justify-center gap-1.5">
            <IconoGirar width={15} height={15} />
            <span>{vistaReverso ? 'Ver frente' : 'Voltear tarjeta'}</span>
          </span>
        </button>

        {!verificado ? (
          <Link
            href="/perfil/verificacion"
            className="boton boton-chico flex-1 no-underline"
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <IconoVerificacion width={15} height={15} />
              <span>Verificar identidad</span>
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => window.print()}
            className="boton boton-secundario boton-chico flex-1"
            title="Imprimir carnet"
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <IconoImprimir width={15} height={15} />
              <span>Imprimir</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
