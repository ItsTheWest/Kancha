'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  AlineacionClub,
  CategoriaClub,
  MiembroPlantilla,
} from '../../../../lib/api';
import {
  actualizarAlineacionAction,
  crearAlineacionAction,
  eliminarAlineacionAction,
  marcarAlineacionPrincipalAction,
} from '../../../acciones/clubes';
import {
  emparejarTitularesConFormacion,
  esquemasParaDeporte,
  type SlotFormacion,
} from './esquemas-tacticos';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import {
  CanchaDeporteSVG,
  claseCanchaDeporte,
  IconoJugadorCancha,
} from '../../../componentes/cancha-deporte';
import { IconoEliminar } from '../../../componentes/iconos-deporte';
import { ModalKancha } from '../../../componentes/modal-kancha';
import { PaginacionTabla } from '../../../componentes/paginacion-tabla';
import { SelectorPersonalizado } from '../../../componentes/selector-personalizado';
import { useToast } from '../../../componentes/toast-deportivo';

interface Props {
  clubId: string;
  deporte: string;
  colorPrimario: string;
  categorias: CategoriaClub[];
  miembros: MiembroPlantilla[];
  alineacionesIniciales: AlineacionClub[];
  puedeGestionar: boolean;
  categoriaInicial?: string;
}

interface SlotEnCancha {
  indice: number;
  etiqueta: string;
  x: number;
  y: number;
  miembroId: string | null;
  esCapitan: boolean;
}

interface EstadoArrastre {
  origenIndice: number;
  startClientX: number;
  startClientY: number;
  posX: number;
  posY: number;
  activo: boolean;
  targetIndice: number | null;
}

const RADIO_IMAN_PCT = 14;

function construirSlotsDesdeEsquema(esquemaNombre: string, deporte: string): SlotEnCancha[] {
  const disponibles = esquemasParaDeporte(deporte);
  const encontrado = disponibles.find((e) => e.nombre === esquemaNombre) ?? disponibles[0];
  return encontrado.slots.map((s: SlotFormacion, idx: number) => ({
    indice: idx,
    etiqueta: s.etiqueta,
    x: s.x,
    y: s.y,
    miembroId: null,
    esCapitan: false,
  }));
}

function hidratarEstadoAlineacion(alineacion: AlineacionClub, deporte: string) {
  const titulares = alineacion.jugadores
    .filter((j) => j.rolConvocatoria === 'titular')
    .sort((a, b) => a.orden - b.orden);

  const slotsBase = construirSlotsDesdeEsquema(alineacion.esquema, deporte);
  const slots: SlotEnCancha[] =
    titulares.length > slotsBase.length
      ? titulares.map((j, idx) => ({
          indice: idx,
          etiqueta: j.posicionTactica,
          x: j.posX,
          y: j.posY,
          miembroId: j.miembroId,
          esCapitan: j.esCapitan,
        }))
      : emparejarTitularesConFormacion(slotsBase, titulares).map(({ slot, indice, titular }) =>
          titular
            ? {
                indice,
                etiqueta: titular.posicionTactica || slot.etiqueta,
                x: titular.posX ?? slot.x,
                y: titular.posY ?? slot.y,
                miembroId: titular.miembroId,
                esCapitan: titular.esCapitan,
              }
            : slotsBase[indice],
        );

  const suplentes = alineacion.jugadores
    .filter((j) => j.rolConvocatoria === 'suplente')
    .map((j) => j.miembroId);

  return { slots, suplentes };
}

function serializarSnapshot(params: {
  nombre: string;
  categoriaId: string;
  esquema: string;
  notas: string;
  esPrincipal: boolean;
  slots: SlotEnCancha[];
  suplentes: string[];
}) {
  return JSON.stringify({
    nombre: params.nombre.trim(),
    categoriaId: params.categoriaId,
    esquema: params.esquema,
    notas: params.notas.trim(),
    esPrincipal: params.esPrincipal,
    slots: params.slots.map((s) => ({
      miembroId: s.miembroId,
      esCapitan: s.esCapitan,
    })),
    suplentes: params.suplentes,
  });
}

export function GestorAlineaciones({
  clubId,
  deporte,
  categorias,
  miembros,
  alineacionesIniciales,
  puedeGestionar,
  categoriaInicial,
}: Props) {
  const { mostrarToast } = useToast();
  const esquemas = useMemo(() => esquemasParaDeporte(deporte), [deporte]);
  const [alineaciones, setAlineaciones] = useState<AlineacionClub[]>(alineacionesIniciales);

  const primera =
    (categoriaInicial
      ? alineacionesIniciales.find((a) => a.categoriaId === categoriaInicial)
      : null) ??
    alineacionesIniciales.find((a) => a.esPrincipal) ??
    alineacionesIniciales[0] ??
    null;

  const estadoInicial = primera
    ? hidratarEstadoAlineacion(primera, deporte)
    : { slots: construirSlotsDesdeEsquema(esquemas[0].nombre, deporte), suplentes: [] };

  const nombreIni = primera?.nombre ?? 'Alineación Titular';
  const categoriaIni = primera?.categoriaId ?? categoriaInicial ?? categorias[0]?.id ?? '';
  const esquemaIni = primera?.esquema ?? esquemas[0].nombre;
  const notasIni = primera?.notas ?? '';
  const principalIni = primera ? Boolean(primera.esPrincipal) : alineacionesIniciales.length === 0;

  const [alineacionActivaId, setAlineacionActivaId] = useState<string | null>(primera?.id ?? null);
  const [nombre, setNombre] = useState(nombreIni);
  const [categoriaId, setCategoriaId] = useState(categoriaIni);
  const [esquema, setEsquema] = useState(esquemaIni);
  const [notas, setNotas] = useState(notasIni);
  const [esPrincipal, setEsPrincipal] = useState<boolean>(principalIni);
  const [slots, setSlots] = useState<SlotEnCancha[]>(estadoInicial.slots);
  const [suplentes, setSuplentes] = useState<string[]>(estadoInicial.suplentes);

  const [snapshotGuardado, setSnapshotGuardado] = useState<string>(() =>
    serializarSnapshot({
      nombre: nombreIni,
      categoriaId: categoriaIni,
      esquema: esquemaIni,
      notas: notasIni,
      esPrincipal: principalIni,
      slots: estadoInicial.slots,
      suplentes: estadoInicial.suplentes,
    }),
  );

  // Modales: 1) Selector de alineaciones guardadas  2) Formulario Crear / Configurar
  const [modalSelectorAbierto, setModalSelectorAbierto] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modoModal, setModoModal] = useState<'crear' | 'editar'>('editar');
  const [modalNombre, setModalNombre] = useState('');
  const [modalCategoriaId, setModalCategoriaId] = useState('');
  const [modalEsquema, setModalEsquema] = useState('');
  const [modalNotas, setModalNotas] = useState('');
  const [modalPrincipal, setModalPrincipal] = useState(false);

  const [slotSeleccionado, setSlotSeleccionado] = useState<number | null>(0);
  const [tabLateral, setTabLateral] = useState<'titulares' | 'suplentes'>('titulares');
  const [mostrarTodaPlantilla, setMostrarTodaPlantilla] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fijandoId, setFijandoId] = useState<string | null>(null);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [paginaAlineaciones, setPaginaAlineaciones] = useState(1);
  const [tooltipAyudaAbierto, setTooltipAyudaAbierto] = useState(false);

  // Drag & Drop magnetizado en la cancha
  const canchaRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const arrastreRef = useRef<EstadoArrastre | null>(null);
  const suprimirClickRef = useRef(false);

  useEffect(() => {
    if (!tooltipAyudaAbierto) return;
    const alCerrar = (e: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(e.target as Node)) {
        setTooltipAyudaAbierto(false);
      }
    };
    const alEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTooltipAyudaAbierto(false);
    };
    document.addEventListener('mousedown', alCerrar);
    window.addEventListener('keydown', alEsc);
    return () => {
      document.removeEventListener('mousedown', alCerrar);
      window.removeEventListener('keydown', alEsc);
    };
  }, [tooltipAyudaAbierto]);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const [arrastre, setArrastre] = useState<EstadoArrastre | null>(null);

  const snapshotActual = useMemo(
    () =>
      serializarSnapshot({
        nombre,
        categoriaId,
        esquema,
        notas,
        esPrincipal,
        slots,
        suplentes,
      }),
    [nombre, categoriaId, esquema, notas, esPrincipal, slots, suplentes],
  );

  const hayCambios = useMemo(() => {
    if (snapshotActual !== snapshotGuardado) return true;
    // Si es un borrador nuevo con jugadores asignados, permitir guardar
    if (!alineacionActivaId && (slots.some((s) => s.miembroId) || suplentes.length > 0)) {
      return true;
    }
    return false;
  }, [snapshotActual, snapshotGuardado, alineacionActivaId, slots, suplentes]);

  useEffect(() => {
    function manejarPointerMove(e: PointerEvent) {
      const actual = arrastreRef.current;
      if (!actual) return;

      const distPx = Math.hypot(e.clientX - actual.startClientX, e.clientY - actual.startClientY);
      const listaSlots = slotsRef.current;
      const slotOrigen = listaSlots[actual.origenIndice];

      if (!actual.activo) {
        if (distPx < 6 || !slotOrigen?.miembroId) return;
      }

      const rect = canchaRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;

      const rawX = ((e.clientX - rect.left) / rect.width) * 100;
      const rawY = ((e.clientY - rect.top) / rect.height) * 100;
      const clampedX = Math.max(6, Math.min(94, rawX));
      const clampedY = Math.max(6, Math.min(94, rawY));

      let mejorIndice: number | null = null;
      let mejorDist = RADIO_IMAN_PCT;
      for (const s of listaSlots) {
        if (s.indice === actual.origenIndice) continue;
        const d = Math.hypot(clampedX - s.x, clampedY - s.y);
        if (d <= mejorDist) {
          mejorDist = d;
          mejorIndice = s.indice;
        }
      }

      const destino = mejorIndice !== null ? listaSlots[mejorIndice] : null;
      const proximo: EstadoArrastre = {
        ...actual,
        activo: true,
        posX: destino ? destino.x : clampedX,
        posY: destino ? destino.y : clampedY,
        targetIndice: mejorIndice,
      };
      arrastreRef.current = proximo;
      setArrastre(proximo);
    }

    function manejarPointerUp() {
      const actual = arrastreRef.current;
      if (!actual) return;
      arrastreRef.current = null;
      setArrastre(null);

      if (actual.activo) {
        suprimirClickRef.current = true;
        window.setTimeout(() => {
          suprimirClickRef.current = false;
        }, 60);

        if (actual.targetIndice !== null && actual.targetIndice !== actual.origenIndice) {
          const destinoIdx = actual.targetIndice;
          const origenIdx = actual.origenIndice;
          setSlots((prev) => {
            const orig = prev[origenIdx];
            const dest = prev[destinoIdx];
            if (!orig || !dest) return prev;
            return prev.map((s) => {
              if (s.indice === origenIdx) {
                return { ...s, miembroId: dest.miembroId, esCapitan: dest.esCapitan };
              }
              if (s.indice === destinoIdx) {
                return { ...s, miembroId: orig.miembroId, esCapitan: orig.esCapitan };
              }
              return s;
            });
          });
          setSlotSeleccionado(destinoIdx);
        }
      }
    }

    window.addEventListener('pointermove', manejarPointerMove);
    window.addEventListener('pointerup', manejarPointerUp);
    window.addEventListener('pointercancel', manejarPointerUp);
    return () => {
      window.removeEventListener('pointermove', manejarPointerMove);
      window.removeEventListener('pointerup', manejarPointerUp);
      window.removeEventListener('pointercancel', manejarPointerUp);
    };
  }, []);

  const mapaMiembros = useMemo(() => {
    const m = new Map<string, MiembroPlantilla>();
    for (const item of miembros) m.set(item.id, item);
    return m;
  }, [miembros]);

  const categoriaNombreActual = useMemo(
    () => categorias.find((c) => c.id === categoriaId)?.nombre ?? 'General',
    [categorias, categoriaId],
  );

  const idsEnUso = useMemo(() => {
    const set = new Set<string>(suplentes);
    for (const s of slots) {
      if (s.miembroId) set.add(s.miembroId);
    }
    return set;
  }, [slots, suplentes]);

  const jugadoresElegibles = useMemo(() => {
    return miembros.filter((m) => {
      if (m.estado !== 'activo') return false;
      if (mostrarTodaPlantilla || !categoriaId) return true;
      return m.categoriaId === categoriaId;
    });
  }, [miembros, mostrarTodaPlantilla, categoriaId]);

  const opcionesSuplentes = useMemo(
    () =>
      jugadoresElegibles
        .filter((j) => !idsEnUso.has(j.id))
        .map((j) => ({
          valor: j.id,
          etiqueta: `${j.numeroCamiseta !== null ? `#${j.numeroCamiseta} ` : ''}${j.nombres} ${j.apellidos}`,
          detalle: j.posicion || j.categoriaNombre,
        })),
    [jugadoresElegibles, idsEnUso],
  );

  function cargarAlineacion(a: AlineacionClub) {
    const hid = hidratarEstadoAlineacion(a, deporte);
    const cat = a.categoriaId ?? categorias[0]?.id ?? '';
    const prin = Boolean(a.esPrincipal);
    const notasVal = a.notas ?? '';
    setAlineacionActivaId(a.id);
    setNombre(a.nombre);
    setCategoriaId(cat);
    setEsquema(a.esquema);
    setNotas(notasVal);
    setEsPrincipal(prin);
    setSlots(hid.slots);
    setSuplentes(hid.suplentes);
    setSnapshotGuardado(
      serializarSnapshot({
        nombre: a.nombre,
        categoriaId: cat,
        esquema: a.esquema,
        notas: notasVal,
        esPrincipal: prin,
        slots: hid.slots,
        suplentes: hid.suplentes,
      }),
    );
    setSlotSeleccionado(0);
    setModalSelectorAbierto(false);
  }

  function abrirModalNueva() {
    setModalSelectorAbierto(false);
    setModoModal('crear');
    setModalNombre('');
    setModalCategoriaId(categoriaId || categorias[0]?.id || '');
    setModalEsquema(esquemas[0].nombre);
    setModalNotas('');
    setModalPrincipal(alineaciones.length === 0);
    setModalAbierto(true);
  }

  function abrirModalConfigurar() {
    setModoModal('editar');
    setModalNombre(nombre);
    setModalCategoriaId(categoriaId || categorias[0]?.id || '');
    setModalEsquema(esquema);
    setModalNotas(notas);
    setModalPrincipal(esPrincipal);
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
  }

  function construirSlotsConNuevoEsquema(nuevoEsquema: string, slotsActuales: SlotEnCancha[]) {
    const nuevos = construirSlotsDesdeEsquema(nuevoEsquema, deporte);
    const asignadosPrevios = slotsActuales.filter((s) => s.miembroId);
    return nuevos.map((slot, idx) => {
      const previo = asignadosPrevios[idx];
      return previo
        ? { ...slot, miembroId: previo.miembroId, esCapitan: previo.esCapitan }
        : slot;
    });
  }

  function serializarJugadores(listaSlots: SlotEnCancha[], listaSuplentes: string[]) {
    return [
      ...listaSlots
        .filter((s) => s.miembroId)
        .map((s, idx) => ({
          miembroId: s.miembroId as string,
          rolConvocatoria: 'titular' as const,
          posicionTactica: s.etiqueta,
          posX: s.x,
          posY: s.y,
          orden: idx,
          esCapitan: s.esCapitan,
        })),
      ...listaSuplentes.map((miembroId, idx) => ({
        miembroId,
        rolConvocatoria: 'suplente' as const,
        posicionTactica: 'SUP',
        posX: 50,
        posY: 98,
        orden: 100 + idx,
        esCapitan: false,
      })),
    ];
  }

  async function manejarEnviarModal(e: React.FormEvent) {
    e.preventDefault();

    if (!modalNombre.trim()) {
      mostrarToast({
        tipo: 'error',
        titulo: 'NOMBRE REQUERIDO',
        mensaje: 'Ingresa un nombre para la alineación.',
      });
      return;
    }

    if (modoModal === 'crear') {
      const slotsVacios = construirSlotsDesdeEsquema(modalEsquema, deporte);
      const payload = {
        nombre: modalNombre.trim(),
        categoriaId: modalCategoriaId || undefined,
        esquema: modalEsquema,
        notas: modalNotas.trim() || undefined,
        esPrincipal: modalPrincipal,
        jugadores: [],
      };

      setGuardando(true);
      try {
        const res = await crearAlineacionAction(clubId, payload);
        if (!res.ok) {
          mostrarToast({
            tipo: 'error',
            titulo: 'NO SE PUDO CREAR',
            mensaje: res.error,
          });
        } else {
          const catFinal = res.alineacion.categoriaId ?? modalCategoriaId;
          const notasFinal = res.alineacion.notas ?? '';
          const prinFinal = Boolean(res.alineacion.esPrincipal);
          setAlineacionActivaId(res.alineacion.id);
          setNombre(res.alineacion.nombre);
          setCategoriaId(catFinal);
          setEsquema(res.alineacion.esquema);
          setNotas(notasFinal);
          setEsPrincipal(prinFinal);
          setSlots(slotsVacios);
          setSuplentes([]);
          setSnapshotGuardado(
            serializarSnapshot({
              nombre: res.alineacion.nombre,
              categoriaId: catFinal,
              esquema: res.alineacion.esquema,
              notas: notasFinal,
              esPrincipal: prinFinal,
              slots: slotsVacios,
              suplentes: [],
            }),
          );
          setSlotSeleccionado(0);
          setAlineaciones((prev) => {
            const base = res.alineacion.esPrincipal
              ? prev.map((a) => ({ ...a, esPrincipal: false }))
              : prev;
            return [res.alineacion, ...base];
          });
          setModalAbierto(false);
          mostrarToast({
            tipo: 'exito',
            titulo: 'ALINEACIÓN CREADA',
            mensaje: `"${res.alineacion.nombre}" lista. Selecciona las posiciones para asignar jugadores.`,
          });
        }
      } finally {
        setGuardando(false);
      }
      return;
    }

    const slotsActualizados =
      modalEsquema !== esquema ? construirSlotsConNuevoEsquema(modalEsquema, slots) : slots;

    if (!alineacionActivaId) {
      setNombre(modalNombre.trim());
      setCategoriaId(modalCategoriaId);
      setEsquema(modalEsquema);
      setNotas(modalNotas.trim());
      setEsPrincipal(modalPrincipal);
      setSlots(slotsActualizados);
      setSlotSeleccionado(0);
      setModalAbierto(false);
      mostrarToast({
        tipo: 'info',
        titulo: 'CONFIGURACIÓN APLICADA',
        mensaje: 'Presiona Guardar abajo de la cancha para confirmar.',
      });
      return;
    }

    setGuardando(true);
    try {
      const res = await actualizarAlineacionAction(clubId, alineacionActivaId, {
        nombre: modalNombre.trim(),
        categoriaId: modalCategoriaId || undefined,
        esquema: modalEsquema,
        notas: modalNotas.trim() || undefined,
        esPrincipal: modalPrincipal,
        jugadores: serializarJugadores(slotsActualizados, suplentes),
      });

      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO ACTUALIZAR',
          mensaje: res.error,
        });
      } else {
        const catFinal = res.alineacion.categoriaId ?? modalCategoriaId;
        const notasFinal = res.alineacion.notas ?? '';
        const prinFinal = Boolean(res.alineacion.esPrincipal);
        setNombre(res.alineacion.nombre);
        setCategoriaId(catFinal);
        setEsquema(res.alineacion.esquema);
        setNotas(notasFinal);
        setEsPrincipal(prinFinal);
        setSlots(slotsActualizados);
        setSnapshotGuardado(
          serializarSnapshot({
            nombre: res.alineacion.nombre,
            categoriaId: catFinal,
            esquema: res.alineacion.esquema,
            notas: notasFinal,
            esPrincipal: prinFinal,
            slots: slotsActualizados,
            suplentes,
          }),
        );
        setSlotSeleccionado(0);
        setAlineaciones((prev) => {
          const base = res.alineacion.esPrincipal
            ? prev.map((a) => ({ ...a, esPrincipal: false }))
            : prev;
          return base.map((a) => (a.id === res.alineacion.id ? res.alineacion : a));
        });
        setModalAbierto(false);
        mostrarToast({
          tipo: 'exito',
          titulo: 'ALINEACIÓN ACTUALIZADA',
          mensaje: `Se guardó la configuración de "${res.alineacion.nombre}".`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  function asignarJugadorASlot(indiceSlot: number, miembroId: string) {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.indice === indiceSlot) {
          return { ...s, miembroId };
        }
        if (s.miembroId === miembroId) {
          return { ...s, miembroId: null, esCapitan: false };
        }
        return s;
      }),
    );
    setSuplentes((prev) => prev.filter((id) => id !== miembroId));
  }

  function limpiarSlot(indiceSlot: number) {
    setSlots((prev) =>
      prev.map((s) => (s.indice === indiceSlot ? { ...s, miembroId: null, esCapitan: false } : s)),
    );
  }

  function alternarCapitan(indiceSlot: number) {
    setSlots((prev) =>
      prev.map((s) =>
        s.indice === indiceSlot
          ? { ...s, esCapitan: !s.esCapitan }
          : { ...s, esCapitan: false },
      ),
    );
  }

  function agregarSuplente(miembroId: string) {
    if (!miembroId) return;
    if (idsEnUso.has(miembroId)) return;
    setSuplentes((prev) => [...prev, miembroId]);
  }

  function quitarSuplente(miembroId: string) {
    setSuplentes((prev) => prev.filter((id) => id !== miembroId));
  }

  async function manejarGuardar() {
    if (!nombre.trim()) {
      mostrarToast({
        tipo: 'error',
        titulo: 'NOMBRE REQUERIDO',
        mensaje: 'Configura un nombre para esta alineación antes de guardar.',
      });
      return;
    }

    const payload = {
      nombre: nombre.trim(),
      categoriaId: categoriaId || undefined,
      esquema,
      notas: notas.trim() || undefined,
      esPrincipal,
      jugadores: serializarJugadores(slots, suplentes),
    };

    setGuardando(true);
    try {
      const res = alineacionActivaId
        ? await actualizarAlineacionAction(clubId, alineacionActivaId, payload)
        : await crearAlineacionAction(clubId, payload);

      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO GUARDAR',
          mensaje: res.error,
        });
      } else {
        const prinFinal = Boolean(res.alineacion.esPrincipal);
        setAlineacionActivaId(res.alineacion.id);
        setEsPrincipal(prinFinal);
        setSnapshotGuardado(
          serializarSnapshot({
            nombre: res.alineacion.nombre,
            categoriaId,
            esquema: res.alineacion.esquema,
            notas,
            esPrincipal: prinFinal,
            slots,
            suplentes,
          }),
        );
        setAlineaciones((prev) => {
          const base = res.alineacion.esPrincipal
            ? prev.map((a) => ({ ...a, esPrincipal: false }))
            : prev;
          const existe = base.some((a) => a.id === res.alineacion.id);
          return existe
            ? base.map((a) => (a.id === res.alineacion.id ? res.alineacion : a))
            : [res.alineacion, ...base];
        });
        mostrarToast({
          tipo: 'exito',
          titulo: 'ALINEACIÓN GUARDADA',
          mensaje: res.alineacion.esPrincipal
            ? `"${res.alineacion.nombre}" guardada como principal en Inicio.`
            : `"${res.alineacion.nombre}" guardada correctamente.`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  async function manejarFijarPrincipal(idObjetivo: string) {
    setFijandoId(idObjetivo);
    try {
      const res = await marcarAlineacionPrincipalAction(clubId, idObjetivo);
      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO FIJAR',
          mensaje: res.error,
        });
      } else {
        if (alineacionActivaId === idObjetivo) {
          setEsPrincipal(true);
          setSnapshotGuardado(
            serializarSnapshot({
              nombre,
              categoriaId,
              esquema,
              notas,
              esPrincipal: true,
              slots,
              suplentes,
            }),
          );
        }
        setAlineaciones((prev) =>
          prev.map((a) =>
            a.id === res.alineacion.id
              ? { ...res.alineacion, esPrincipal: true }
              : { ...a, esPrincipal: false },
          ),
        );
        mostrarToast({
          tipo: 'exito',
          titulo: 'ALINEACIÓN PRINCIPAL',
          mensaje: `"${res.alineacion.nombre}" ahora se muestra en Inicio.`,
        });
      }
    } finally {
      setFijandoId(null);
    }
  }

  async function manejarEliminar(idObjetivo: string) {
    setEliminandoId(idObjetivo);
    try {
      const res = await eliminarAlineacionAction(clubId, idObjetivo);
      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO ELIMINAR',
          mensaje: res.error,
        });
      } else {
        const eraPrincipal = alineaciones.find((a) => a.id === idObjetivo)?.esPrincipal;
        const restantes = alineaciones.filter((a) => a.id !== idObjetivo);
        const promovida =
          eraPrincipal && restantes.length > 0 && !restantes.some((a) => a.esPrincipal)
            ? restantes.map((a, i) => (i === 0 ? { ...a, esPrincipal: true } : a))
            : restantes;
        setAlineaciones(promovida);

        if (alineacionActivaId === idObjetivo) {
          if (promovida[0]) {
            cargarAlineacion(promovida.find((a) => a.esPrincipal) ?? promovida[0]);
          } else {
            const vacios = construirSlotsDesdeEsquema(esquemas[0].nombre, deporte);
            setAlineacionActivaId(null);
            setNombre('Alineación Titular');
            setEsquema(esquemas[0].nombre);
            setNotas('');
            setEsPrincipal(true);
            setSlots(vacios);
            setSuplentes([]);
            setSnapshotGuardado(
              serializarSnapshot({
                nombre: 'Alineación Titular',
                categoriaId,
                esquema: esquemas[0].nombre,
                notas: '',
                esPrincipal: true,
                slots: vacios,
                suplentes: [],
              }),
            );
            setSlotSeleccionado(0);
          }
        }

        mostrarToast({
          tipo: 'exito',
          titulo: 'ALINEACIÓN ELIMINADA',
          mensaje: 'La formación táctica fue eliminada.',
        });
      }
    } finally {
      setEliminandoId(null);
    }
  }

  const titularesAsignados = slots.filter((s) => s.miembroId).length;
  const totalPaginasAlineaciones = Math.max(1, Math.ceil(alineaciones.length / 10));
  const paginaAlineacionesSegura = Math.min(paginaAlineaciones, totalPaginasAlineaciones);
  const alineacionesPaginadas = useMemo(() => {
    const inicio = (paginaAlineacionesSegura - 1) * 10;
    return alineaciones.slice(inicio, inicio + 10);
  }, [alineaciones, paginaAlineacionesSegura]);
  const slotActivo = slotSeleccionado !== null ? slots[slotSeleccionado] ?? null : null;
  const jugadorArrastrado =
    arrastre?.activo && slots[arrastre.origenIndice]?.miembroId
      ? mapaMiembros.get(slots[arrastre.origenIndice].miembroId as string) ?? null
      : null;

  return (
    <div className="kancha-alineaciones-viewport">
      {/* IZQUIERDA (ARRIBA A LA IZQUIERDA): CANCHA CON DRAG MAGNETIZADO + PIE CON CONFIGURAR (IZQ) Y GUARDAR (DER) */}
      <section className="kancha-panel kancha-cancha-columna">
        <div className="kancha-panel__cabecera--fila relative z-20 mb-2 shrink-0 items-center">
          <div className="min-w-0">
            <h2 className="kancha-titulo-equipo kancha-panel__titulo truncate text-[1.18rem]">
              {nombre.trim() || 'Alineación'} · {esquema}
            </h2>
          </div>

          {puedeGestionar && (
            <div ref={tooltipRef} className="kancha-tooltip-ancla">
              <button
                type="button"
                className={`kancha-tooltip-btn${tooltipAyudaAbierto ? ' activo' : ''}`}
                onClick={() => setTooltipAyudaAbierto((v) => !v)}
                aria-label="Recomendación de uso en cancha"
                aria-expanded={tooltipAyudaAbierto}
              >
                ?
              </button>
              <div
                role="tooltip"
                className={`kancha-tooltip-globo${tooltipAyudaAbierto ? ' abierto' : ''}`}
              >
                Arrastra un jugador sobre otra posición para intercambiarlos en la cancha, o toca un
                dorsal para asignarlo desde la lista.
              </div>
            </div>
          )}
        </div>

        <div className="kancha-cancha-ajustada">
          <div
            ref={canchaRef}
            className={`pizarra-cancha ${claseCanchaDeporte(deporte)}${arrastre?.activo ? ' arrastrando' : ''}`}
          >
            <CanchaDeporteSVG deporte={deporte} />

            {slots.map((slot) => {
              const jugador = slot.miembroId ? mapaMiembros.get(slot.miembroId) : null;
              const seleccionado = slotSeleccionado === slot.indice;
              const esOrigenArrastre = Boolean(arrastre?.activo && arrastre.origenIndice === slot.indice);
              const esImanDestino = Boolean(arrastre?.activo && arrastre.targetIndice === slot.indice);
              const nombreSolo = jugador ? jugador.nombres.trim().split(/\s+/)[0] : '';

              return (
                <button
                  key={`${slot.indice}-${slot.etiqueta}`}
                  type="button"
                  onPointerDown={(e) => {
                    if (!puedeGestionar) return;
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    const inicial: EstadoArrastre = {
                      origenIndice: slot.indice,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      posX: slot.x,
                      posY: slot.y,
                      activo: false,
                      targetIndice: null,
                    };
                    arrastreRef.current = inicial;
                  }}
                  onClick={() => {
                    if (suprimirClickRef.current) return;
                    if (puedeGestionar) setSlotSeleccionado(slot.indice);
                  }}
                  className={`pizarra-slot${seleccionado ? ' seleccionado' : ''}${jugador ? ' asignado' : ''}${esOrigenArrastre ? ' origen-arrastre' : ''}${esImanDestino ? ' imantado' : ''}`}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    cursor: puedeGestionar
                      ? jugador
                        ? arrastre?.activo
                          ? 'grabbing'
                          : 'grab'
                        : 'pointer'
                      : 'default',
                    touchAction: puedeGestionar && jugador ? 'none' : 'auto',
                  }}
                >
                  <span className="pizarra-slot__icono">
                    <IconoJugadorCancha
                      asignado={Boolean(jugador)}
                      dorsal={
                        jugador
                          ? jugador.numeroCamiseta !== null
                            ? String(jugador.numeroCamiseta)
                            : jugador.nombres[0]?.toUpperCase()
                          : null
                      }
                      size={32}
                    />
                    {slot.esCapitan && (
                      <span title="Capitán" className="kancha-nodo-jugador__cap">
                        C
                      </span>
                    )}
                  </span>

                  {nombreSolo && <span className="kancha-nodo-jugador__nombre">{nombreSolo}</span>}
                  <span
                    className={`kancha-nodo-jugador__pos${jugador ? '' : ' kancha-nodo-jugador__pos--vacante'}`}
                  >
                    {slot.etiqueta}
                  </span>
                </button>
              );
            })}

            {/* Nodo flotante magnetizado durante el arrastre */}
            {arrastre?.activo && jugadorArrastrado && (
              <div
                className={`pizarra-slot asignado flotante${arrastre.targetIndice !== null ? ' imantado' : ''}`}
                style={{
                  left: `${arrastre.posX}%`,
                  top: `${arrastre.posY}%`,
                }}
                aria-hidden="true"
              >
                <span className="pizarra-slot__icono">
                  <IconoJugadorCancha
                    asignado
                    dorsal={
                      jugadorArrastrado.numeroCamiseta !== null
                        ? String(jugadorArrastrado.numeroCamiseta)
                        : jugadorArrastrado.nombres[0]?.toUpperCase()
                    }
                    size={36}
                  />
                  {slots[arrastre.origenIndice]?.esCapitan && (
                    <span className="kancha-nodo-jugador__cap">C</span>
                  )}
                </span>
                <span className="kancha-nodo-jugador__nombre">
                  {jugadorArrastrado.nombres.trim().split(/\s+/)[0]}
                </span>
                <span className="kancha-nodo-jugador__pos">
                  {arrastre.targetIndice !== null
                    ? slots[arrastre.targetIndice]?.etiqueta
                    : slots[arrastre.origenIndice]?.etiqueta}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Pie del contenedor de la cancha: Configurar abajo-izq | Guardar abajo-der solo si hay cambios */}
        {puedeGestionar && (
          <div className="kancha-cancha-pie-acciones">
            <button
              type="button"
              onClick={abrirModalConfigurar}
              className="kancha-btn-inline"
              disabled={guardando}
            >
              Configurar
            </button>

            {hayCambios && (
              <BotonDeportivo
                type="button"
                onClick={manejarGuardar}
                cargando={guardando}
                texto="Guardar"
                textoCargando="Guardando"
                className="boton boton-chico kancha-btn-crear-rapido"
              />
            )}
          </div>
        )}
      </section>

      {/* DERECHA: ACCIONES COMPACTAS SIN CONTENEDOR + DOS CONTENEDORES */}
      <div className="kancha-alineaciones-der">
        <div className="kancha-alineacion-hud-botones">
          <button
            type="button"
            onClick={() => setModalSelectorAbierto(true)}
            className="boton boton-secundario boton-chico"
          >
            Seleccionar alineación
          </button>

          {puedeGestionar && (
            <BotonDeportivo
              type="button"
              onClick={abrirModalNueva}
              cargando={false}
              texto="+ Nueva"
              className="boton boton-chico kancha-btn-crear-rapido"
            />
          )}
        </div>

        {/* Bloque 2 (2 columnas con scroll interno): Asignación | Titulares XI & Suplentes */}
        <div className="kancha-alineaciones-subgrid">
          <section className="kancha-panel kancha-panel--scroll-interno">
            <div className="kancha-panel__cabecera--fila mb-2 shrink-0">
              <div>
                <span className="kancha-panel__etiqueta">ASIGNACIÓN EN CANCHA</span>
                <h3 className="kancha-titulo-equipo kancha-panel__titulo text-[1.1rem]">
                  {slotActivo ? `Posición: ${slotActivo.etiqueta}` : 'Selecciona un dorsal'}
                </h3>
              </div>

              <label className="kancha-check-compacto">
                <input
                  type="checkbox"
                  checked={mostrarTodaPlantilla}
                  onChange={(e) => setMostrarTodaPlantilla(e.target.checked)}
                />
                <span>Todo el club</span>
              </label>
            </div>

            {slotActivo?.miembroId && puedeGestionar && (
              <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => alternarCapitan(slotActivo.indice)}
                  className={`boton boton-chico w-auto min-h-8 px-4 py-1 text-xs ${slotActivo.esCapitan ? '' : 'boton-secundario'}`}
                >
                  {slotActivo.esCapitan ? '★ Capitán (C)' : 'Designar Capitán'}
                </button>
                <button
                  type="button"
                  onClick={() => limpiarSlot(slotActivo.indice)}
                  className="kancha-btn-inline peligro"
                >
                  Vaciar
                </button>
              </div>
            )}

            <div className="kancha-scroll-interno">
              {miembros.length === 0 ? (
                <div className="kancha-vacio">
                  Sin jugadores en plantilla.{' '}
                  <Link href="/clubes/plantilla">Agregar aquí</Link>.
                </div>
              ) : !slotActivo ? (
                <div className="kancha-vacio">
                  Toca una posición en la cancha o en la tabla de titulares.
                </div>
              ) : jugadoresElegibles.length === 0 ? (
                <div className="kancha-vacio">
                  Sin atletas activos en esta categoría. Marca &quot;Todo el club&quot;.
                </div>
              ) : (
                <div className="kancha-elegibles-lista">
                  {jugadoresElegibles.map((j) => {
                    const asignadoAqui = slotActivo.miembroId === j.id;
                    const asignadoOtro = idsEnUso.has(j.id) && !asignadoAqui;

                    return (
                      <button
                        key={j.id}
                        type="button"
                        disabled={!puedeGestionar}
                        onClick={() => puedeGestionar && asignarJugadorASlot(slotActivo.indice, j.id)}
                        className={`kancha-elegible-card${asignadoAqui ? ' activo' : ''}`}
                      >
                        <span className="kancha-elegible-card__dorsal">
                          {j.numeroCamiseta !== null ? `#${j.numeroCamiseta}` : '—'}
                        </span>
                        <span className="kancha-elegible-card__datos">
                          <strong>
                            {j.nombres} {j.apellidos}
                          </strong>
                          <small>
                            {asignadoAqui
                              ? 'EN ESTA POSICIÓN'
                              : asignadoOtro
                                ? 'MOVER DE POSICIÓN'
                                : j.posicion || j.categoriaNombre}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="kancha-panel kancha-panel--scroll-interno">
            <div className="kancha-tabs-modo mb-2 shrink-0">
              <button
                type="button"
                onClick={() => setTabLateral('titulares')}
                className={`kancha-tabs-modo__btn${tabLateral === 'titulares' ? ' activo' : ''}`}
              >
                TITULARES ({titularesAsignados}/{slots.length})
              </button>
              <button
                type="button"
                onClick={() => setTabLateral('suplentes')}
                className={`kancha-tabs-modo__btn${tabLateral === 'suplentes' ? ' activo' : ''}`}
              >
                SUPLENTES ({suplentes.length})
              </button>
            </div>

            {tabLateral === 'titulares' ? (
              <div className="kancha-scroll-interno">
                <div className="kancha-tabla-wrap">
                  <table className="kancha-tabla kancha-tabla--compacta">
                    <thead>
                      <tr>
                        <th>POS</th>
                        <th>#</th>
                        <th>JUGADOR</th>
                        <th style={{ textAlign: 'right' }}>ROL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((slot) => {
                        const jugador = slot.miembroId ? mapaMiembros.get(slot.miembroId) : null;
                        const seleccionado = slotSeleccionado === slot.indice;
                        return (
                          <tr
                            key={`row-${slot.indice}-${slot.etiqueta}`}
                            onClick={() => puedeGestionar && setSlotSeleccionado(slot.indice)}
                            className={seleccionado ? 'activa' : undefined}
                          >
                            <td>
                              <span className={`kancha-pos-tag${jugador ? ' asignado' : ''}`}>
                                {slot.etiqueta}
                              </span>
                            </td>
                            <td className="kancha-tabla__num">
                              {jugador
                                ? jugador.numeroCamiseta !== null
                                  ? jugador.numeroCamiseta
                                  : '—'
                                : '·'}
                            </td>
                            <td>
                              {jugador ? (
                                <span className="kancha-tabla__jugador">
                                  {jugador.nombres} {jugador.apellidos}
                                </span>
                              ) : (
                                <span className="suave" style={{ fontSize: '0.75rem' }}>
                                  Vacante
                                </span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {slot.esCapitan ? (
                                <span className="kancha-cap-pill">CAP</span>
                              ) : jugador ? (
                                <span className="kancha-badge ok">XI</span>
                              ) : (
                                <span className="kancha-badge">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div
                className="kancha-scroll-interno"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
              >
                {puedeGestionar && opcionesSuplentes.length > 0 && (
                  <div style={{ flexShrink: 0 }}>
                    <SelectorPersonalizado
                      ariaLabel="Convocar suplente al banquillo"
                      placeholder="+ Convocar suplente al banquillo…"
                      valor=""
                      alCambiar={agregarSuplente}
                      opciones={opcionesSuplentes}
                      compacto
                    />
                  </div>
                )}

                {suplentes.length === 0 ? (
                  <div className="kancha-vacio">Sin suplentes convocados todavía.</div>
                ) : (
                  <div className="kancha-suplentes-grid">
                    {suplentes.map((id) => {
                      const j = mapaMiembros.get(id);
                      if (!j) return null;
                      return (
                        <div key={id} className="kancha-suplente-chip">
                          <span>
                            <strong>{j.numeroCamiseta !== null ? `#${j.numeroCamiseta}` : '—'}</strong>{' '}
                            {j.nombres} {j.apellidos}
                            <small> · {j.posicion || 'Suplente'}</small>
                          </span>
                          {puedeGestionar && (
                            <button
                              type="button"
                              onClick={() => quitarSuplente(id)}
                              aria-label={`Quitar a ${j.nombres}`}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* MODAL 1: SELECCIONAR ALINEACIÓN GUARDADA */}
      <ModalKancha
        abierto={modalSelectorAbierto}
        alCerrar={() => setModalSelectorAbierto(false)}
        etiqueta={`PLANTILLAS DEL CLUB (${alineaciones.length})`}
        titulo="Seleccionar Alineación"
        ariaLabel="Seleccionar alineación"
        ancho="ancha"
      >
        {alineaciones.length === 0 ? (
          <div className="kancha-vacio" style={{ marginBottom: '0.85rem' }}>
            Todavía no has guardado alineaciones en este club. Crea una nueva para empezar.
          </div>
        ) : (
          <>
            <div className="kancha-lista-alineaciones-modal">
              {alineacionesPaginadas.map((a) => {
                const esActiva = a.id === alineacionActivaId;
                const titularesCount = a.jugadores.filter((j) => j.rolConvocatoria === 'titular').length;
                const suplentesCount = a.jugadores.filter((j) => j.rolConvocatoria === 'suplente').length;
                const ocupada = fijandoId === a.id || eliminandoId === a.id;

                return (
                  <div
                    key={a.id}
                    className={`kancha-alineacion-item${esActiva ? ' activa' : ''}`}
                  >
                    <div className="kancha-alineacion-item__datos">
                      <div className="kancha-alineacion-item__top">
                        <strong className="kancha-titulo-equipo">
                          {a.esPrincipal && <span className="kancha-tactica-chip__estrella">★ </span>}
                          {a.nombre}
                        </strong>
                        <span className="kancha-badge base">{a.esquema}</span>
                        <span className="kancha-badge">{a.categoriaNombre.toUpperCase()}</span>
                        {esActiva && <span className="kancha-badge ok">EN PIZARRA</span>}
                      </div>
                      <small className="suave">
                        {titularesCount} titulares · {suplentesCount} suplentes
                        {a.notas ? ` · ${a.notas}` : ''}
                      </small>
                    </div>

                    <div className="kancha-alineacion-item__acciones">
                      <button
                        type="button"
                        onClick={() => cargarAlineacion(a)}
                        className="kancha-btn-inline"
                        disabled={ocupada}
                      >
                        {esActiva ? 'Activa' : 'Cargar'}
                      </button>
                      {puedeGestionar && !a.esPrincipal && (
                        <button
                          type="button"
                          onClick={() => manejarFijarPrincipal(a.id)}
                          className="kancha-btn-inline"
                          disabled={ocupada}
                        >
                          {fijandoId === a.id ? '…' : '★ Principal'}
                        </button>
                      )}
                      {puedeGestionar && (
                        <button
                          type="button"
                          onClick={() => manejarEliminar(a.id)}
                          className="kancha-btn-icono peligro"
                          title={`Eliminar ${a.nombre}`}
                          aria-label={`Eliminar ${a.nombre}`}
                          disabled={ocupada}
                        >
                          {eliminandoId === a.id ? '…' : <IconoEliminar />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {alineaciones.length > 10 && (
              <PaginacionTabla
                totalItems={alineaciones.length}
                paginaActual={paginaAlineacionesSegura}
                porPagina={10}
                alCambiarPagina={setPaginaAlineaciones}
              />
            )}
          </>
        )}

        <div className="kancha-modal-pie">
          <button
            type="button"
            onClick={() => setModalSelectorAbierto(false)}
            className="boton boton-secundario boton-chico"
          >
            Cerrar
          </button>
          {puedeGestionar && (
            <BotonDeportivo
              type="button"
              onClick={abrirModalNueva}
              cargando={false}
              texto="+ Nueva alineación"
              className="boton boton-chico"
            />
          )}
        </div>
      </ModalKancha>

      {/* MODAL 2: FORMULARIO CREAR / CONFIGURAR ALINEACIÓN (2 COLUMNAS) */}
      <ModalKancha
        abierto={modalAbierto}
        alCerrar={cerrarModal}
        etiqueta="PIZARRA TÁCTICA"
        titulo={modoModal === 'crear' ? 'Nueva Alineación' : `Configurar: ${nombre}`}
        ariaLabel={modoModal === 'crear' ? 'Nueva alineación' : 'Configurar alineación'}
        ancho="ancha"
        deshabilitarCerrar={guardando}
      >
        <form onSubmit={manejarEnviarModal} className="formulario" noValidate>
          <div className="par">
            <label>
              Nombre *
              <input
                type="text"
                value={modalNombre}
                onChange={(e) => setModalNombre(e.target.value)}
                placeholder="Ej: 11 Inicial Jornada 1"
                maxLength={80}
                autoFocus
              />
            </label>

            <label>
              Categoría / Equipo
              <SelectorPersonalizado
                ariaLabel="Categoría o equipo"
                valor={modalCategoriaId}
                alCambiar={setModalCategoriaId}
                opciones={categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
              />
            </label>
          </div>

          <div className="par">
            <label>
              Formación / Esquema
              <SelectorPersonalizado
                ariaLabel="Formación o esquema"
                valor={modalEsquema}
                alCambiar={setModalEsquema}
                opciones={esquemas.map((e) => ({
                  valor: e.nombre,
                  etiqueta: `${e.nombre} (${e.slots.length})`,
                }))}
              />
            </label>

            <label>
              Notas tácticas
              <input
                type="text"
                value={modalNotas}
                onChange={(e) => setModalNotas(e.target.value)}
                placeholder="Ej: Presión alta 15 min"
                maxLength={300}
              />
            </label>
          </div>

          <label className="kancha-check-compacto">
            <input
              type="checkbox"
              checked={modalPrincipal}
              onChange={(e) => setModalPrincipal(e.target.checked)}
            />
            <span>Mostrar esta alineación como principal en la cancha de Inicio</span>
          </label>

          <div className="kancha-modal-pie">
            <button
              type="button"
              onClick={cerrarModal}
              className="boton boton-secundario boton-chico"
              disabled={guardando}
            >
              Cancelar
            </button>
            <BotonDeportivo
              type="submit"
              cargando={guardando}
              texto={modoModal === 'crear' ? '+ Crear alineación' : 'Aplicar y guardar'}
              textoCargando="Guardando"
              className="boton boton-chico"
            />
          </div>
        </form>
      </ModalKancha>
    </div>
  );
}
