'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatearFechaCorta } from '../../../lib/pagos';
import {
  ETIQUETA_DEPORTE,
  ETIQUETA_ESTADO_TORNEO,
  ETIQUETA_MODALIDAD,
  type EstadoTorneo,
  type TorneoResumen,
} from '../../../lib/torneos';
import { IconoTrofeo } from '../../componentes/deporte/iconos-deporte';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import { ModalConfigurarTorneo } from './modal-configurar-torneo';

interface Props {
  clubId: string;
  clubNombre: string;
  deporteClub: string;
  puedeCrear: boolean;
  torneosIniciales: TorneoResumen[];
  tabDestino?: string;
}

const CLASE_ESTADO: Record<EstadoTorneo, string> = {
  borrador: 'kancha-badge',
  inscripcion: 'kancha-badge alerta',
  en_curso: 'kancha-badge ok',
  finalizado: 'kancha-badge base',
};

function TarjetaTorneo({ t, tabDestino }: { t: TorneoResumen; tabDestino?: string }) {
  const qs = tabDestino === 'fixture' || tabDestino === 'tabla' ? `?tab=${tabDestino}` : '';
  return (
    <Link
      href={`/torneos/${t.id}${qs}`}
      className="kancha-panel flex flex-col justify-between gap-3 transition-colors hover:border-[var(--color-club-primario,#e10600)]"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={CLASE_ESTADO[t.estado]}>{ETIQUETA_ESTADO_TORNEO[t.estado]}</span>
            {!t.puedeEditar && (
              <span className="kancha-badge base" title={`Organizado por ${t.clubOrganizadorNombre}`}>
                SOLO LECTURA
              </span>
            )}
          </div>
          <span className="kancha-badge">{ETIQUETA_DEPORTE[t.deporte].toUpperCase()}</span>
        </div>

        <div>
          <h3 className="kancha-titulo-equipo m-0 text-[1.18rem] leading-snug">{t.nombre}</h3>
          {t.descripcion && <p className="suave m-0 mt-1 line-clamp-2 text-xs">{t.descripcion}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-[var(--borde)] pt-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="suave">Modalidad</span>
          <strong>{ETIQUETA_MODALIDAD[t.modalidad]}</strong>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="suave">Equipos</span>
          <strong>
            {t.equiposInscritos} / {t.cantidadEquipos}
            {t.modalidad === 'grupos_eliminatoria' && t.numGrupos ? ` · ${t.numGrupos} grupos` : ''}
          </strong>
        </div>
        {!t.esOrganizador && (
          <div className="flex items-center justify-between gap-2">
            <span className="suave">Organiza</span>
            <strong>{t.clubOrganizadorNombre}</strong>
          </div>
        )}
        {t.fechaInicio && (
          <div className="flex items-center justify-between gap-2">
            <span className="suave">Inicio</span>
            <span>{formatearFechaCorta(t.fechaInicio)}</span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function GestorTorneos({
  clubId,
  clubNombre,
  deporteClub,
  puedeCrear,
  torneosIniciales,
  tabDestino,
}: Props) {
  const router = useRouter();
  const [torneos, setTorneos] = useState(torneosIniciales);
  const [modalCrear, setModalCrear] = useState(false);

  const propios = torneos.filter((t) => t.esOrganizador);
  const externos = torneos.filter((t) => !t.esOrganizador);

  const titulo =
    tabDestino === 'fixture' ? 'FIXTURE' : tabDestino === 'tabla' ? 'TABLA DE POSICIONES' : 'COMPETENCIAS';

  return (
    <section className="flex flex-col gap-4">
      <div className="kancha-seccion-cabecera">
        <div>
          <span className="kancha-etiqueta">MÓDULO DE COMPETENCIAS</span>
          <h1 className="kancha-titulo-equipo mt-1 mb-0 text-[2.1rem]">{titulo}</h1>
          <p className="sub mt-1.5 mb-0">
            Organiza torneos para {clubNombre.toUpperCase()} con clubes del sistema o equipos temporales, o consulta los
            campeonatos donde participas.
          </p>
        </div>

        {puedeCrear && (
          <BotonDeportivo
            type="button"
            onClick={() => setModalCrear(true)}
            cargando={false}
            texto="+ Nuevo torneo"
            className="boton boton-chico kancha-btn-crear-rapido shrink-0"
          />
        )}
      </div>

      {torneos.length === 0 ? (
        <div className="kancha-panel flex flex-col items-center justify-center gap-3 py-10 text-center">
          <IconoTrofeo width={44} height={44} className="opacity-70" />
          <div className="max-w-[32rem]">
            <h2 className="kancha-titulo-equipo m-0 text-[1.25rem]">AÚN NO HAY TORNEOS ACTIVOS</h2>
            <p className="suave mt-1 mb-0 text-sm">
              {puedeCrear
                ? 'Crea el primer torneo de tu club eligiendo modalidad (liga, eliminación directa o grupos + llaves), cupos y equipos participantes.'
                : 'Cuando tu club organice un torneo o sea inscrito en el torneo de otro club, aparecerá aquí.'}
            </p>
          </div>
          {puedeCrear && (
            <BotonDeportivo
              type="button"
              onClick={() => setModalCrear(true)}
              cargando={false}
              texto="+ Crear primer torneo"
              className="boton boton-chico"
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {propios.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="kancha-panel__etiqueta">ORGANIZADOS POR TU CLUB ({propios.length})</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {propios.map((t) => (
                  <TarjetaTorneo key={t.id} t={t} tabDestino={tabDestino} />
                ))}
              </div>
            </div>
          )}

          {externos.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="kancha-panel__etiqueta">
                  TORNEOS DONDE PARTICIPAS · SOLO LECTURA ({externos.length})
                </span>
                <small className="suave">Los resultados y configuración los gestiona el club organizador.</small>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {externos.map((t) => (
                  <TarjetaTorneo key={t.id} t={t} tabDestino={tabDestino} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ModalConfigurarTorneo
        abierto={modalCrear}
        clubId={clubId}
        deporteClub={deporteClub}
        alCerrar={() => setModalCrear(false)}
        alGuardar={(creado) => {
          setModalCrear(false);
          setTorneos((prev) => [
            {
              ...creado,
              equiposInscritos: creado.equipos.length,
            },
            ...prev,
          ]);
          router.push(`/torneos/${creado.id}`);
        }}
      />
    </section>
  );
}
