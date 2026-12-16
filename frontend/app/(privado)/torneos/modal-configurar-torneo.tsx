'use client';

import { useEffect, useState } from 'react';
import { soloDigitos } from '../../../lib/datos-personales';
import {
  DESCRIPCION_MODALIDAD,
  ETIQUETA_DEPORTE,
  ETIQUETA_MODALIDAD,
  describirFormatoLlave,
  type DeporteTorneo,
  type ModalidadTorneo,
  type TorneoDetalle,
} from '../../../lib/torneos';
import { actualizarTorneoAction, crearTorneoAction } from '../../acciones/torneos';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import { ModalKancha } from '../../componentes/ui/modal-kancha';
import { SelectorFecha } from '../../componentes/ui/selector-fecha';
import { SelectorPersonalizado } from '../../componentes/ui/selector-personalizado';
import { useToast } from '../../componentes/ui/toast-deportivo';

interface Props {
  abierto: boolean;
  clubId: string;
  deporteClub: string;
  torneo?: TorneoDetalle | null;
  alCerrar: () => void;
  alGuardar: (torneo: TorneoDetalle) => void;
}

const MODALIDADES: ModalidadTorneo[] = ['grupos_eliminatoria', 'liga', 'eliminatoria'];

export function ModalConfigurarTorneo({ abierto, clubId, deporteClub, torneo, alCerrar, alGuardar }: Props) {
  const { mostrarToast } = useToast();
  const editando = Boolean(torneo);
  const estructuraBloqueada = Boolean(torneo && (torneo.estado === 'en_curso' || torneo.estado === 'finalizado'));

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [deporte, setDeporte] = useState<DeporteTorneo>('futbol');
  const [modalidad, setModalidad] = useState<ModalidadTorneo>('grupos_eliminatoria');
  const [cantidadEquipos, setCantidadEquipos] = useState('8');
  const [numGrupos, setNumGrupos] = useState('2');
  const [clasificanPorGrupo, setClasificanPorGrupo] = useState('2');
  const [idaYVuelta, setIdaYVuelta] = useState(false);
  const [tercerPuesto, setTercerPuesto] = useState(false);
  const [ptsVictoria, setPtsVictoria] = useState('3');
  const [ptsEmpate, setPtsEmpate] = useState('1');
  const [ptsDerrota, setPtsDerrota] = useState('0');
  const [fechaInicio, setFechaInicio] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    if (torneo) {
      setNombre(torneo.nombre);
      setDescripcion(torneo.descripcion ?? '');
      setDeporte(torneo.deporte);
      setModalidad(torneo.modalidad);
      setCantidadEquipos(String(torneo.cantidadEquipos));
      setNumGrupos(String(torneo.numGrupos ?? 2));
      setClasificanPorGrupo(String(torneo.clasificanPorGrupo ?? 2));
      setIdaYVuelta(torneo.idaYVuelta);
      setTercerPuesto(torneo.tercerPuesto);
      setPtsVictoria(String(torneo.ptsVictoria));
      setPtsEmpate(String(torneo.ptsEmpate));
      setPtsDerrota(String(torneo.ptsDerrota));
      setFechaInicio(torneo.fechaInicio ?? '');
    } else {
      const depValido = Object.keys(ETIQUETA_DEPORTE).includes(deporteClub)
        ? (deporteClub as DeporteTorneo)
        : 'futbol';
      setNombre('');
      setDescripcion('');
      setDeporte(depValido);
      setModalidad('grupos_eliminatoria');
      setCantidadEquipos('8');
      setNumGrupos('2');
      setClasificanPorGrupo('2');
      setIdaYVuelta(false);
      setTercerPuesto(false);
      setPtsVictoria('3');
      setPtsEmpate('1');
      setPtsDerrota('0');
      setFechaInicio('');
    }
  }, [abierto, torneo, deporteClub]);

  const cantNum = Number(cantidadEquipos) || 0;
  const gruposNum = Number(numGrupos) || 0;
  const clasifNum = Number(clasificanPorGrupo) || 0;
  const totalClasifican = gruposNum * clasifNum;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim()) return setError('Indica el nombre del torneo.');
    if (cantNum < 2 || cantNum > (modalidad === 'eliminatoria' ? 32 : 64)) {
      return setError(
        modalidad === 'eliminatoria'
          ? 'La eliminación directa admite entre 2 y 32 equipos.'
          : 'La cantidad de equipos debe estar entre 2 y 64.',
      );
    }
    if (modalidad === 'grupos_eliminatoria') {
      if (gruposNum < 1 || gruposNum > 16) return setError('Elige entre 1 y 16 grupos.');
      if (clasifNum < 1 || clasifNum > 8) return setError('Pueden clasificar entre 1 y 8 equipos por grupo.');
      if (cantNum < gruposNum * 2) return setError('Debe haber al menos 2 equipos por cada grupo.');
      if (totalClasifican < 2) return setError('Deben clasificar al menos 2 equipos a llaves.');
      if (totalClasifican > 32) return setError('El total de clasificados a llaves no puede superar 32.');
    }

    setGuardando(true);
    try {
      const base = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined,
        deporte,
        ptsVictoria: Number(ptsVictoria || 0),
        ptsEmpate: Number(ptsEmpate || 0),
        ptsDerrota: Number(ptsDerrota || 0),
        fechaInicio: fechaInicio || undefined,
      };

      const res = torneo
        ? await actualizarTorneoAction(
            clubId,
            torneo.id,
            estructuraBloqueada
              ? base
              : {
                  ...base,
                  modalidad,
                  cantidadEquipos: cantNum,
                  numGrupos: modalidad === 'grupos_eliminatoria' ? gruposNum : undefined,
                  clasificanPorGrupo: modalidad === 'grupos_eliminatoria' ? clasifNum : undefined,
                  idaYVuelta,
                  tercerPuesto: modalidad === 'liga' ? false : tercerPuesto,
                },
          )
        : await crearTorneoAction(clubId, {
            ...base,
            modalidad,
            cantidadEquipos: cantNum,
            numGrupos: modalidad === 'grupos_eliminatoria' ? gruposNum : undefined,
            clasificanPorGrupo: modalidad === 'grupos_eliminatoria' ? clasifNum : undefined,
            idaYVuelta,
            tercerPuesto: modalidad === 'liga' ? false : tercerPuesto,
          });

      if (!res.ok) return setError(res.error);
      mostrarToast({
        tipo: 'exito',
        titulo: editando ? 'TORNEO ACTUALIZADO' : 'TORNEO CREADO',
        mensaje: res.datos.nombre,
      });
      alGuardar(res.datos);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={abierto}
      alCerrar={guardando ? () => undefined : alCerrar}
      etiqueta="COMPETENCIAS"
      titulo={editando ? 'Configurar torneo' : 'Nuevo torneo'}
      ariaLabel={editando ? 'Configurar torneo' : 'Nuevo torneo'}
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        {error && (
          <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
            {error}
          </div>
        )}

        <div className="par">
          <label>
            Nombre del torneo *
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={120}
              placeholder="Ej: Copa Apertura Sub-15"
              autoFocus
            />
          </label>
          <label>
            Deporte
            <SelectorPersonalizado
              ariaLabel="Deporte del torneo"
              valor={deporte}
              alCambiar={(v) => setDeporte(v as DeporteTorneo)}
              opciones={(Object.keys(ETIQUETA_DEPORTE) as DeporteTorneo[]).map((d) => ({
                valor: d,
                etiqueta: ETIQUETA_DEPORTE[d],
              }))}
            />
          </label>
        </div>

        <label>
          Descripción (opcional)
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            maxLength={500}
            placeholder="Sede, categoría o notas de la edición…"
          />
        </label>

        <div>
          <span className="mb-1.5 block text-xs font-bold tracking-[0.06em] uppercase text-[var(--texto-suave)]">
            Modalidad de juego
          </span>
          <div className="grid gap-2 sm:grid-cols-3">
            {MODALIDADES.map((m) => {
              const activo = modalidad === m;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={estructuraBloqueada}
                  onClick={() => setModalidad(m)}
                  className={`flex flex-col items-start gap-1 border p-2.5 text-left transition-colors ${
                    activo
                      ? 'border-[var(--color-club-primario,#e10600)] bg-[color-mix(in_srgb,var(--color-club-primario,#e10600)_10%,var(--fondo))]'
                      : 'border-[var(--borde)] bg-[var(--fondo)] hover:border-[var(--texto-suave)]'
                  } ${estructuraBloqueada ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                >
                  <strong className="text-xs tracking-[0.04em] uppercase">{ETIQUETA_MODALIDAD[m]}</strong>
                  <small className="suave text-[11px] leading-snug">{DESCRIPCION_MODALIDAD[m]}</small>
                </button>
              );
            })}
          </div>
          {estructuraBloqueada && (
            <small className="suave mt-1 block">
              El torneo ya inició: la modalidad y estructura de grupos quedan bloqueadas.
            </small>
          )}
        </div>

        <div className="par">
          <label>
            Cantidad de equipos ({modalidad === 'eliminatoria' ? '2–32' : '2–64'}) *
            <input
              type="text"
              inputMode="numeric"
              value={cantidadEquipos}
              onChange={(e) => setCantidadEquipos(soloDigitos(e.target.value, 2))}
              disabled={estructuraBloqueada}
            />
          </label>
          <label>
            Fecha de inicio (opcional)
            <SelectorFecha
              valor={fechaInicio}
              alCambiar={setFechaInicio}
              anioMin={2024}
              anioMax={new Date().getFullYear() + 3}
              ordenAnios="asc"
            />
          </label>
        </div>

        {modalidad === 'grupos_eliminatoria' && (
          <div className="border border-[var(--borde)] bg-[var(--fondo)] p-3">
            <div className="par">
              <label>
                Cantidad de grupos *
                <input
                  type="text"
                  inputMode="numeric"
                  value={numGrupos}
                  onChange={(e) => setNumGrupos(soloDigitos(e.target.value, 2))}
                  disabled={estructuraBloqueada}
                />
              </label>
              <label>
                Clasifican por grupo *
                <input
                  type="text"
                  inputMode="numeric"
                  value={clasificanPorGrupo}
                  onChange={(e) => setClasificanPorGrupo(soloDigitos(e.target.value, 1))}
                  disabled={estructuraBloqueada}
                />
              </label>
            </div>
            {gruposNum >= 1 && clasifNum >= 1 && (
              <p className="suave m-0 mt-2 text-xs">
                Vista previa: <strong>{gruposNum}</strong> grupo(s) ·{' '}
                {cantNum >= gruposNum ? `~${Math.floor(cantNum / gruposNum)} equipos por grupo · ` : ''}
                clasifican <strong>{totalClasifican}</strong> a llaves (
                {totalClasifican >= 2 ? describirFormatoLlave(totalClasifican) : 'mínimo 2'}).
              </p>
            )}
          </div>
        )}

        {modalidad !== 'eliminatoria' && (
          <div className="grid grid-cols-3 gap-2">
            <label>
              Pts victoria
              <input
                type="text"
                inputMode="numeric"
                value={ptsVictoria}
                onChange={(e) => setPtsVictoria(soloDigitos(e.target.value, 2))}
              />
            </label>
            <label>
              Pts empate
              <input
                type="text"
                inputMode="numeric"
                value={ptsEmpate}
                onChange={(e) => setPtsEmpate(soloDigitos(e.target.value, 2))}
              />
            </label>
            <label>
              Pts derrota
              <input
                type="text"
                inputMode="numeric"
                value={ptsDerrota}
                onChange={(e) => setPtsDerrota(soloDigitos(e.target.value, 2))}
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-4">
          {modalidad !== 'eliminatoria' && (
            <label className="kancha-check-compacto">
              <input
                type="checkbox"
                checked={idaYVuelta}
                onChange={(e) => setIdaYVuelta(e.target.checked)}
                disabled={estructuraBloqueada}
              />
              <span>Partidos de ida y vuelta</span>
            </label>
          )}
          {modalidad !== 'liga' && (
            <label className="kancha-check-compacto">
              <input
                type="checkbox"
                checked={tercerPuesto}
                onChange={(e) => setTercerPuesto(e.target.checked)}
                disabled={estructuraBloqueada}
              />
              <span>Incluir partido por 3er puesto</span>
            </label>
          )}
        </div>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            texto={editando ? 'Guardar cambios' : 'Crear torneo'}
            textoCargando="Guardando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}
