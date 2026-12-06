'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ClubItem, DetallePerfilCompleto } from '../../../lib/api';
import { cambiarClubActivo } from '../../acciones/clubes';
import { IconoBalon } from '../deporte/iconos-deporte';
import { useToast } from '../ui/toast-deportivo';
import { UnirseClubCodigo } from './unirse-club-codigo';

interface MisClubesPerfilProps {
  clubes: ClubItem[];
  clubActivoId?: string;
  membresias: DetallePerfilCompleto['membresias'];
  esPropietarioPerfil: boolean;
}

export function MisClubesPerfil({
  clubes,
  clubActivoId,
  membresias,
  esPropietarioPerfil,
}: MisClubesPerfilProps) {
  const router = useRouter();
  const { mostrarToast } = useToast();
  const [cambiandoId, setCambiandoId] = useState<string | null>(null);
  const [mostrarUnirse, setMostrarUnirse] = useState(false);

  const tieneClubPropio = clubes.some((c) => c.esPropietario);
  const activoId = clubActivoId || clubes[0]?.id;

  const membresiaPorClub = new Map(membresias.map((m) => [m.clubId, m]));

  async function alActivar(club: ClubItem) {
    if (club.id === activoId) return;
    setCambiandoId(club.id);
    try {
      await cambiarClubActivo(club.id);
      mostrarToast({
        tipo: 'info',
        titulo: 'CLUB ACTIVO',
        mensaje: `Ahora estás visualizando ${club.nombre}.`,
      });
      router.refresh();
    } finally {
      setCambiandoId(null);
    }
  }

  return (
    <div
      className="tarjeta"
      style={{
        padding: '1.5rem',
        backgroundColor: 'var(--superficie)',
        border: '1px solid var(--borde)',
        borderRadius: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
          Mis Clubes ({clubes.length})
        </h3>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMostrarUnirse((v) => !v)}
            className="kancha-enlace-tactico"
            style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}
          >
            {mostrarUnirse ? 'Cerrar código' : '+ Unirse con código'}
          </button>

          {esPropietarioPerfil && !tieneClubPropio && (
            <Link href="/clubes/nuevo" className="kancha-enlace-tactico">
              + Crear club
            </Link>
          )}
        </div>
      </div>

      {mostrarUnirse && (
        <div
          style={{
            padding: '0.75rem',
            backgroundColor: 'var(--fondo)',
            border: '1px solid var(--borde)',
            borderRadius: '0.5rem',
          }}
        >
          <UnirseClubCodigo />
        </div>
      )}

      {clubes.length === 0 ? (
        <p className="suave" style={{ fontSize: '0.85rem', margin: 0 }}>
          Aún no perteneces a ningún club. Solicita a tu entrenador o administrador un código de
          vinculación para unirte.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {clubes.map((club) => {
            const esActual = club.id === activoId;
            const detalle = membresiaPorClub.get(club.id);
            const rolLabel = club.esPropietario
              ? 'Propietario'
              : detalle?.rolNombre || club.roles[0] || 'Jugador';
            const dorsal =
              detalle?.numeroCamiseta != null ? ` · Dorsal #${detalle.numeroCamiseta}` : '';

            return (
              <div
                key={club.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  backgroundColor: 'var(--fondo)',
                  borderRadius: '0.5rem',
                  border: `1px solid ${esActual ? 'var(--ok)' : 'var(--borde)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  {club.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={club.logoUrl}
                      alt={club.nombre}
                      style={{
                        width: 28,
                        height: 28,
                        objectFit: 'contain',
                        borderRadius: '0.35rem',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <IconoBalon
                      width={22}
                      height={22}
                      style={{ color: club.colorPrimario || 'var(--ok)', flexShrink: 0 }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {club.nombre}
                    </div>
                    <div className="suave" style={{ fontSize: '0.75rem' }}>
                      {club.deporte.toUpperCase()} · {rolLabel}
                      {dorsal}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {esActual ? (
                    <span className="kancha-badge base">ACTIVO</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => alActivar(club)}
                      disabled={cambiandoId === club.id}
                      className="kancha-btn-inline"
                    >
                      {cambiandoId === club.id ? '…' : 'Activar'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
