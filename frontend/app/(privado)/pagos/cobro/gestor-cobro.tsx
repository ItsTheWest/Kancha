'use client';

import { useEffect, useState } from 'react';
import {
  BANCOS_VENEZUELA,
  OPCIONES_BANCO,
  OPCIONES_DOCUMENTO_CUENTA,
  OPCIONES_TELEFONO,
  VALOR_OTRO_BANCO,
  formatearCedula,
  formatearTelefono,
  separarDocumento,
  separarTelefono,
  soloDecimal,
  soloDigitos,
  type PrefijoTelefono,
  type TipoDocumentoCuenta,
} from '../../../../lib/datos-personales';
import {
  ETIQUETA_METODO,
  formatearFechaCorta,
  formatearFechaHora,
  formatearMonto,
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

const num = (texto: string) => {
  const limpio = texto.trim().replace(/\s+/g, '');
  if (!limpio) return Number.NaN;
  const tieneComa = limpio.includes(',');
  const tienePunto = limpio.includes('.');
  if (tieneComa && tienePunto) {
    return limpio.lastIndexOf(',') > limpio.lastIndexOf('.')
      ? Number(limpio.replace(/\./g, '').replace(',', '.'))
      : Number(limpio.replace(/,/g, ''));
  }
  return Number(tieneComa ? limpio.replace(',', '.') : limpio);
};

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
  const [guardando, setGuardando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [modalTasa, setModalTasa] = useState<{ activarAlGuardar: boolean } | null>(null);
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

  function cambiarTipoTasa(nuevoTipo: 'bcv' | 'personalizada') {
    if (!tasas || nuevoTipo === tasas.tipoTasa) return;
    if (nuevoTipo === 'personalizada' && !tasas.personalizada) {
      setModalTasa({ activarAlGuardar: true });
      return;
    }
    void cambiarConfig({ tipoTasa: nuevoTipo });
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
            {tasas.sinTasa && <div className="aviso" role="alert">No hay una tasa vigente. {tasas.tipoTasa === 'personalizada' ? 'Agrega la tasa personalizable del club.' : 'Pulsa «Actualizar tasa ahora».'}</div>}
            {tasas.tipoTasa === 'bcv' && tasas.desactualizada && !tasas.sinTasa && <div className="aviso" role="alert">La tasa del BCV lleva varios días sin actualizarse.</div>}

            <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2.5 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs uppercase tracking-wider suave">Tasa vigente del club</span>
                {tasas.tasaVigente ? (
                  <strong>
                    1 {tasas.monedaCobro === 'USD' ? 'dólar ($)' : 'euro (€)'} = {formatearTasa(tasas.tasaVigente.promedio)} Bs
                  </strong>
                ) : (
                  <strong className="text-[#f59e0b]">Sin tasa configurada</strong>
                )}
              </div>
              {tasas.tasaVigente && (
                <span className={`kancha-badge ${tasas.tasaVigente.fuente === 'personalizada' ? 'alerta' : 'ok'}`}>
                  {tasas.tasaVigente.fuente === 'personalizada' ? 'PERSONALIZADA' : 'BCV OFICIAL'}
                </span>
              )}
            </div>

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
                alCambiar={(v) => cambiarTipoTasa(v as 'bcv' | 'personalizada')}
                deshabilitado={guardando}
                opciones={[
                  { valor: 'bcv', etiqueta: 'Tasa oficial del BCV' },
                  { valor: 'personalizada', etiqueta: 'Tasa personalizable del club' },
                ]}
              />
            </label>

            <div className="border-t border-[var(--borde)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="kancha-panel__etiqueta">TASA PERSONALIZABLE</span>
                <button
                  type="button"
                  className="boton boton-chico kancha-btn-crear-rapido"
                  onClick={() => setModalTasa({ activarAlGuardar: !tasas.personalizada || tasas.tipoTasa === 'personalizada' })}
                  disabled={guardando}
                >
                  {tasas.personalizada ? 'Cambiar tasa' : '+ Agregar tasa personalizable'}
                </button>
              </div>
              {tasas.personalizada ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-2.5 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <strong>
                        1 {tasas.monedaCobro === 'USD' ? 'dólar ($)' : 'euro (€)'} = {formatearTasa(tasas.personalizada.promedio)} Bs
                      </strong>
                      {tasas.tipoTasa === 'personalizada' && <span className="kancha-badge ok">ACTIVA</span>}
                    </span>
                    <small className="suave">
                      Cada {tasas.monedaCobro === 'USD' ? '$1' : '€1'} se cobra en {formatearTasa(tasas.personalizada.promedio)} Bs · {formatearFechaHora(tasas.personalizada.vigenteDesde)}
                    </small>
                  </div>
                  {tasas.tipoTasa !== 'personalizada' && (
                    <button
                      type="button"
                      className="boton boton-secundario boton-chico"
                      onClick={() => void cambiarConfig({ tipoTasa: 'personalizada' })}
                      disabled={guardando}
                    >
                      Usar esta tasa
                    </button>
                  )}
                </div>
              ) : (
                <p className="suave mb-0 mt-1 text-xs">
                  Agrega una tasa propia para cobrar cada {tasas.monedaCobro === 'USD' ? 'dólar ($)' : 'euro (€)'} a la cantidad de bolívares que definas.
                </p>
              )}
            </div>

            <div className="border-t border-[var(--borde)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="kancha-panel__etiqueta">TASA OFICIAL DEL BCV</span>
                {tasas.tipoTasa === 'bcv' && <span className="kancha-badge ok">ACTIVA</span>}
              </div>
              <ul className="m-0 mt-1 list-none p-0 text-sm">
                {(['USD', 'EUR'] as MonedaBase[]).map((m) => (
                  <li key={m} className="flex justify-between gap-2">
                    <span>1 {m === 'USD' ? 'dólar' : 'euro'}</span>
                    <strong>{oficial(m) ? `${formatearTasa(oficial(m)!.promedio)} Bs` : 'Sin datos'}</strong>
                    <small className="suave">{oficial(m) ? `vigente ${formatearFechaCorta(oficial(m)!.vigenteDesde)}` : ''}</small>
                  </li>
                ))}
              </ul>
              <p className="suave mb-2 mt-1 text-xs">Se actualiza automáticamente cada día desde ve.dolarapi.com.</p>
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
                  <span className="suave">
                    {c.metodo === 'pago_movil' ? formatearTelefono(c.identificador) : c.identificador}
                    {c.documentoTitular ? ` · ${formatearCedula(c.documentoTitular)}` : ''}
                  </span>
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

      <ModalTasaPersonalizada
        datos={modalTasa}
        clubId={clubId}
        tasas={tasas}
        alCerrar={() => setModalTasa(null)}
        alGuardar={(nuevasTasas) => {
          alCambiarTasas(nuevasTasas);
          setModalTasa(null);
        }}
      />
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

interface ErroresCuenta {
  titular?: string;
  banco?: string;
  identificador?: string;
  documento?: string;
}

const REGEX_CORREO_ZELLE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_TITULAR_CUENTA = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.'&-]+$/;
const REGEX_TITULAR_PERSONA = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.'-]+$/;
const REGEX_TIENE_LETRA = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;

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
  const [bancoSeleccionado, setBancoSeleccionado] = useState<string>(BANCOS_VENEZUELA[0].nombre);
  const [bancoPersonalizado, setBancoPersonalizado] = useState('');
  const [prefijoTel, setPrefijoTel] = useState<PrefijoTelefono>('0412');
  const [numeroTel, setNumeroTel] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [tipoDoc, setTipoDoc] = useState<TipoDocumentoCuenta>('V');
  const [numeroDoc, setNumeroDoc] = useState('');
  const [instrucciones, setInstrucciones] = useState('');
  const [activa, setActiva] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<ErroresCuenta>({});
  const [error, setError] = useState<string | null>(null);
  const editando = datos?.cuenta ?? null;

  useEffect(() => {
    if (!datos) return;
    const c = datos.cuenta;
    const metodoInicial: MetodoPago = c?.metodo ?? 'pago_movil';
    setMetodo(metodoInicial);
    setTitular(c?.titular ?? '');

    const bancoCrudo = c?.banco?.trim() ?? '';
    const bancoCatalogo = BANCOS_VENEZUELA.find(
      (b) => b.nombre.toLowerCase() === bancoCrudo.toLowerCase() || b.codigo === bancoCrudo,
    );
    if (!bancoCrudo) {
      setBancoSeleccionado(BANCOS_VENEZUELA[0].nombre);
      setBancoPersonalizado('');
    } else if (bancoCatalogo) {
      setBancoSeleccionado(bancoCatalogo.nombre);
      setBancoPersonalizado('');
    } else {
      setBancoSeleccionado(VALOR_OTRO_BANCO);
      setBancoPersonalizado(bancoCrudo);
    }

    if (metodoInicial === 'pago_movil') {
      const tel = separarTelefono(c?.identificador);
      setPrefijoTel(tel.prefijo);
      setNumeroTel(tel.numero);
      setIdentificador('');
    } else {
      setPrefijoTel('0412');
      setNumeroTel('');
      setIdentificador(c?.identificador ?? '');
    }

    if (c?.documentoTitular) {
      const doc = separarDocumento(c.documentoTitular);
      setTipoDoc(doc.tipo);
      setNumeroDoc(doc.numero);
    } else {
      setTipoDoc('V');
      setNumeroDoc('');
    }

    setInstrucciones(c?.instrucciones ?? '');
    setActiva(c?.activa ?? true);
    setErrores({});
    setError(null);
  }, [datos]);

  function alCambiarMetodo(nuevo: MetodoPago): void {
    setMetodo(nuevo);
    setErrores({});
    setError(null);
    if (nuevo === 'transferencia') {
      setIdentificador((prev) => soloDigitos(prev, 20));
    } else if (nuevo === 'pago_movil') {
      setIdentificador('');
    }
  }

  function resolverBanco(): string | undefined {
    if (metodo === 'zelle' || metodo === 'efectivo') return undefined;
    if (bancoSeleccionado === VALOR_OTRO_BANCO) {
      return bancoPersonalizado.trim() || undefined;
    }
    return bancoSeleccionado || undefined;
  }

  function validarFormulario(): {
    valido: boolean;
    titularLimpio: string;
    bancoFinal: string | undefined;
    identificadorFinal: string;
    documentoFinal: string | undefined;
    nuevosErrores: ErroresCuenta;
  } {
    const nuevosErrores: ErroresCuenta = {};
    const titularLimpio = titular.trim();
    const esPersonaNatural = tipoDoc === 'V' || tipoDoc === 'E' || tipoDoc === 'P';

    if (!titularLimpio) {
      nuevosErrores.titular = 'Indica el titular de la cuenta.';
    } else if (titularLimpio.length < 2) {
      nuevosErrores.titular = 'El titular debe tener al menos 2 caracteres.';
    } else if (!REGEX_TIENE_LETRA.test(titularLimpio) || !REGEX_TITULAR_CUENTA.test(titularLimpio)) {
      nuevosErrores.titular = 'El titular contiene caracteres no válidos.';
    } else if (esPersonaNatural && /\d/.test(titularLimpio) && !REGEX_TITULAR_PERSONA.test(titularLimpio)) {
      nuevosErrores.titular = 'El nombre de persona natural no debe contener números.';
    }

    const bancoFinal = resolverBanco();
    if ((metodo === 'pago_movil' || metodo === 'transferencia') && !bancoFinal) {
      nuevosErrores.banco = 'Selecciona o escribe el banco.';
    }

    let identificadorFinal = identificador.trim();
    if (metodo === 'pago_movil') {
      const telDigitos = soloDigitos(numeroTel, 7);
      if (telDigitos.length !== 7) {
        nuevosErrores.identificador = 'Ingresa los 7 dígitos del teléfono después del prefijo.';
      }
      identificadorFinal = `${prefijoTel}${telDigitos}`;
    } else if (metodo === 'transferencia') {
      const ctaDigitos = soloDigitos(identificador, 20);
      if (ctaDigitos.length !== 20) {
        nuevosErrores.identificador = 'El número de cuenta debe tener exactamente 20 dígitos.';
      }
      identificadorFinal = ctaDigitos;
    } else if (metodo === 'zelle') {
      identificadorFinal = identificador.trim().toLowerCase();
      if (!identificadorFinal) {
        nuevosErrores.identificador = 'Indica el correo de Zelle.';
      } else if (!REGEX_CORREO_ZELLE.test(identificadorFinal)) {
        nuevosErrores.identificador = 'Ingresa un correo electrónico válido.';
      }
    } else if (!identificadorFinal) {
      nuevosErrores.identificador = metodo === 'efectivo' ? 'Indica dónde pagar en efectivo.' : 'Indica el dato para pagar.';
    }

    let documentoFinal: string | undefined;
    const docDigitos = soloDigitos(numeroDoc, 10);
    if (docDigitos.length > 0) {
      if (docDigitos.length < 6 || docDigitos.length > 10) {
        nuevosErrores.documento = 'El documento debe tener entre 6 y 10 dígitos numéricos.';
      } else {
        documentoFinal = `${tipoDoc}-${docDigitos}`;
      }
    }

    return {
      valido: Object.keys(nuevosErrores).length === 0,
      titularLimpio,
      bancoFinal,
      identificadorFinal,
      documentoFinal,
      nuevosErrores,
    };
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const v = validarFormulario();
    setErrores(v.nuevosErrores);
    if (!v.valido) {
      return setError('Revisa los campos marcados antes de guardar.');
    }

    setGuardando(true);
    try {
      const res = await guardarCuentaAction(clubId, editando?.id ?? null, {
        metodo,
        titular: v.titularLimpio,
        banco: v.bancoFinal,
        identificador: v.identificadorFinal,
        documentoTitular: v.documentoFinal,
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

  const requiereBanco = metodo === 'pago_movil' || metodo === 'transferencia';
  const etiquetaIdentificador =
    metodo === 'pago_movil'
      ? 'Teléfono *'
      : metodo === 'transferencia'
        ? 'Nº de cuenta (20 dígitos) *'
        : metodo === 'zelle'
          ? 'Correo de Zelle *'
          : metodo === 'efectivo'
            ? 'Dónde pagar *'
            : 'Dato o identificador *';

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
              alCambiar={(v) => alCambiarMetodo(v as MetodoPago)}
              opciones={(Object.keys(ETIQUETA_METODO) as MetodoPago[]).map((m) => ({ valor: m, etiqueta: ETIQUETA_METODO[m] }))}
            />
          </label>
          <label>
            Titular *
            <input
              type="text"
              value={titular}
              onChange={(e) => {
                setTitular(e.target.value);
                if (errores.titular) setErrores((prev) => ({ ...prev, titular: undefined }));
              }}
              maxLength={120}
              placeholder="Ej: Club Deportivo Kancha"
              className={errores.titular ? 'con-error' : undefined}
              autoFocus
            />
            {errores.titular && <span className="error-campo" role="alert">{errores.titular}</span>}
          </label>
        </div>

        <div className="par">
          {requiereBanco ? (
            <div className="campo-grupo">
              <span className="campo-etiqueta">Banco *</span>
              <SelectorPersonalizado
                ariaLabel="Banco"
                valor={bancoSeleccionado}
                alCambiar={(v) => {
                  setBancoSeleccionado(v);
                  if (errores.banco) setErrores((prev) => ({ ...prev, banco: undefined }));
                }}
                conError={Boolean(errores.banco)}
                opciones={OPCIONES_BANCO}
                buscable
                placeholderBusqueda="Buscar banco o código…"
              />
              {bancoSeleccionado === VALOR_OTRO_BANCO && (
                <input
                  type="text"
                  value={bancoPersonalizado}
                  onChange={(e) => {
                    setBancoPersonalizado(e.target.value);
                    if (errores.banco) setErrores((prev) => ({ ...prev, banco: undefined }));
                  }}
                  maxLength={80}
                  placeholder="Nombre del banco"
                  className={errores.banco ? 'con-error' : undefined}
                />
              )}
              {errores.banco && <span className="error-campo" role="alert">{errores.banco}</span>}
            </div>
          ) : (
            <label>
              Banco / Plataforma (opcional)
              <input
                type="text"
                value={bancoSeleccionado === VALOR_OTRO_BANCO ? bancoPersonalizado : ''}
                onChange={(e) => {
                  setBancoSeleccionado(VALOR_OTRO_BANCO);
                  setBancoPersonalizado(e.target.value);
                }}
                maxLength={80}
                placeholder={metodo === 'zelle' ? 'Ej: Bank of America' : 'Opcional'}
              />
            </label>
          )}

          {metodo === 'pago_movil' ? (
            <div className="campo-grupo">
              <span className="campo-etiqueta">{etiquetaIdentificador}</span>
              <div className="grupo-telefono">
                <SelectorPersonalizado
                  ariaLabel="Prefijo telefónico"
                  valor={prefijoTel}
                  alCambiar={(v) => setPrefijoTel(v as PrefijoTelefono)}
                  opciones={OPCIONES_TELEFONO}
                  compacto
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={numeroTel}
                  onChange={(e) => {
                    setNumeroTel(soloDigitos(e.target.value, 7));
                    if (errores.identificador) setErrores((prev) => ({ ...prev, identificador: undefined }));
                  }}
                  maxLength={7}
                  placeholder="1234567"
                  className={errores.identificador ? 'con-error' : undefined}
                />
              </div>
              {errores.identificador && <span className="error-campo" role="alert">{errores.identificador}</span>}
            </div>
          ) : metodo === 'transferencia' ? (
            <label>
              {etiquetaIdentificador}
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={identificador}
                onChange={(e) => {
                  setIdentificador(soloDigitos(e.target.value, 20));
                  if (errores.identificador) setErrores((prev) => ({ ...prev, identificador: undefined }));
                }}
                maxLength={20}
                placeholder="01340000000000000000"
                className={errores.identificador ? 'con-error' : undefined}
              />
              {errores.identificador && <span className="error-campo" role="alert">{errores.identificador}</span>}
            </label>
          ) : (
            <label>
              {etiquetaIdentificador}
              <input
                type={metodo === 'zelle' ? 'email' : 'text'}
                value={identificador}
                onChange={(e) => {
                  setIdentificador(e.target.value);
                  if (errores.identificador) setErrores((prev) => ({ ...prev, identificador: undefined }));
                }}
                maxLength={120}
                placeholder={metodo === 'zelle' ? 'pagos@club.com' : metodo === 'efectivo' ? 'Ej: Secretaría de la cancha' : ''}
                className={errores.identificador ? 'con-error' : undefined}
              />
              {errores.identificador && <span className="error-campo" role="alert">{errores.identificador}</span>}
            </label>
          )}
        </div>

        <div className="par">
          <div className="campo-grupo">
            <span className="campo-etiqueta">Cédula o RIF del titular (opcional)</span>
            <div className="grupo-documento">
              <SelectorPersonalizado
                ariaLabel="Tipo de documento"
                valor={tipoDoc}
                alCambiar={(v) => setTipoDoc(v as TipoDocumentoCuenta)}
                opciones={OPCIONES_DOCUMENTO_CUENTA}
                compacto
              />
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={numeroDoc}
                onChange={(e) => {
                  setNumeroDoc(soloDigitos(e.target.value, 10));
                  if (errores.documento) setErrores((prev) => ({ ...prev, documento: undefined }));
                }}
                maxLength={10}
                placeholder="12345678"
                className={errores.documento ? 'con-error' : undefined}
              />
            </div>
            {errores.documento && <span className="error-campo" role="alert">{errores.documento}</span>}
          </div>
          <label>
            Instrucciones (opcional)
            <input type="text" value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} maxLength={300} placeholder="Ej: Enviar captura con referencia" />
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

function ModalTasaPersonalizada({
  datos,
  clubId,
  tasas,
  alCerrar,
  alGuardar,
}: {
  datos: { activarAlGuardar: boolean } | null;
  clubId: string;
  tasas: ResumenTasas | null;
  alCerrar: () => void;
  alGuardar: (t: ResumenTasas) => void;
}) {
  const { mostrarToast } = useToast();
  const [valorTexto, setValorTexto] = useState('');
  const [activar, setActivar] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const moneda: MonedaBase = tasas?.monedaCobro ?? 'USD';
  const simbolo = moneda === 'USD' ? '$' : '€';
  const nombreMoneda = moneda === 'USD' ? 'dólar ($)' : 'euro (€)';
  const valorNumero = num(valorTexto);
  const valido = Number.isFinite(valorNumero) && valorNumero > 0 && valorNumero <= 1_000_000_000;
  const bcvActual = tasas?.oficiales[moneda] ?? null;

  useEffect(() => {
    if (!datos) return;
    setValorTexto(tasas?.personalizada ? String(tasas.personalizada.promedio) : '');
    setActivar(datos.activarAlGuardar);
    setError(null);
  }, [datos, tasas]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(valorNumero) || valorNumero <= 0) {
      return setError('Ingresa una tasa mayor a cero.');
    }
    if (valorNumero > 1_000_000_000) {
      return setError('La tasa ingresada es demasiado alta.');
    }

    setGuardando(true);
    try {
      const res = await definirTasaPersonalizadaAction(clubId, valorNumero, activar);
      if (!res.ok) return setError(res.error);
      mostrarToast({
        tipo: 'exito',
        titulo: activar ? 'TASA PERSONALIZADA ACTIVADA' : 'TASA PERSONALIZADA GUARDADA',
        mensaje: `1 ${nombreMoneda} = ${formatearTasa(valorNumero)} Bs`,
      });
      alGuardar(res.datos);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={Boolean(datos)}
      alCerrar={alCerrar}
      etiqueta="CUENTAS Y TASAS"
      titulo={tasas?.personalizada ? 'Cambiar tasa personalizable' : 'Agregar tasa personalizable'}
      ariaLabel="Tasa personalizable"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        <CajaError texto={error} />
        <p className="suave m-0 text-sm">
          Define cuántos bolívares se cobrará por cada <strong>1 {nombreMoneda}</strong> en los pagos del club.
        </p>

        <label>
          Bolívares por cada 1 {nombreMoneda} *
          <input
            type="text"
            inputMode="decimal"
            value={valorTexto}
            onChange={(e) => setValorTexto(soloDecimal(e.target.value, 6))}
            placeholder={bcvActual ? `Ej: ${formatearTasa(bcvActual.promedio)}` : 'Ej: 950,00'}
            autoFocus
          />
        </label>

        {valido && (
          <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 text-sm">
            <div>
              Cada <strong>{simbolo}1</strong> se cobrará en <strong>{formatearTasa(valorNumero)} Bs</strong>.
            </div>
            <small className="suave">
              Ejemplo: un cargo de {formatearMonto(10, moneda)} equivaldrá a {formatearMonto(10 * valorNumero, 'VES')}
              {bcvActual ? ` · BCV actual: ${formatearTasa(bcvActual.promedio)} Bs` : ''}.
            </small>
          </div>
        )}

        <label className="kancha-check-compacto">
          <input type="checkbox" checked={activar} onChange={(e) => setActivar(e.target.checked)} />
          <span>Usar esta tasa ahora para los cobros en bolívares</span>
        </label>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            texto="Guardar tasa"
            textoCargando="Guardando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}
