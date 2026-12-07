'use client';

import { useActionState, useEffect, useRef } from 'react';
import {
  confirmarVerificacionAction,
  solicitarVerificacionAction,
} from '../../acciones/auth';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import { resumirErroresFormulario, useToast } from '../../componentes/ui/toast-deportivo';

export function FormularioVerificarCorreo({ correo }: { correo: string }) {
  const [estadoConf, accionConf, pendienteConf] = useActionState(
    confirmarVerificacionAction,
    undefined,
  );
  const [estadoSol, accionSol, pendienteSol] = useActionState(
    solicitarVerificacionAction,
    undefined,
  );
  const { mostrarToast } = useToast();
  const ultimaConfRef = useRef(estadoConf);
  const ultimaSolRef = useRef(estadoSol);

  useEffect(() => {
    if (!estadoConf || estadoConf === ultimaConfRef.current) return;
    ultimaConfRef.current = estadoConf;

    if (estadoConf.error) {
      mostrarToast({ titulo: 'CÓDIGO INVÁLIDO', mensaje: estadoConf.error, tipo: 'error' });
    } else if (estadoConf.errores) {
      const resumen = resumirErroresFormulario(estadoConf.errores);
      if (resumen) mostrarToast({ ...resumen, tipo: 'error' });
    }
  }, [estadoConf, mostrarToast]);

  useEffect(() => {
    if (!estadoSol || estadoSol === ultimaSolRef.current) return;
    ultimaSolRef.current = estadoSol;

    if (estadoSol.exito) {
      mostrarToast({ titulo: 'CÓDIGO ENVIADO', mensaje: estadoSol.exito, tipo: 'exito' });
    } else if (estadoSol.error) {
      mostrarToast({ titulo: 'NO SE PUDO REENVIAR', mensaje: estadoSol.error, tipo: 'error' });
    }
  }, [estadoSol, mostrarToast]);

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <form action={accionConf} className="formulario" noValidate>
        <input type="hidden" name="correo" value={correo} />

        <p style={{ fontSize: '0.88rem', color: 'var(--texto-suave)', margin: 0 }}>
          Te hemos enviado un código de 6 caracteres a <strong style={{ color: 'var(--texto)' }}>{correo}</strong>. Confírmalo para activar todas las funciones de tu cuenta.
        </p>

        <label>
          Código de verificación
          <input
            type="text"
            name="codigo"
            maxLength={6}
            placeholder="Ej: ABC123"
            autoComplete="one-time-code"
            style={{
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              textAlign: 'center',
              fontSize: '1.2rem',
              fontWeight: 700,
            }}
            defaultValue={estadoConf?.campos?.codigo}
            required
            className={estadoConf?.errores?.codigo ? 'con-error' : undefined}
          />
          {estadoConf?.errores?.codigo && (
            <span className="error-campo" role="alert">
              {estadoConf.errores.codigo}
            </span>
          )}
        </label>

        <BotonDeportivo
          className="boton"
          type="submit"
          texto="Confirmar correo"
          textoCargando="Verificando"
          cargando={pendienteConf}
        />
      </form>

      <form action={accionSol} style={{ textAlign: 'center' }}>
        <input type="hidden" name="correo" value={correo} />
        <button
          type="submit"
          disabled={pendienteSol}
          className="boton boton-secundario boton-chico"
          style={{ width: '100%' }}
        >
          {pendienteSol ? 'Reenviando…' : '¿No recibiste el código? Reenviar'}
        </button>
      </form>
    </div>
  );
}
