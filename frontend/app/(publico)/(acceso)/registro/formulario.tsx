'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { registrarse } from '../../../acciones/auth';
import {
  diasEnMes,
  generarOpcionesAnios,
  generarOpcionesDias,
  OPCIONES_DOCUMENTO,
  OPCIONES_MESES,
  OPCIONES_TELEFONO,
  soloDigitos,
} from '../../../../lib/datos-personales';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { CampoPassword } from '../../../componentes/ui/campo-password';
import {
  SelectorPersonalizado,
  type OpcionSelector,
} from '../../../componentes/ui/selector-personalizado';
import { SelectorRol } from '../../../componentes/acceso/selector-rol';
import { resumirErroresFormulario, useToast } from '../../../componentes/ui/toast-deportivo';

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

  const opcionesAnios = useMemo<OpcionSelector[]>(() => generarOpcionesAnios(), []);

  const maxDias = diasEnMes(mes, anio);
  const opcionesDias = useMemo<OpcionSelector[]>(() => generarOpcionesDias(maxDias), [maxDias]);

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
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '');
            }}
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
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '');
            }}
            className={estado?.errores?.apellidos ? 'con-error' : undefined}
          />
          {estado?.errores?.apellidos && (
            <span className="error-campo" role="alert">{estado.errores.apellidos}</span>
          )}
        </label>
      </div>

      <div className="campo-grupo">
        <span className="etiqueta-campo">Tipo de usuario</span>
        <SelectorRol
          name="rol"
          valor={rol}
          alCambiar={setRol}
          ariaLabel="Tipo de usuario en la plataforma"
          conError={Boolean(estado?.errores?.rol)}
        />
        {estado?.errores?.rol && (
          <span className="error-campo" role="alert">{estado.errores.rol}</span>
        )}
      </div>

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
            onInput={(e) => {
              e.currentTarget.value = soloDigitos(e.currentTarget.value, 10);
            }}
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
            onInput={(e) => {
              e.currentTarget.value = soloDigitos(e.currentTarget.value, 7);
            }}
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
        textoCargando="Creando"
        cargando={pendiente}
      />
    </form>
  );
}
