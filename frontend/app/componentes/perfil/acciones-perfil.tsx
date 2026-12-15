'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Perfil } from '../../../lib/api';
import { IconoVerificacion } from '../deporte/iconos-deporte';
import { ModalEditarPerfil } from './modal-editar-perfil';

export function AccionesPerfil({ usuario }: { usuario: Perfil }) {
  const [editando, setEditando] = useState(false);
  const verificado = usuario.estadoVerificacion === 'verificado';

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setEditando(true)}
        className="boton boton-secundario boton-chico"
      >
        Editar mis datos
      </button>
      {!verificado && (
        <Link href="/perfil/verificacion" className="boton boton-chico no-underline">
          <span className="inline-flex items-center gap-1.5">
            <IconoVerificacion width={15} height={15} />
            <span>Verificar identidad</span>
          </span>
        </Link>
      )}
      <ModalEditarPerfil
        key={usuario.id + usuario.nombres + usuario.apellidos + usuario.telefono + usuario.fechaNacimiento}
        usuario={usuario}
        abierto={editando}
        alCerrar={() => setEditando(false)}
      />
    </div>
  );
}
