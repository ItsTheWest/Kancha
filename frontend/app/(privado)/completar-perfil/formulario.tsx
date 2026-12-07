'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { completarPerfilAction } from '../../acciones/auth';
import {
  diasEnMes,
  generarOpcionesAnios,
  generarOpcionesDias,
  OPCIONES_DOCUMENTO,
  OPCIONES_MESES,
  OPCIONES_TELEFONO,
  soloDigitos,
} from '../../../lib/datos-personales';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import {
  SelectorPersonalizado,
  type OpcionSelector,
} from '../../componentes/ui/selector-personalizado';
import { SelectorDeporte } from '../../componentes/acceso/selector-deporte';
import { SelectorRol } from '../../componentes/acceso/selector-rol';
import { resumirErroresFormulario, useToast } from '../../componentes/ui/toast-deportivo';

export function FormularioCompletarPerfil() {
  const [estado, accion, pendiente] = useActionState(completarPerfilAction, undefined);
  const { mostrarToast } = useToast();
  const ultimoEstadoRef = useRef(estado);

  useEffect(() => {
    if (!estado || estado === ultimoEstadoRef.current) return;
    ultimoEstadoRef.current = estado;

    if (estado.error) {
      mostrarToast({
        titulo: 'ERROR AL GUARDAR PERFIL',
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
  const [deporte, setDeporte] = useState(estado?.campos?.deporte ?? '');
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
      <div className="campo-grupo">
        <span className="campo-etiqueta">Tipo de usuario</span>
        <SelectorRol
          name="rol"
          ariaLabel="Tipo de usuario en la plataforma"
          valor={rol}
          alCambiar={setRol}
          conError={Boolean(estado?.errores?.rol)}
        />
        {estado?.errores?.rol && (
          <span className="error-campo" role="alert">{estado.errores.rol}</span>
        )}
      </div>

      {rol === 'jugador' && (
        <div className="campo-grupo">
          <span className="campo-etiqueta">Deporte principal</span>
          <SelectorDeporte
            name="deporte"
            ariaLabel="Selecciona tu deporte principal"
            valor={deporte}
            alCambiar={setDeporte}
            conError={Boolean(estado?.errores?.deporte)}
          />
          {estado?.errores?.deporte && (
            <span className="error-campo" role="alert">{estado.errores.deporte}</span>
          )}
        </div>
      )}

      <div className="campo-grupo">
        <span className="campo-etiqueta">Documento de Identidad (opcional)</span>
        <div className="grupo-documento">
          <SelectorPersonalizado
            name="tipoDocumento"
            ariaLabel="Tipo de documento"
            opciones={OPCIONES_DOCUMENTO}
            valor={tipoDocumento}
            alCambiar={setTipoDocumento}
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
        <small>Opcional ahora; te la pediremos junto a las fotos al verificar tu identidad.</small>
        {estado?.errores?.cedula && (
          <span className="error-campo" role="alert">{estado.errores.cedula}</span>
        )}
      </div>

      <div className="campo-grupo">
        <span className="campo-etiqueta">Fecha de nacimiento</span>
        <input type="hidden" name="fechaNacimiento" value={fechaIso} />
        <div className="grupo-fecha-3">
          <SelectorPersonalizado
            name="diaNacimiento"
            ariaLabel="Día de nacimiento"
            placeholder="Día"
            opciones={opcionesDias}
            valor={dia}
            alCambiar={setDia}
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
          <SelectorPersonalizado
            name="mesNacimiento"
            ariaLabel="Mes de nacimiento"
            placeholder="Mes"
            opciones={OPCIONES_MESES}
            valor={mes}
            alCambiar={alCambiarMes}
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
          <SelectorPersonalizado
            name="anioNacimiento"
            ariaLabel="Año de nacimiento"
            placeholder="Año"
            opciones={opcionesAnios}
            valor={anio}
            alCambiar={alCambiarAnio}
            conError={Boolean(estado?.errores?.fechaNacimiento)}
            compacto
          />
        </div>
        <small>Se usa para tu carnet y para saber si necesitas un representante legal.</small>
        {estado?.errores?.fechaNacimiento && (
          <span className="error-campo" role="alert">{estado.errores.fechaNacimiento}</span>
        )}
      </div>

      <div className="campo-grupo">
        <span className="campo-etiqueta">Teléfono móvil (opcional)</span>
        <div className="grupo-telefono">
          <SelectorPersonalizado
            name="codigoTelefono"
            ariaLabel="Prefijo telefónico"
            opciones={OPCIONES_TELEFONO}
            valor={codigoTelefono}
            alCambiar={setCodigoTelefono}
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
      </div>

      <BotonDeportivo
        type="submit"
        className="boton"
        texto="Completar perfil y continuar"
        textoCargando="Guardando"
        cargando={pendiente}
      />
    </form>
  );
}
