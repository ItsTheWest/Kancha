'use client';

import { useEffect, useState } from 'react';
import {
  ETIQUETA_METODO,
  formatearFechaCorta,
  formatearFechaHora,
  formatearTasa,
  type CuentaCobro,
  type MetodoPago,
  type MonedaBase,
  type ResumenTasas,
} from '../../../../lib/pagos';
import {
  actualizarConfiguracionAction,
  definirTasaPersonalizadaAction,
  eliminarCuentaAction,
  guardarCuentaAction,
  sincronizarTasasAction,
} from '../../../acciones/pagos';
import { IconoEditar, IconoEliminar } from '../../../componentes/deporte/iconos-deporte';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { useToast } from '../../../componentes/ui/toast-deportivo';

const num = (texto: string) => Number(texto.trim().replace(',', '.'));

const CajaError = ({ texto }: { texto: string | null }) =>
  texto ? (
    <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
      {texto}
    </div>
  ) : null;

interface Props {
  clubId: string;
  tasasIniciales: ResumenTasas | null;
  cuentasIniciales: CuentaCobro[];
  hayCargosAbiertos: boolean;
}

export function GestorCobro({ clubId, tasasIniciales, cuentasIniciales, hayCargosAbiertos }: Props) {
  const [tasas, setTasas] = useState(tasasIniciales);
  const [cuentas, setCuentas] = useState(cuentasIniciales);
  return (
    <section className="kancha-panel kancha-crud-panel">
      <PanelCobro
        clubId={clubId}
        tasas={tasas}
        alCambiarTasas={setTasas}
        cuentas={cuentas}
        alCambiarCuentas={setCuentas}
        hayCargosAbiertos={hayCargosAbiertos}
      />
    </section>
  );
}

// ============================================================================
// Cuentas y tasas: moneda, tasa y cuentas de cobro
// ============================================================================
function PanelCobro({
  clubId,
  tasas,
  alCambiarTasas,
  cuentas,
  alCambiarCuentas,
  hayCargosAbiertos,
}: {
  clubId: string;
  tasas: ResumenTasas | null;
  alCambiarTasas: (t: ResumenTasas) => void;
  cuentas: CuentaCobro[];
  alCambiarCuentas: (c: CuentaCobro[]) => void;
  hayCargosAbiertos: boolean;
}) {
  const { mostrarToast } = useToast();
  const [tasaPropia, setTasaPropia] = useState(tasas?.personalizada ? String(tasas.personalizada.promedio) : '');
  const [guardando, setGuardando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [modalCuenta, setModalCuenta] = useState<{ cuenta: CuentaCobro | null } | null>(null);
  const [cuentaPorEliminar, setCuentaPorEliminar] = useState<CuentaCobro | null>(null);
  const [eliminando, setEliminando] = useState(false);

  async function cambiarConfig(cambios: { monedaCobro?: MonedaBase; tipoTasa?: 'bcv' | 'personalizada' }) {
    setGuardando(true);
    const res = await actualizarConfiguracionAction(clubId, cambios);
    setGuardando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CAMBIAR', mensaje: res.error });
    alCambiarTasas(res.datos);
    mostrarToast({ tipo: 'exito', titulo: 'CONFIGURACIÓN GUARDADA', mensaje: 'La forma de cobro del club fue actualizada.' });
  }

  async function guardarTasa() {
    const valor = num(tasaPropia);
    if (!(valor > 0)) return mostrarToast({ tipo: 'error', titulo: 'TASA NO VÁLIDA', mensaje: 'Ingresa un número mayor a cero.' });
    setGuardando(true);
    const res = await definirTasaPersonalizadaAction(clubId, valor);
    setGuardando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO GUARDAR', mensaje: res.error });
    alCambiarTasas(res.datos);
    mostrarToast({ tipo: 'exito', titulo: 'TASA DEL CLUB GUARDADA', mensaje: `${formatearTasa(valor)} Bs por ${res.datos.monedaCobro}.` });
  }

  async function sincronizar() {
    setSincronizando(true);
    const res = await sincronizarTasasAction(clubId);
    setSincronizando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ACTUALIZAR', mensaje: res.error });
    alCambiarTasas(res.datos.resumen);
    mostrarToast({
      tipo: res.datos.nuevas > 0 ? 'exito' : 'info',
      titulo: res.datos.nuevas > 0 ? 'TASA ACTUALIZADA' : 'SIN NOVEDADES',
      mensaje: res.datos.nuevas > 0 ? 'Se guardó la nueva cotización del BCV.' : 'El BCV todavía no publicó una cotización nueva.',
    });
  }

  async function confirmarEliminarCuenta() {
    if (!cuentaPorEliminar) return;
    setEliminando(true);
    const res = await eliminarCuentaAction(clubId, cuentaPorEliminar.id);
    setEliminando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
    alCambiarCuentas(cuentas.filter((c) => c.id !== cuentaPorEliminar.id));
    setCuentaPorEliminar(null);
  }

  const oficial = (m: MonedaBase) => tasas?.oficiales[m] ?? null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Moneda y tasa */}
      <div className="flex flex-col gap-3 border border-[var(--borde)] p-4">
        <span className="kancha-panel__etiqueta">MONEDA Y TASA DE CAMBIO</span>
        {!tasas ? (
          <div className="kancha-vacio">No se pudo cargar la configuración.</div>
        ) : (
          <>
            {tasas.sinTasa && <div className="aviso" role="alert">No hay una tasa vigente. {tasas.tipoTasa === 'personalizada' ? 'Define la tasa del club.' : 'Pulsa «Actualizar tasa ahora».'}</div>}
            {tasas.desactualizada && !tasas.sinTasa && <div className="aviso" role="alert">La tasa del BCV lleva varios días sin actualizarse.</div>}

            <label className="text-sm">
              El club cobra en
              <SelectorPersonalizado
                ariaLabel="Moneda de cobro"
                valor={tasas.monedaCobro}
                alCambiar={(v) => v !== tasas.monedaCobro && void cambiarConfig({ monedaCobro: v as MonedaBase })}
                deshabilitado={guardando}
                opciones={[{ valor: 'USD', etiqueta: 'Dólares ($)' }, { valor: 'EUR', etiqueta: 'Euros (€)' }]}
              />
              {hayCargosAbiertos && <small className="suave">Para cambiar de moneda no debe haber cargos pendientes ni con pago parcial.</small>}
            </label>

            <label className="text-sm">
              Tasa para convertir a bolívares
              <SelectorPersonalizado
                ariaLabel="Tipo de tasa"
                valor={tasas.tipoTasa}
                alCambiar={(v) => v !== tasas.tipoTasa && void cambiarConfig({ tipoTasa: v as 'bcv' | 'personalizada' })}
                deshabilitado={guardando}
                opciones={[{ valor: 'bcv', etiqueta: 'Tasa oficial del BCV' }, { valor: 'personalizada', etiqueta: 'Tasa del club (personalizada)' }]}
              />
            </label>

            <div className="flex flex-wrap items-end gap-2 text-sm">
              <label className="flex-1">
                Tasa del club (Bs. por {tasas.monedaCobro})
                <input type="text" inputMode="decimal" className="campo mt-1 w-full" value={tasaPropia} onChange={(e) => setTasaPropia(e.target.value)} placeholder="Ej: 950,00" />
              </label>
              <button type="button" className="boton boton-secundario boton-chico" onClick={guardarTasa} disabled={guardando}>Guardar tasa</button>
            </div>
            {tasas.personalizada && <small className="suave">Última tasa del club: {formatearTasa(tasas.personalizada.promedio)} Bs · {formatearFechaHora(tasas.personalizada.vigenteDesde)}</small>}

            <div className="border-t border-[var(--borde)] pt-3">
              <span className="kancha-panel__etiqueta">TASA OFICIAL DEL BCV</span>
              <ul className="m-0 mt-1 list-none p-0 text-sm">
                {(['USD', 'EUR'] as MonedaBase[]).map((m) => (
                  <li key={m} className="flex justify-between gap-2">
                    <span>1 {m === 'USD' ? 'dólar' : 'euro'}</span>
                    <strong>{oficial(m) ? `${formatearTasa(oficial(m)!.promedio)} Bs` : 'Sin datos'}</strong>
                    <small className="suave">{oficial(m) ? `vigente ${formatearFechaCorta(oficial(m)!.vigenteDesde)}` : ''}</small>
                  </li>
                ))}
              </ul>
              <p className="suave mb-2 text-xs">Se actualiza sola cada noche (9:00 p. m., hora de Venezuela) desde ve.dolarapi.com.</p>
              <button type="button" className="boton boton-secundario boton-chico" onClick={sincronizar} disabled={sincronizando}>
                {sincronizando ? 'Actualizando…' : 'Actualizar tasa ahora'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Cuentas de cobro */}
      <div className="flex flex-col gap-3 border border-[var(--borde)] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="kancha-panel__etiqueta">CUENTAS DE COBRO</span>
          <button type="button" className="boton boton-chico kancha-btn-crear-rapido" onClick={() => setModalCuenta({ cuenta: null })}>+ Agregar cuenta</button>
        </div>
        <p className="suave m-0 text-sm">Los jugadores ven estas cuentas para saber a dónde pagar.</p>
        {cuentas.length === 0 ? (
          <div className="kancha-vacio">Aún no hay cuentas. Agrega tu pago móvil, transferencia, Zelle o efectivo.</div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {cuentas.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-2.5 text-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <strong>{ETIQUETA_METODO[c.metodo]}</strong>
                    {!c.activa && <span className="kancha-badge alerta">INACTIVA</span>}
                  </span>
                  <span>{c.titular}{c.banco ? ` · ${c.banco}` : ''}</span>
                  <span className="suave">{c.identificador}{c.documentoTitular ? ` · ${c.documentoTitular}` : ''}</span>
                  {c.instrucciones && <small className="suave">{c.instrucciones}</small>}
                </div>
                <div className="kancha-tabla__acciones">
                  <button type="button" className="kancha-btn-icono" title="Editar" aria-label={`Editar cuenta ${c.titular}`} onClick={() => setModalCuenta({ cuenta: c })}><IconoEditar /></button>
                  <button type="button" className="kancha-btn-icono peligro" title="Eliminar" aria-label={`Eliminar cuenta ${c.titular}`} onClick={() => setCuentaPorEliminar(c)}><IconoEliminar /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ModalCuenta
        datos={modalCuenta}
        clubId={clubId}
        alCerrar={() => setModalCuenta(null)}
        alGuardar={(c) => {
          alCambiarCuentas(cuentas.some((x) => x.id === c.id) ? cuentas.map((x) => (x.id === c.id ? c : x)) : [...cuentas, c]);
          setModalCuenta(null);
        }}
      />
      <ModalConfirmacion
        abierto={Boolean(cuentaPorEliminar)}
        alCerrar={() => setCuentaPorEliminar(null)}
        alConfirmar={confirmarEliminarCuenta}
        titulo="Eliminar cuenta de cobro"
        mensaje={<>¿Eliminar la cuenta de <strong>{cuentaPorEliminar?.titular}</strong>? Los jugadores dejarán de verla.</>}
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </div>
  );
}

function ModalCuenta({
  datos,
  clubId,
  alCerrar,
  alGuardar,
}: {
  datos: { cuenta: CuentaCobro | null } | null;
  clubId: string;
  alCerrar: () => void;
  alGuardar: (c: CuentaCobro) => void;
}) {
  const { mostrarToast } = useToast();
  const [metodo, setMetodo] = useState<MetodoPago>('pago_movil');
  const [titular, setTitular] = useState('');
  const [banco, setBanco] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [documento, setDocumento] = useState('');
  const [instrucciones, setInstrucciones] = useState('');
  const [activa, setActiva] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editando = datos?.cuenta ?? null;

  useEffect(() => {
    if (!datos) return;
    const c = datos.cuenta;
    setMetodo(c?.metodo ?? 'pago_movil');
    setTitular(c?.titular ?? '');
    setBanco(c?.banco ?? '');
    setIdentificador(c?.identificador ?? '');
    setDocumento(c?.documentoTitular ?? '');
    setInstrucciones(c?.instrucciones ?? '');
    setActiva(c?.activa ?? true);
    setError(null);
  }, [datos]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!titular.trim()) return setError('Indica el titular de la cuenta.');
    if (!identificador.trim()) return setError('Indica el teléfono, la cuenta o el correo para pagar.');
    setGuardando(true);
    try {
      const res = await guardarCuentaAction(clubId, editando?.id ?? null, {
        metodo,
        titular: titular.trim(),
        banco: banco.trim() || undefined,
        identificador: identificador.trim(),
        documentoTitular: documento.trim() || undefined,
        instrucciones: instrucciones.trim() || undefined,
        activa,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: editando ? 'CUENTA ACTUALIZADA' : 'CUENTA AGREGADA', mensaje: res.datos.titular });
      alGuardar(res.datos);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha abierto={Boolean(datos)} alCerrar={alCerrar} etiqueta="CUENTAS Y TASAS" titulo={editando ? 'Editar cuenta de cobro' : 'Nueva cuenta de cobro'} ariaLabel="Cuenta de cobro" ancho="ancha" deshabilitarCerrar={guardando}>
      <form onSubmit={enviar} className="formulario" noValidate>
        <CajaError texto={error} />
        <div className="par">
          <label>
            Método
            <SelectorPersonalizado
              ariaLabel="Método de cobro"
              valor={metodo}
              alCambiar={(v) => setMetodo(v as MetodoPago)}
              opciones={(Object.keys(ETIQUETA_METODO) as MetodoPago[]).map((m) => ({ valor: m, etiqueta: ETIQUETA_METODO[m] }))}
            />
          </label>
          <label>
            Titular *
            <input type="text" value={titular} onChange={(e) => setTitular(e.target.value)} maxLength={120} autoFocus />
          </label>
        </div>
        <div className="par">
          <label>
            Banco (opcional)
            <input type="text" value={banco} onChange={(e) => setBanco(e.target.value)} maxLength={80} />
          </label>
          <label>
            {metodo === 'pago_movil' ? 'Teléfono *' : metodo === 'zelle' ? 'Correo de Zelle *' : metodo === 'efectivo' ? 'Dónde pagar *' : 'Nº de cuenta o dato *'}
            <input type="text" value={identificador} onChange={(e) => setIdentificador(e.target.value)} maxLength={120} />
          </label>
        </div>
        <div className="par">
          <label>
            Cédula o RIF del titular (opcional)
            <input type="text" value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={40} />
          </label>
          <label>
            Instrucciones (opcional)
            <input type="text" value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} maxLength={300} />
          </label>
        </div>
        <label className="kancha-check-compacto">
          <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
          <span>Cuenta activa (visible para los jugadores)</span>
        </label>
        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>Cancelar</button>
          <BotonDeportivo type="submit" cargando={guardando} texto={editando ? 'Guardar cambios' : 'Agregar cuenta'} textoCargando="Guardando" className="boton boton-chico" />
        </div>
      </form>
    </ModalKancha>
  );
}
