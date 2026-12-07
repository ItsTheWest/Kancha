'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Perfil } from '../../../lib/api';
import { OPCIONES_TELEFONO, PREFIJOS_TELEFONO } from '../../../lib/datos-personales';
import { actualizarDatosPerfil } from '../../acciones/perfil';
import { ModalKancha } from '../ui/modal-kancha';
import { SelectorFecha } from '../ui/selector-fecha';
import { SelectorPersonalizado } from '../ui/selector-personalizado';
import { useToast } from '../ui/toast-deportivo';

interface Props {
  usuario: Perfil;
  abierto: boolean;
  alCerrar: () => void;
}

function separarTelefono(telefono: string | null) {
  const digitos = (telefono ?? '').replace(/[^0-9]/g, '');
  const prefijo = PREFIJOS_TELEFONO.find((p) => digitos.startsWith(p));
  return prefijo
    ? { prefijo: prefijo as string, numero: digitos.slice(4, 11) }
    : { prefijo: PREFIJOS_TELEFONO[0] as string, numero: '' };
}

export function ModalEditarPerfil({ usuario, abierto, alCerrar }: Props) {
  const router = useRouter();
  const { mostrarToast } = useToast();
  const tel = separarTelefono(usuario.telefono);
  const [nombres, setNombres] = useState(usuario.nombres);
  const [apellidos, setApellidos] = useState(usuario.apellidos);
  const [prefijo, setPrefijo] = useState(tel.prefijo);
  const [numero, setNumero] = useState(tel.numero);
  const [fecha, setFecha] = useState(usuario.fechaNacimiento?.slice(0, 10) ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fechaBloqueada = usuario.estadoVerificacion === 'verificado';

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombres.trim() || !apellidos.trim()) {
      setError('Nombres y apellidos son obligatorios.');
      return;
    }
    if (numero && numero.length !== 7) {
      setError('El teléfono debe tener 7 dígitos después del prefijo.');
      return;
    }

    setGuardando(true);
    try {
      const res = await actualizarDatosPerfil({
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        ...(numero ? { telefono: `${prefijo}${numero}` } : {}),
        ...(fecha && !fechaBloqueada ? { fechaNacimiento: fecha } : {}),
      });
      if (!res.ok) {
        setError(res.error ?? 'No pudimos guardar los cambios.');
        return;
      }
      mostrarToast({ tipo: 'exito', titulo: 'PERFIL ACTUALIZADO', mensaje: 'Tus datos se guardaron.' });
      alCerrar();
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={abierto}
      alCerrar={alCerrar}
      etiqueta="IDENTIDAD DEPORTIVA"
      titulo="Editar mis datos"
      ariaLabel="Editar perfil"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={guardar} className="formulario" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Nombres *
            <input type="text" value={nombres} onChange={(e) => setNombres(e.target.value)} />
          </label>
          <label>
            Apellidos *
            <input type="text" value={apellidos} onChange={(e) => setApellidos(e.target.value)} />
          </label>
        </div>

        <div>
          <span className="text-[0.8rem] font-semibold">Teléfono</span>
          <div className="mt-1 flex gap-1.5">
            <div className="w-[92px] shrink-0">
              <SelectorPersonalizado
                ariaLabel="Prefijo telefónico"
                valor={prefijo}
                alCambiar={setPrefijo}
                opciones={OPCIONES_TELEFONO}
                compacto
              />
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={7}
              placeholder="1234567"
              value={numero}
              onChange={(e) => setNumero(e.target.value.replace(/[^0-9]/g, ''))}
              className="min-w-0 flex-1"
            />
          </div>
        </div>

        <div>
          <span className="text-[0.8rem] font-semibold">Fecha de nacimiento</span>
          <div className="mt-1">
            <SelectorFecha valor={fecha} alCambiar={setFecha} deshabilitado={fechaBloqueada} />
          </div>
          {fechaBloqueada && (
            <small className="suave mt-1 block text-xs">
              Con la identidad verificada la fecha queda certificada y no se puede cambiar.
            </small>
          )}
        </div>

        {error && (
          <span className="error-campo" role="alert">
            {error}
          </span>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={alCerrar} className="boton boton-secundario boton-chico" disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="boton boton-chico" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </ModalKancha>
  );
}
