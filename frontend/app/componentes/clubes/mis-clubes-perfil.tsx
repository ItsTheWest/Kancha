'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ClubItem, DetallePerfilCompleto } from '../../../lib/api';
import { cambiarClubActivo } from '../../acciones/clubes';
import { IconoBalon } from '../deporte/iconos-deporte';
import { ModalKancha } from '../ui/modal-kancha';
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
  const [modalUnirse, setModalUnirse] = useState(false);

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
    <section className="kancha-panel flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="kancha-panel__etiqueta">AFILIACIONES</span>
          <h3 className="kancha-titulo-equipo kancha-panel__titulo text-[1.1rem]">
            MIS CLUBES ({clubes.length})
          </h3>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {esPropietarioPerfil && !tieneClubPropio && (
            <Link href="/clubes/nuevo" className="boton boton-secundario boton-chico no-underline">
              + Crear club
            </Link>
          )}
          <button
            type="button"
            onClick={() => setModalUnirse(true)}
            className="boton boton-chico"
          >
            + Unirme a un club
          </button>
        </div>
      </div>

      {clubes.length === 0 ? (
        <p className="suave m-0 text-sm">
          Aún no perteneces a ningún club. Usa un código o enlace de invitación para unirte.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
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
                className="flex items-center justify-between gap-3 border bg-[var(--fondo)] p-2.5"
                style={{
                  borderColor: esActual ? 'var(--ok)' : 'var(--borde)',
                  borderLeft: `3px solid ${club.colorPrimario || 'var(--ok)'}`,
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {club.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={club.logoUrl}
                      alt={club.nombre}
                      className="h-8 w-8 shrink-0 object-contain"
                    />
                  ) : (
                    <IconoBalon
                      width={22}
                      height={22}
                      style={{ color: club.colorPrimario || 'var(--ok)', flexShrink: 0 }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="kancha-titulo-equipo truncate text-[0.95rem]">
                      {club.nombre}
                    </div>
                    <div className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--texto-suave)]">
                      {club.deporte} · {rolLabel}
                      {dorsal}
                    </div>
                  </div>
                </div>

                {esActual ? (
                  <span className="kancha-badge base shrink-0">ACTIVO</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => alActivar(club)}
                    disabled={cambiandoId === club.id}
                    className="kancha-btn-inline shrink-0"
                  >
                    {cambiandoId === club.id ? '…' : 'Activar'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ModalKancha
        abierto={modalUnirse}
        alCerrar={() => setModalUnirse(false)}
        etiqueta="NUEVO CLUB"
        titulo="Unirme a un club"
        ariaLabel="Unirme a un club"
      >
        <p className="suave m-0 text-sm">
          Pega el código de ficha o el enlace de invitación que te compartió tu club.
        </p>
        <UnirseClubCodigo alUnirse={() => setModalUnirse(false)} />
      </ModalKancha>
    </section>
  );
}
