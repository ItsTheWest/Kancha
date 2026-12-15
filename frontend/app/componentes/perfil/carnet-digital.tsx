'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { DetallePerfilCompleto } from '../../../lib/api';
import { formatearFecha, formatearTelefono, telefonoInternacional } from '../../../lib/datos-personales';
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

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <span className="kancha-panel__etiqueta">{etiqueta}</span>
      <div className="truncate text-xs font-bold text-[var(--texto)]">{valor}</div>
    </div>
  );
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
      width: 320,
      margin: 1,
      color: { dark: '#0b0f14', light: '#ffffff' },
    })
      .then((url) => setQrUrl(url))
      .catch((err) => console.error('Error generando QR:', err));
  }, [usuario.codigoPublico]);

  return (
    <div className="kancha-carnet-contenedor">
      <div className="kancha-carnet-escena">
        <div className={`kancha-carnet-tarjeta${vistaReverso ? ' volteada' : ''}`}>
          {/* ANVERSO COMPACTO: identidad a primera vista */}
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

            <div className="flex items-center gap-3.5 py-2">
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

              <div className="min-w-0 flex-1">
                <h2 className="kancha-titulo-equipo m-0 text-[1.25rem] leading-tight text-[var(--texto)]">
                  {usuario.nombres} {usuario.apellidos}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="kancha-badge base">
                    #{clubPrincipal?.numeroCamiseta ?? '—'}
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
            </div>

            <div className="flex items-end justify-between gap-3 border-t border-[var(--borde)] pt-2.5">
              <div>
                <span className="kancha-panel__etiqueta">ID PÚBLICO</span>
                <div className="font-mono text-base font-extrabold tracking-widest text-[var(--ok)]">
                  #{usuario.codigoPublico}
                </div>
                {usuario.esMenor && (
                  <span className="mt-0.5 block text-[0.68rem] font-semibold text-blue-400">
                    Control Parental Activo
                  </span>
                )}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/kancha-k.png" alt="Kancha" className="h-9 w-9 shrink-0 object-contain" />
            </div>
          </div>

          {/* REVERSO: datos personales, representante y QR */}
          <div className="kancha-carnet-cara kancha-carnet-cara--reverso">
            <div className="kancha-carnet-cinta" aria-hidden="true" />

            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="kancha-panel__etiqueta">REVERSO OFICIAL</span>
                <h3 className="kancha-titulo-equipo m-0 text-base text-[var(--texto)]">
                  Datos del Atleta
                </h3>
              </div>
              <span className="kancha-badge">#{usuario.codigoPublico}</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-y border-[var(--borde)] py-2.5">
              <Dato etiqueta="CÉDULA / ID" valor={usuario.cedula || 'Sin registrar'} />
              <Dato
                etiqueta="NACIMIENTO"
                valor={formatearFecha(usuario.fechaNacimiento) || 'Sin especificar'}
              />
              <Dato
                etiqueta="CONDICIÓN"
                valor={usuario.esMenor ? 'Menor de edad' : 'Mayor de edad'}
              />
              <Dato
                etiqueta="ROL"
                valor={usuario.rol === 'propietario' ? 'Propietario' : 'Atleta'}
              />
              <Dato etiqueta="TELÉFONO" valor={formatearTelefono(usuario.telefono) || 'No registrado'} />
              <Dato etiqueta="CORREO" valor={usuario.correo} />
            </div>

            <div className="flex items-center gap-3">
              {qrUrl && (
                <div className="shrink-0 bg-white p-1.5 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`QR de ${usuario.nombres}`}
                    className="block h-[104px] w-[104px]"
                  />
                </div>
              )}
              <div className="min-w-0 text-[0.7rem] leading-snug text-[var(--texto-suave)]">
                {usuario.esMenor && representante ? (
                  <>
                    <span className="kancha-panel__etiqueta">REPRESENTANTE</span>
                    <div className="text-xs font-bold text-[var(--texto)]">
                      {representante.nombres} {representante.apellidos}
                    </div>
                    <a
                      href={`tel:+${telefonoInternacional(representante.telefono)}`}
                      className="font-bold text-[var(--ok)] no-underline"
                    >
                      {formatearTelefono(representante.telefono)}
                    </a>
                    <div className="mt-1">Escanea el QR para validar este carnet.</div>
                  </>
                ) : (
                  'Escanea el QR para validar la autenticidad pública de este carnet.'
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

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

        {verificado && (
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
