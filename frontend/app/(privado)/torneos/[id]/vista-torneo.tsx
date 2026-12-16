'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatearFechaCorta } from '../../../../lib/pagos';
import {
  ETIQUETA_DEPORTE,
  ETIQUETA_ESTADO_TORNEO,
  ETIQUETA_MODALIDAD,
  type EstadoTorneo,
  type TorneoDetalle,
} from '../../../../lib/torneos';
import {
  eliminarTorneoAction,
  iniciarTorneoAction,
  obtenerTorneoDetalle,
} from '../../../acciones/torneos';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { useToast } from '../../../componentes/ui/toast-deportivo';
import { ModalConfigurarTorneo } from '../modal-configurar-torneo';
import { GestorEquiposTorneo } from './gestor-equipos-torneo';

export type PestanaTorneo = 'resumen' | 'equipos' | 'tabla' | 'llaves' | 'fixture';

interface Props {
  clubId: string;
  deporteClub: string;
  torneoInicial: TorneoDetalle;
  pestanaInicial: PestanaTorneo;
}

const CLASE_ESTADO: Record<EstadoTorneo, string> = {
  borrador: 'kancha-badge',
  inscripcion: 'kancha-badge alerta',
  en_curso: 'kancha-badge ok',
  finalizado: 'kancha-badge base',
};

export function VistaTorneo({ clubId, deporteClub, torneoInicial, pestanaInicial }: Props) {
  const router = useRouter();
  const { mostrarToast } = useToast();
  const [torneo, setTorneo] = useState(torneoInicial);
  const [pestana, setPestana] = useState<PestanaTorneo>(
    pestanaInicial === 'resumen' ? (torneoInicial.estado === 'en_curso' || torneoInicial.estado === 'finalizado' ? 'llaves' : 'equipos') : pestanaInicial,
  );
  const [modalConfig, setModalConfig] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  async function recargar() {
    const res = await obtenerTorneoDetalle(clubId, torneo.id);
    if (res.ok) setTorneo(res.datos);
  }

  async function iniciar() {
    setIniciando(true);
    const res = await iniciarTorneoAction(clubId, torneo.id);
    setIniciando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO INICIAR', mensaje: res.error });
      return;
    }
    setTorneo(res.datos);
    mostrarToast({
      tipo: 'exito',
      titulo: 'TORNEO INICIADO',
      mensaje: 'Se generaron los partidos y el cuadro del torneo.',
    });
    setPestana(res.datos.modalidad === 'eliminatoria' ? 'llaves' : 'tabla');
  }

  async function confirmarBorrado() {
    setEliminando(true);
    const res = await eliminarTorneoAction(clubId, torneo.id);
    setEliminando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
      return;
    }
    mostrarToast({ tipo: 'exito', titulo: 'TORNEO ELIMINADO', mensaje: torneo.nombre });
    router.push('/torneos');
  }

  const puedeIniciar =
    torneo.puedeEditar &&
    (torneo.estado === 'borrador' || torneo.estado === 'inscripcion') &&
    torneo.equipos.length >= 2;

  const pestanas: Array<{ id: PestanaTorneo; etiqueta: string; visible: boolean }> = [
    { id: 'equipos', etiqueta: `Equipos (${torneo.equipos.length})`, visible: true },
    { id: 'tabla', etiqueta: 'Tablas', visible: torneo.modalidad !== 'eliminatoria' },
    { id: 'llaves', etiqueta: 'Rama / Llaves', visible: torneo.modalidad !== 'liga' },
    { id: 'fixture', etiqueta: `Fixture (${torneo.partidos.length})`, visible: true },
  ];

  return (
    <section className="flex flex-col gap-3">
      {!torneo.puedeEditar && (
        <div className="aviso" role="status">
          <strong>Vista de solo lectura:</strong> este torneo es organizado por{' '}
          <strong>{torneo.clubOrganizadorNombre}</strong>. Puedes consultar tablas, calendario y llaves de
          clasificación, pero solo el organizador puede editar resultados o equipos.
        </div>
      )}

      <div className="kancha-panel flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <Link href="/torneos" className="kancha-btn-inline text-xs">
                ← Torneos
              </Link>
              <span className={CLASE_ESTADO[torneo.estado]}>{ETIQUETA_ESTADO_TORNEO[torneo.estado]}</span>
              <span className="kancha-badge">{ETIQUETA_DEPORTE[torneo.deporte].toUpperCase()}</span>
              {!torneo.puedeEditar && <span className="kancha-badge base">SOLO LECTURA</span>}
            </div>
            <h1 className="kancha-titulo-equipo m-0 text-[1.7rem] leading-tight">{torneo.nombre}</h1>
            <p className="suave m-0 mt-1 text-xs">
              {ETIQUETA_MODALIDAD[torneo.modalidad]} · {torneo.equipos.length}/{torneo.cantidadEquipos} equipos
              {torneo.modalidad === 'grupos_eliminatoria' && torneo.numGrupos
                ? ` · ${torneo.numGrupos} grupos (clasifican ${torneo.clasificanPorGrupo}/grupo)`
                : ''}
              {torneo.fechaInicio ? ` · Inicio ${formatearFechaCorta(torneo.fechaInicio)}` : ''}
            </p>
            {torneo.descripcion && <p className="m-0 mt-1.5 text-sm opacity-90">{torneo.descripcion}</p>}
          </div>

          {torneo.puedeEditar && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setModalConfig(true)}
                className="boton boton-secundario boton-chico"
              >
                Configurar
              </button>
              {puedeIniciar && (
                <BotonDeportivo
                  type="button"
                  onClick={iniciar}
                  cargando={iniciando}
                  texto="Iniciar torneo"
                  textoCargando="Generando"
                  className="boton boton-chico"
                />
              )}
              {(torneo.estado === 'borrador' || torneo.estado === 'inscripcion') && (
                <button
                  type="button"
                  onClick={() => setConfirmarEliminar(true)}
                  className="boton boton-secundario boton-chico text-[#ef4444]"
                >
                  Eliminar
                </button>
              )}
            </div>
          )}
        </div>

        <div role="tablist" aria-label="Vistas del torneo" className="flex flex-wrap gap-2 border-t border-[var(--borde)] pt-3">
          {pestanas
            .filter((p) => p.visible)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={pestana === p.id}
                onClick={() => setPestana(p.id)}
                className={`boton boton-chico ${pestana === p.id ? '' : 'boton-secundario'}`}
              >
                {p.etiqueta}
              </button>
            ))}
        </div>
      </div>

      <div className="kancha-panel">
        {pestana === 'equipos' && (
          <GestorEquiposTorneo clubId={clubId} torneo={torneo} alActualizar={recargar} />
        )}

        {pestana !== 'equipos' && (
          <div className="kancha-vacio">
            {torneo.partidos.length === 0
              ? 'Inscribe los equipos y pulsa «Iniciar torneo» para generar el calendario, las tablas y la rama de clasificación.'
              : `Partidos generados: ${torneo.partidos.length}. En el siguiente paso se habilitará la vista visual completa de tablas, fixture y rama de llaves.`}
          </div>
        )}
      </div>

      <ModalConfigurarTorneo
        abierto={modalConfig}
        clubId={clubId}
        deporteClub={deporteClub}
        torneo={torneo}
        alCerrar={() => setModalConfig(false)}
        alGuardar={(actualizado) => {
          setTorneo(actualizado);
          setModalConfig(false);
        }}
      />

      <ModalConfirmacion
        abierto={confirmarEliminar}
        alCerrar={() => setConfirmarEliminar(false)}
        alConfirmar={confirmarBorrado}
        titulo="Eliminar torneo"
        mensaje={
          <>
            ¿Eliminar el torneo <strong>{torneo.nombre}</strong> y todos sus equipos inscritos?
          </>
        }
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </section>
  );
}
