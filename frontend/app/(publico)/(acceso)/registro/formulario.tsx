'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { registrarse } from '../../../acciones/auth';
import { PREFIJOS_TELEFONO } from '../../../../lib/datos-personales';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import { CampoPassword } from '../../../componentes/campo-password';
import {
  SelectorPersonalizado,
  type OpcionSelector,
} from '../../../componentes/selector-personalizado';
import { resumirErroresFormulario, useToast } from '../../../componentes/toast-deportivo';

const OPCIONES_ROL: OpcionSelector[] = [
  { valor: 'jugador', etiqueta: 'Jugador', detalle: 'Atleta' },
  { valor: 'propietario', etiqueta: 'Propietario', detalle: 'Club' },
];

const OPCIONES_DOCUMENTO: OpcionSelector[] = [
  { valor: 'V', etiqueta: 'V' },
  { valor: 'E', etiqueta: 'E' },
  { valor: 'J', etiqueta: 'J' },
  { valor: 'G', etiqueta: 'G' },
  { valor: 'C', etiqueta: 'C' },
];

const OPCIONES_TELEFONO: OpcionSelector[] = PREFIJOS_TELEFONO.map((p) => ({
  valor: p,
  etiqueta: p,
}));

const OPCIONES_MESES: OpcionSelector[] = [
  { valor: '01', etiqueta: 'Enero' },
  { valor: '02', etiqueta: 'Febrero' },
  { valor: '03', etiqueta: 'Marzo' },
  { valor: '04', etiqueta: 'Abril' },
  { valor: '05', etiqueta: 'Mayo' },
  { valor: '06', etiqueta: 'Junio' },
  { valor: '07', etiqueta: 'Julio' },
  { valor: '08', etiqueta: 'Agosto' },
  { valor: '09', etiqueta: 'Septiembre' },
  { valor: '10', etiqueta: 'Octubre' },
  { valor: '11', etiqueta: 'Noviembre' },
  { valor: '12', etiqueta: 'Diciembre' },
];

function diasEnMes(mes: string, anio: string): number {
  const m = Number(mes);
  const y = Number(anio);
  if (!m) return 31;
  if (!y) return new Date(2024, m, 0).getDate();
  return new Date(y, m, 0).getDate();
}

export function FormularioRegistro() {
  const [estado, accion, pendiente] = useActionState(registrarse, undefined);
  const { mostrarToast } = useToast();
  const ultimoEstadoRef = useRef(estado);

  useEffect(() => {
    if (!estado || estado === ultimoEstadoRef.current) return;
    ultimoEstadoRef.current = estado;

    if (estado.error) {
      mostrarToast({
        titulo: 'ERROR DE REGISTRO',
        mensaje: estado.error,
        tipo: 'error',
      });
    } else if (estado.errores) {
      const resumen = resumirErroresFormulario(estado.errores);
      if (resumen) {
        mostrarToast({ ...resumen, tipo: 'error' });
      }
    }
  }, [estado, mostrarToast]);

  const [rol, setRol] = useState(estado?.campos?.rol ?? 'jugador');
  const [tipoDocumento, setTipoDocumento] = useState(estado?.campos?.tipoDocumento ?? 'V');
  const [codigoTelefono, setCodigoTelefono] = useState(estado?.campos?.codigoTelefono ?? '0412');

  const [dia, setDia] = useState(estado?.campos?.diaNacimiento ?? '');
  const [mes, setMes] = useState(estado?.campos?.mesNacimiento ?? '');
  const [anio, setAnio] = useState(estado?.campos?.anioNacimiento ?? '');

  const opcionesAnios = useMemo<OpcionSelector[]>(() => {
    const actual = new Date().getFullYear();
    const lista: OpcionSelector[] = [];
    for (let y = actual - 3; y >= 1920; y--) {
      const s = String(y);
      lista.push({ valor: s, etiqueta: s });
    }
    return lista;
  }, []);

  const maxDias = diasEnMes(mes, anio);
  const opcionesDias = useMemo<OpcionSelector[]>(() => {
    const lista: OpcionSelector[] = [];
    for (let d = 1; d <= maxDias; d++) {
      const s = String(d).padStart(2, '0');
      lista.push({ valor: s, etiqueta: s });
    }
    return lista;
  }, [maxDias]);

  function alCambiarMes(nuevoMes: string) {
    setMes(nuevoMes);
    const limite = diasEnMes(nuevoMes, anio);
    if (dia && Number(dia) > limite) {
      setDia(String(limite).padStart(2, '0'));
    }
  }

  function alCambiarAnio(nuevoAnio: string) {
    setAnio(nuevoAnio);
    const limite = diasEnMes(mes, nuevoAnio);
    if (dia && Number(dia) > limite) {
      setDia(String(limite).padStart(2, '0'));
    }
  }

  const fechaIso = anio && mes && dia ? `${anio}-${mes}-${dia}` : '';

  return (
    <form action={accion} className="formulario" noValidate>
      <div className="par">
        <label>
          Nombres
          <input
            type="text"
            name="nombres"
            autoComplete="given-name"
            defaultValue={estado?.campos?.nombres}
            maxLength={100}
            required
            className={estado?.errores?.nombres ? 'con-error' : undefined}
          />
          {estado?.errores?.nombres && (
            <span className="error-campo" role="alert">{estado.errores.nombres}</span>
          )}
        </label>
        <label>
          Apellidos
          <input
            type="text"
            name="apellidos"
            autoComplete="family-name"
            defaultValue={estado?.campos?.apellidos}
            maxLength={100}
            required
            className={estado?.errores?.apellidos ? 'con-error' : undefined}
          />
          {estado?.errores?.apellidos && (
            <span className="error-campo" role="alert">{estado.errores.apellidos}</span>
          )}
        </label>
      </div>

      <label>
        Rol en la plataforma
        <SelectorPersonalizado
          name="rol"
          opciones={OPCIONES_ROL}
          valor={rol}
          alCambiar={setRol}
          ariaLabel="Rol en la plataforma"
          conError={Boolean(estado?.errores?.rol)}
        />
        {estado?.errores?.rol && (
          <span className="error-campo" role="alert">{estado.errores.rol}</span>
        )}
      </label>

      <label>
        Documento de Identidad (Cédula / RIF) (opcional)
        <div className="grupo-documento">
          <SelectorPersonalizado
            name="tipoDocumento"
            opciones={OPCIONES_DOCUMENTO}
            valor={tipoDocumento}
            alCambiar={setTipoDocumento}
            ariaLabel="Tipo de documento"
            compacto
          />
          <input
            type="text"
            name="numeroDocumento"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={10}
            placeholder="12345678"
            defaultValue={estado?.campos?.numeroDocumento}
            className={estado?.errores?.cedula ? 'con-error' : undefined}
          />
        </div>
        <small>Opcional en el registro; te la pediremos junto a las fotos al verificar tu cuenta.</small>
        {estado?.errores?.cedula && (
          <span className="error-campo" role="alert">{estado.errores.cedula}</span>
        )}
      </label>

      <div className="campo-grupo">
        <span className="etiqueta-campo">Fecha de nacimiento</span>
        <input type="hidden" name="fechaNacimiento" value={fechaIso} />
        <input type="hidden" name="diaNacimiento" value={dia} />
        <input type="hidden" name="mesNacimiento" value={mes} />
        <input type="hidden" name="anioNacimiento" value={anio} />
        <div className="grupo-fecha-3">
          <SelectorPersonalizado
            opciones={opcionesDias}
            valor={dia}
            alCambiar={setDia}
            placeholder="Día"
            ariaLabel="Día de nacimiento"
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
          <SelectorPersonalizado
            opciones={OPCIONES_MESES}
            valor={mes}
            alCambiar={alCambiarMes}
            placeholder="Mes"
            ariaLabel="Mes de nacimiento"
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
          <SelectorPersonalizado
            opciones={opcionesAnios}
            valor={anio}
            alCambiar={alCambiarAnio}
            placeholder="Año"
            ariaLabel="Año de nacimiento"
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
        </div>
        <small className="ayuda-campo">Se usa para tu carnet y para saber si necesitas un representante legal.</small>
        {estado?.errores?.fechaNacimiento && (
          <span className="error-campo" role="alert">{estado.errores.fechaNacimiento}</span>
        )}
      </div>

      <label>
        Teléfono móvil (opcional)
        <div className="grupo-telefono">
          <SelectorPersonalizado
            name="codigoTelefono"
            opciones={OPCIONES_TELEFONO}
            valor={codigoTelefono}
            alCambiar={setCodigoTelefono}
            ariaLabel="Prefijo de teléfono"
            compacto
          />
          <input
            type="text"
            name="numeroTelefono"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={7}
            placeholder="1234567"
            defaultValue={estado?.campos?.numeroTelefono}
            className={estado?.errores?.telefono ? 'con-error' : undefined}
          />
        </div>
        <small>Selecciona el prefijo e ingresa los 7 dígitos restantes.</small>
        {estado?.errores?.telefono && (
          <span className="error-campo" role="alert">{estado.errores.telefono}</span>
        )}
      </label>

      <label>
        Correo electrónico
        <input
          type="email"
          name="correo"
          autoComplete="email"
          defaultValue={estado?.campos?.correo}
          required
          className={estado?.errores?.correo ? 'con-error' : undefined}
        />
        {estado?.errores?.correo && (
          <span className="error-campo" role="alert">{estado.errores.correo}</span>
        )}
      </label>

      <CampoPassword
        label="Contraseña"
        name="contrasena"
        autoComplete="new-password"
        minLength={8}
        small="Al menos 8 caracteres."
        error={estado?.errores?.contrasena}
      />

      <BotonDeportivo
        texto="Crear cuenta"
        textoCargando="Creando tu ficha…"
        cargando={pendiente}
      />
    </form>
  );
}
