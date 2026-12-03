'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import {
  restablecerPasswordAction,
  validarCodigoRecuperacionAction,
} from '../../../../acciones/auth';
import { BotonDeportivo } from '../../../../componentes/boton-deportivo';
import { CampoPassword } from '../../../../componentes/campo-password';
import { resumirErroresFormulario, useToast } from '../../../../componentes/toast-deportivo';

export function FormularioConfirmarRecuperacion({ correoInicial }: { correoInicial: string }) {
  const [estadoValidar, accionValidar, pendienteValidar] = useActionState(
    validarCodigoRecuperacionAction,
    undefined,
  );
  const [estadoRestablecer, accionRestablecer, pendienteRestablecer] = useActionState(
    restablecerPasswordAction,
    undefined,
  );
  const { mostrarToast } = useToast();
  const ultimoValidarRef = useRef(estadoValidar);
  const ultimoRestablecerRef = useRef(estadoRestablecer);

  const [codigoIngresado, setCodigoIngresado] = useState('');
  const [paso, setPaso] = useState<1 | 2>(1);

  useEffect(() => {
    if (!estadoValidar || estadoValidar === ultimoValidarRef.current) return;
    ultimoValidarRef.current = estadoValidar;

    if (estadoValidar.exito === 'codigo_valido') {
      setPaso(2);
      if (estadoValidar.campos?.codigo) {
        setCodigoIngresado(estadoValidar.campos.codigo);
      }
      mostrarToast({
        titulo: 'CÓDIGO VALIDADO',
        mensaje: 'Ahora define tu nueva contraseña.',
        tipo: 'exito',
      });
    } else if (estadoValidar.error) {
      mostrarToast({ mensaje: estadoValidar.error, tipo: 'error' });
    } else if (estadoValidar.errores) {
      const resumen = resumirErroresFormulario(estadoValidar.errores);
      if (resumen) mostrarToast({ ...resumen, tipo: 'error' });
    }
  }, [estadoValidar, mostrarToast]);

  useEffect(() => {
    if (!estadoRestablecer || estadoRestablecer === ultimoRestablecerRef.current) return;
    ultimoRestablecerRef.current = estadoRestablecer;

    if (estadoRestablecer.error) {
      mostrarToast({ mensaje: estadoRestablecer.error, tipo: 'error' });
    } else if (estadoRestablecer.errores) {
      const resumen = resumirErroresFormulario(estadoRestablecer.errores);
      if (resumen) mostrarToast({ ...resumen, tipo: 'error' });
    }
  }, [estadoRestablecer, mostrarToast]);

  return (
    <div>
      <div className="pasos-recuperacion" aria-label="Progreso de recuperación">
        <div className="paso-item completado">
          <span />
          1. Correo
        </div>
        <div className={`paso-item ${paso === 1 ? 'activo' : 'completado'}`}>
          <span />
          2. Código
        </div>
        <div className={`paso-item ${paso === 2 ? 'activo' : ''}`}>
          <span />
          3. Nueva clave
        </div>
      </div>

      <h1>{paso === 1 ? 'Verifica tu código' : 'Nueva contraseña'}</h1>
      <p className="sub">
        {paso === 1
          ? `Enviamos un código de 6 caracteres a ${correoInicial}.`
          : 'Crea una nueva contraseña segura de al menos 8 caracteres.'}
      </p>

      {paso === 1 ? (
        <form action={accionValidar} className="formulario" noValidate>
          <input type="hidden" name="correo" value={correoInicial} />

          <label>
            Código de 6 caracteres
            <input
              type="text"
              name="codigo"
              maxLength={6}
              placeholder="936WG4"
              autoComplete="one-time-code"
              style={{
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                textAlign: 'center',
                fontSize: '1.25rem',
                fontWeight: 700,
              }}
              defaultValue={estadoValidar?.campos?.codigo || codigoIngresado}
              required
              className={estadoValidar?.errores?.codigo ? 'con-error' : undefined}
            />
            {estadoValidar?.errores?.codigo && (
              <span className="error-campo" role="alert">{estadoValidar.errores.codigo}</span>
            )}
          </label>

          <BotonDeportivo
            texto="Verificar código"
            textoCargando="Verificando código…"
            cargando={pendienteValidar}
          />

          <p className="pie" style={{ marginTop: '0.35rem' }}>
            <Link href="/recuperar-password">Solicitar o reenviar a otro correo</Link>
          </p>
        </form>
      ) : (
        <form action={accionRestablecer} className="formulario" noValidate>
          <input type="hidden" name="correo" value={correoInicial} />
          <input type="hidden" name="codigo" value={codigoIngresado} />

          <div
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '0.35rem',
              background: 'rgba(62, 207, 142, 0.1)',
              border: '1px solid rgba(62, 207, 142, 0.45)',
              color: '#3ecf8e',
              fontSize: '0.84rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>Código <strong>{codigoIngresado}</strong> validado</span>
            <button
              type="button"
              onClick={() => setPaso(1)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--texto-suave)',
                textDecoration: 'underline',
                cursor: 'pointer',
                fontSize: '0.78rem',
              }}
            >
              Cambiar
            </button>
          </div>

          <CampoPassword
            label="Nueva contraseña"
            name="nuevaContrasena"
            autoComplete="new-password"
            minLength={8}
            small="Al menos 8 caracteres."
            error={estadoRestablecer?.errores?.nuevaContrasena}
          />

          <CampoPassword
            label="Confirmar nueva contraseña"
            name="confirmacion"
            autoComplete="new-password"
            minLength={8}
            error={estadoRestablecer?.errores?.confirmacion}
          />

          <BotonDeportivo
            texto="Restablecer contraseña"
            textoCargando="Guardando nueva clave…"
            cargando={pendienteRestablecer}
          />
        </form>
      )}
    </div>
  );
}
