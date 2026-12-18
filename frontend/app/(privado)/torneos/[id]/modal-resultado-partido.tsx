'use client';

import { useEffect, useState } from 'react';
import { soloDigitos } from '../../../../lib/datos-personales';
import {
  ETIQUETA_ESTADO_PARTIDO,
  ETIQUETA_FASE,
  type EstadoPartido,
  type TorneoDetalle,
  type TorneoEquipo,
  type TorneoPartido,
} from '../../../../lib/torneos';
import { registrarResultadoTorneoAction } from '../../../acciones/torneos';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  torneoId: string;
  partido: TorneoPartido | null;
  equiposPorId: Map<string, TorneoEquipo>;
  alCerrar: () => void;
  alGuardar: (actualizado: TorneoDetalle) => void;
}

function aLocalDatetimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ModalResultadoPartido({ clubId, torneoId, partido, equiposPorId, alCerrar, alGuardar }: Props) {
  const { mostrarToast } = useToast();
  const [marcadorLocal, setMarcadorLocal] = useState('');
  const [marcadorVisita, setMarcadorVisita] = useState('');
  const [penalesLocal, setPenalesLocal] = useState('');
  const [penalesVisita, setPenalesVisita] = useState('');
  const [estado, setEstado] = useState<EstadoPartido>('programado');
  const [fechaHora, setFechaHora] = useState('');
  const [cancha, setCancha] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!partido) return;
    setMarcadorLocal(partido.marcadorLocal !== null ? String(partido.marcadorLocal) : '');
    setMarcadorVisita(partido.marcadorVisita !== null ? String(partido.marcadorVisita) : '');
    setPenalesLocal(
      partido.detalleMarcador?.penalesLocal !== undefined ? String(partido.detalleMarcador.penalesLocal) : '',
    );
    setPenalesVisita(
      partido.detalleMarcador?.penalesVisita !== undefined ? String(partido.detalleMarcador.penalesVisita) : '',
    );
    setEstado(partido.estado);
    setFechaHora(aLocalDatetimeInput(partido.fechaHora));
    setCancha(partido.cancha ?? '');
    setNotas(partido.detalleMarcador?.notas ?? '');
    setError(null);
  }, [partido]);

  if (!partido) {
    return (
      <ModalKancha abierto={false} alCerrar={alCerrar} titulo="Partido">
        {null}
      </ModalKancha>
    );
  }

  const local = partido.localEquipoId ? equiposPorId.get(partido.localEquipoId) : null;
  const visita = partido.visitaEquipoId ? equiposPorId.get(partido.visitaEquipoId) : null;
  const nombreLocal = local?.nombre ?? partido.origenLocalTexto ?? 'Por definir';
  const nombreVisita = visita?.nombre ?? partido.origenVisitaTexto ?? 'Por definir';

  const esEliminatoria = partido.fase !== 'liga' && partido.fase !== 'grupos';
  const ambosDefinidos = Boolean(partido.localEquipoId && partido.visitaEquipoId);
  const ambosMarcadores = marcadorLocal.trim() !== '' && marcadorVisita.trim() !== '';
  const empatados = ambosMarcadores && Number(marcadorLocal) === Number(marcadorVisita);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!partido) return;
    setError(null);

    if (estado === 'finalizado' && !ambosMarcadores) {
      return setError('Ingresa ambos marcadores para finalizar el partido.');
    }
    if (estado === 'finalizado' && esEliminatoria && empatados) {
      if (penalesLocal.trim() === '' || penalesVisita.trim() === '') {
        return setError('En eliminación directa debes indicar los penales/desempate para definir al ganador.');
      }
      if (Number(penalesLocal) === Number(penalesVisita)) {
        return setError('El desempate por penales no puede terminar igualado.');
      }
    }

    setGuardando(true);
    try {
      const res = await registrarResultadoTorneoAction(clubId, torneoId, partido.id, {
        marcadorLocal: marcadorLocal.trim() !== '' ? Number(marcadorLocal) : undefined,
        marcadorVisita: marcadorVisita.trim() !== '' ? Number(marcadorVisita) : undefined,
        detalleMarcador: {
          ...(penalesLocal.trim() !== '' ? { penalesLocal: Number(penalesLocal) } : {}),
          ...(penalesVisita.trim() !== '' ? { penalesVisita: Number(penalesVisita) } : {}),
          ...(notas.trim() ? { notas: notas.trim() } : {}),
        },
        fechaHora: fechaHora ? new Date(fechaHora).toISOString() : null,
        cancha: cancha.trim() || null,
        estado,
      });

      if (!res.ok) return setError(res.error);
      mostrarToast({
        tipo: 'exito',
        titulo: 'PARTIDO ACTUALIZADO',
        mensaje: `${nombreLocal} vs ${nombreVisita}`,
      });
      alGuardar(res.datos);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto
      alCerrar={guardando ? () => undefined : alCerrar}
      etiqueta={`${ETIQUETA_FASE[partido.fase].toUpperCase()}${partido.grupo ? ` · GRUPO ${partido.grupo}` : ''}`}
      titulo="Resultado y programación"
      ariaLabel="Resultado y programación del partido"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        {error && (
          <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border border-[var(--borde)] bg-[var(--fondo)] p-3">
          <div className="text-center">
            <strong className="kancha-titulo-equipo block text-base">{nombreLocal}</strong>
            <input
              type="text"
              inputMode="numeric"
              disabled={!ambosDefinidos}
              value={marcadorLocal}
              onChange={(e) => {
                const v = soloDigitos(e.target.value, 3);
                setMarcadorLocal(v);
                if (v !== '' && marcadorVisita !== '' && estado === 'programado') {
                  setEstado('finalizado');
                }
              }}
              placeholder="—"
              aria-label={`Marcador de ${nombreLocal}`}
              className="mt-2 text-center text-xl font-extrabold"
            />
          </div>

          <span className="kancha-titulo-equipo text-lg suave">VS</span>

          <div className="text-center">
            <strong className="kancha-titulo-equipo block text-base">{nombreVisita}</strong>
            <input
              type="text"
              inputMode="numeric"
              disabled={!ambosDefinidos}
              value={marcadorVisita}
              onChange={(e) => {
                const v = soloDigitos(e.target.value, 3);
                setMarcadorVisita(v);
                if (v !== '' && marcadorLocal !== '' && estado === 'programado') {
                  setEstado('finalizado');
                }
              }}
              placeholder="—"
              aria-label={`Marcador de ${nombreVisita}`}
              className="mt-2 text-center text-xl font-extrabold"
            />
          </div>
        </div>

        {esEliminatoria && empatados && (
          <div className="border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.08)] p-3">
            <span className="kancha-panel__etiqueta">DESEMPATE / PENALES</span>
            <div className="par mt-2">
              <label>
                Penales {nombreLocal}
                <input
                  type="text"
                  inputMode="numeric"
                  value={penalesLocal}
                  onChange={(e) => setPenalesLocal(soloDigitos(e.target.value, 2))}
                  placeholder="0"
                />
              </label>
              <label>
                Penales {nombreVisita}
                <input
                  type="text"
                  inputMode="numeric"
                  value={penalesVisita}
                  onChange={(e) => setPenalesVisita(soloDigitos(e.target.value, 2))}
                  placeholder="0"
                />
              </label>
            </div>
          </div>
        )}

        <div className="par">
          <label>
            Estado del partido
            <SelectorPersonalizado
              ariaLabel="Estado del partido"
              valor={estado}
              alCambiar={(v) => setEstado(v as EstadoPartido)}
              opciones={(Object.keys(ETIQUETA_ESTADO_PARTIDO) as EstadoPartido[]).map((e) => ({
                valor: e,
                etiqueta: ETIQUETA_ESTADO_PARTIDO[e],
              }))}
            />
          </label>
          <label>
            Cancha / Sede (opcional)
            <input
              type="text"
              value={cancha}
              onChange={(e) => setCancha(e.target.value)}
              maxLength={100}
              placeholder="Ej: Cancha Principal"
            />
          </label>
        </div>

        <div className="par">
          <label>
            Fecha y hora (opcional)
            <input
              type="datetime-local"
              value={fechaHora}
              onChange={(e) => setFechaHora(e.target.value)}
            />
          </label>
          <label>
            Notas (opcional)
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              maxLength={300}
              placeholder="Observaciones del encuentro…"
            />
          </label>
        </div>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            texto="Guardar partido"
            textoCargando="Guardando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}
