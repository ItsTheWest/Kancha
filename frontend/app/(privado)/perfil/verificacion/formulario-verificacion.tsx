'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { DetallePerfilCompleto } from '../../../../lib/api';
import {
  MAYORIA_DE_EDAD,
  OPCIONES_DOCUMENTO,
  OPCIONES_TELEFONO,
  PREFIJOS_TELEFONO,
  calcularEdad,
  formatearCedula,
  formatearFecha,
  formatearTelefono,
} from '../../../../lib/datos-personales';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { SubidorDocumento } from '../../../componentes/ui/subidor-documento';
import { IconoCheck } from '../../../componentes/deporte/iconos-deporte';
import { ModalEditarPerfil } from '../../../componentes/perfil/modal-editar-perfil';
import { verificarIdentidadAdulto, verificarIdentidadMenor } from '../../../acciones/perfil';

interface Props {
  perfilCompleto: DetallePerfilCompleto | null;
}

const estiloEtiqueta = { fontSize: '0.8rem', fontWeight: 600 } as const;

// Separa 04121234567 en prefijo y número para precargar el teléfono del representante.
function separarTelefono(telefono: string | undefined) {
  const digitos = (telefono ?? '').replace(/[^0-9]/g, '');
  const prefijo = PREFIJOS_TELEFONO.find((p) => digitos.startsWith(p));
  return prefijo
    ? { prefijo, numero: digitos.slice(4, 11) }
    : { prefijo: PREFIJOS_TELEFONO[0] as string, numero: '' };
}

export function FormularioVerificacion({ perfilCompleto }: Props) {
  const router = useRouter();
  const usuario = perfilCompleto?.usuario;
  const representante = perfilCompleto?.representante;
  const estaVerificado = usuario?.estadoVerificacion === 'verificado';

  // El flujo depende de la edad registrada: adultos verifican con su cédula,
  // menores mediante su representante legal.
  const edad = usuario?.fechaNacimiento ? calcularEdad(usuario.fechaNacimiento) : null;
  const esMenor = edad !== null && edad < MAYORIA_DE_EDAD;
  const datosBasicosCompletos = Boolean(usuario?.fechaNacimiento);

  // Cédula del atleta (puede venir precargada del registro o ingresarse aquí)
  const letraInicial = usuario?.cedula?.charAt(0).toUpperCase();
  const [tipoDoc, setTipoDoc] = useState<'V' | 'E' | 'J' | 'G' | 'C'>(
    letraInicial === 'E' || letraInicial === 'J' || letraInicial === 'G' || letraInicial === 'C'
      ? letraInicial
      : 'V',
  );
  const [numDoc, setNumDoc] = useState(usuario?.cedula?.replace(/^[VEJGCvejgc]/, '') || '');
  // Si la cédula ya está en el usuario no se vuelve a pedir: se reutiliza la registrada.
  const tieneCedulaRegistrada = Boolean(usuario?.cedula);

  // Formulario Adulto
  const [cedulaFrontalUrl, setCedulaFrontalUrl] = useState('');
  const [cedulaTraseraUrl, setCedulaTraseraUrl] = useState('');

  // Formulario Menor
  const telefonoInicial = separarTelefono(representante?.telefono);
  const [docMenorUrl, setDocMenorUrl] = useState(representante?.documentoMenorUrl || '');
  const [repNombres, setRepNombres] = useState(representante?.nombres || '');
  const [repApellidos, setRepApellidos] = useState(representante?.apellidos || '');
  const [repCedulaPrefijo, setRepCedulaPrefijo] = useState<'V' | 'E'>(
    representante?.cedula?.toUpperCase().startsWith('E') ? 'E' : 'V',
  );
  const [repCedulaNumero, setRepCedulaNumero] = useState(
    representante?.cedula?.replace(/^[VEJGCvejgc]/, '') || '',
  );
  const [repTelPrefijo, setRepTelPrefijo] = useState<string>(telefonoInicial.prefijo);
  const [repTelNumero, setRepTelNumero] = useState(telefonoInicial.numero);
  const [repFrontalUrl, setRepFrontalUrl] = useState(
    representante?.documentoRepresentanteFrontalUrl || '',
  );
  const [repTraseraUrl, setRepTraseraUrl] = useState(
    representante?.documentoRepresentanteTraseroUrl || '',
  );

  const [editando, setEditando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(estaVerificado);

  async function ejecutarVerificacionAdulto(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (numDoc.length < 6 || numDoc.length > 10) {
      setError('Ingresa tu número de cédula (entre 6 y 10 dígitos numéricos).');
      return;
    }

    if (!cedulaFrontalUrl || !cedulaTraseraUrl) {
      setError('Debes cargar ambas fotos de tu cédula (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      const res = await verificarIdentidadAdulto({
        cedula: `${tipoDoc}${numDoc}`,
        documentoFrontalUrl: cedulaFrontalUrl,
        documentoTraseroUrl: cedulaTraseraUrl,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la cédula.');
      } else {
        setExito(true);
        router.refresh();
      }
    } catch {
      setError('Ocurrió un error inesperado al procesar la verificación.');
    } finally {
      setProcesando(false);
    }
  }

  async function ejecutarVerificacionMenor(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (numDoc.length > 0 && (numDoc.length < 6 || numDoc.length > 10)) {
      setError('Si ingresas la cédula del atleta, debe tener entre 6 y 10 dígitos.');
      return;
    }
    if (!docMenorUrl) {
      setError('Debes adjuntar la Partida de Nacimiento o Cédula Escolar del menor.');
      return;
    }
    if (!repNombres.trim() || !repApellidos.trim()) {
      setError('Indica los nombres y apellidos completos del representante legal.');
      return;
    }
    if (repCedulaNumero.length < 6) {
      setError('Indica el número de cédula del representante legal (mínimo 6 dígitos).');
      return;
    }
    if (repTelNumero.length !== 7) {
      setError('El teléfono del representante debe tener 7 dígitos después del prefijo.');
      return;
    }
    if (!repFrontalUrl || !repTraseraUrl) {
      setError('Debes cargar ambas fotos de la cédula del representante (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      const res = await verificarIdentidadMenor({
        cedula: numDoc ? `${tipoDoc}${numDoc}` : undefined,
        documentoMenorUrl: docMenorUrl,
        representanteNombres: repNombres.trim(),
        representanteApellidos: repApellidos.trim(),
        representanteCedula: `${repCedulaPrefijo}${repCedulaNumero}`,
        representanteTelefono: `${repTelPrefijo}${repTelNumero}`,
        documentoRepresentanteFrontalUrl: repFrontalUrl,
        documentoRepresentanteTraseroUrl: repTraseraUrl,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la identidad.');
      } else {
        setExito(true);
        router.refresh();
      }
    } catch {
      setError('Ocurrió un error inesperado al procesar la verificación.');
    } finally {
      setProcesando(false);
    }
  }

  // Vista cuando ya está verificado
  if (exito || estaVerificado) {
    return (
      <div
        className="tarjeta"
        style={{
          width: '100%',
          maxWidth: '650px',
          padding: '2rem',
          backgroundColor: 'var(--superficie)',
          border: '1px solid var(--borde)',
          borderRadius: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '1.25rem',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'rgba(16, 185, 129, 0.15)',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <IconoCheck width={28} height={28} />
        </div>

        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
            ¡Identidad Deportiva Verificada!
          </h2>
          <p className="suave" style={{ fontSize: '0.95rem', margin: 0 }}>
            El perfil de <strong>{usuario?.nombres} {usuario?.apellidos}</strong> ha sido
            certificado por el sistema.
          </p>
        </div>

        <div
          style={{
            width: '100%',
            backgroundColor: 'var(--fondo)',
            borderRadius: 0,
            padding: '1.25rem',
            border: '1px solid var(--borde)',
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Tipo de Certificación:</span>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                padding: '0.2rem 0.6rem',
                borderRadius: 0,
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                color: '#10b981',
              }}
            >
              {usuario?.esMenor ? 'Menor con Representante Legal' : 'Cédula Oficial Directa'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Documento del Atleta:</span>
            <span style={{ fontWeight: 600 }}>
              {formatearCedula(usuario?.cedula) || 'Menor sin cédula (Partida de nacimiento)'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Código Único Kancha:</span>
            <span style={{ fontWeight: 700, color: 'var(--primario)' }}>{usuario?.codigoPublico}</span>
          </div>

          {usuario?.esMenor && representante && (
            <div
              style={{
                marginTop: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px dashed var(--borde)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
              }}
            >
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--texto)' }}>
                Representante Legal:
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                {representante.nombres} {representante.apellidos} (
                {formatearCedula(representante.cedula)})
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                Teléfono: {formatearTelefono(representante.telefono)}
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
          <Link
            href="/perfil"
            className="boton boton-primario"
            style={{ flex: 1, textDecoration: 'none', textAlign: 'center' }}
          >
            Ver Carnet Digital QR
          </Link>
          <Link
            href="/"
            className="boton boton-secundario"
            style={{ flex: 1, textDecoration: 'none', textAlign: 'center' }}
          >
            Ir al Inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid w-full items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="kancha-panel flex flex-col gap-4">
        <div>
          <span className="kancha-panel__etiqueta">PASOS</span>
          <p className="suave" style={{ fontSize: '0.8rem', margin: 0 }}>
            {esMenor
              ? 'Eres menor de edad: tu representante legal debe avalar tu identidad con su cédula.'
              : tieneCedulaRegistrada
                ? 'Sube ambos lados de la cédula registrada en tu cuenta para validar tu identidad.'
                : 'Ingresa tu número de cédula y sube ambos lados del documento para validar tu identidad.'}
          </p>
        </div>


        <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs">
          {(esMenor
            ? ['Documento del atleta', 'Datos del representante', 'Cédula del representante']
            : tieneCedulaRegistrada
              ? ['Foto del frente', 'Foto del reverso']
              : ['Número de cédula', 'Foto del frente', 'Foto del reverso']
          ).map((paso, idx) => (
            <li key={paso} className="flex items-center gap-2 text-[var(--texto-suave)]">
              <span className="kancha-badge base">{idx + 1}</span>
              {paso}
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-1 gap-2 border-t border-[var(--borde)] pt-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="kancha-panel__etiqueta">DATOS REGISTRADOS</span>
            <button type="button" onClick={() => setEditando(true)} className="kancha-btn-inline">
              Editar
            </button>
          </div>
          <div>
            <span className="suave block text-xs">Nombre</span>
            <strong>{usuario?.nombres} {usuario?.apellidos}</strong>
          </div>
          <div>
            <span className="suave block text-xs">Cédula</span>
            <strong>{formatearCedula(usuario?.cedula) || 'Pendiente por ingresar'}</strong>
          </div>
          <div>
            <span className="suave block text-xs">Fecha de nacimiento</span>
            <strong>
              {usuario?.fechaNacimiento
                ? `${formatearFecha(usuario.fechaNacimiento)} (${edad} años)`
                : 'Sin registrar'}
            </strong>
          </div>
          <div>
            <span className="suave block text-xs">Teléfono</span>
            <strong>{formatearTelefono(usuario?.telefono) || 'Sin registrar'}</strong>
          </div>
        </div>
      </aside>

      <section className="kancha-panel flex flex-col gap-3">
      {error && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 0,
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid #ef4444',
            color: '#ef4444',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      )}

      {!datosBasicosCompletos && (
        <div className="aviso" role="alert">
          Tu cuenta no tiene fecha de nacimiento registrada.{' '}
          <Link href="/completar-perfil">Complétala aquí</Link> antes de verificar tu identidad.
        </div>
      )}

      {/* FLUJO 1: MAYOR DE EDAD */}
      {datosBasicosCompletos && !esMenor && (
        <form onSubmit={ejecutarVerificacionAdulto} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {!tieneCedulaRegistrada && (
          <div
            style={{
              padding: '0.7rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: 0,
              border: '1px solid var(--borde)',
            }}
          >
            <label style={estiloEtiqueta}>Número de Cédula / Documento *</label>
            <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
              <div style={{ width: '78px', flexShrink: 0 }}>
                <SelectorPersonalizado
                  ariaLabel="Tipo de documento"
                  valor={tipoDoc}
                  alCambiar={(v) => setTipoDoc(v as 'V' | 'E' | 'J' | 'G' | 'C')}
                  opciones={OPCIONES_DOCUMENTO}
                  compacto
                />
              </div>
              <input
                type="text"
                inputMode="numeric"
                placeholder="12345678"
                maxLength={10}
                value={numDoc}
                onChange={(e) => setNumDoc(e.target.value.replace(/[^0-9]/g, ''))}
                className="campo"
                style={{ flex: 1, minWidth: 0 }}
                required
              />
            </div>
            <small className="suave" style={{ display: 'block', marginTop: '0.35rem', fontSize: '0.75rem' }}>
              Debe coincidir exactamente con el número que aparece en el frente de tu cédula.
            </small>
          </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <SubidorDocumento
              etiqueta="Cédula: Frente (Anverso)"
              descripcion="Foto nítida del frente con nombres y número legibles."
              proposito="cedula_frontal"
              alSubir={setCedulaFrontalUrl}
              urlActual={cedulaFrontalUrl}
            />

            <SubidorDocumento
              etiqueta="Cédula: Reverso"
              descripcion="Foto de la parte trasera de la cédula."
              proposito="cedula_trasera"
              alSubir={setCedulaTraseraUrl}
              urlActual={cedulaTraseraUrl}
            />
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.7rem', fontWeight: 700 }}
            disabled={procesando}
          >
            {procesando ? 'Validando documentos…' : 'Verificar Identidad'}
          </button>
        </form>
      )}

      {/* FLUJO 2: MENOR DE EDAD CON REPRESENTANTE LEGAL */}
      {datosBasicosCompletos && esMenor && (
        <form onSubmit={ejecutarVerificacionMenor} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.7rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: 0,
              border: '1px solid var(--borde)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--primario)' }}>
              1. Documento del Atleta
            </h3>
            {!tieneCedulaRegistrada && (
            <div>
              <label style={estiloEtiqueta}>Cédula del Atleta (opcional si aún no posee)</label>
              <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                <div style={{ width: '78px', flexShrink: 0 }}>
                  <SelectorPersonalizado
                    ariaLabel="Tipo de documento del atleta"
                    valor={tipoDoc}
                    alCambiar={(v) => setTipoDoc(v as 'V' | 'E' | 'J' | 'G' | 'C')}
                    opciones={OPCIONES_DOCUMENTO}
                    compacto
                  />
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Opcional"
                  maxLength={10}
                  value={numDoc}
                  onChange={(e) => setNumDoc(e.target.value.replace(/[^0-9]/g, ''))}
                  className="campo"
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
            </div>
            )}
            <SubidorDocumento
              etiqueta="Partida de Nacimiento o Cédula Escolar"
              descripcion="Foto legible del documento que certifica la filiación y la edad."
              proposito="partida_nacimiento"
              alSubir={setDocMenorUrl}
              urlActual={docMenorUrl}
            />
          </div>

          <div
            style={{
              padding: '0.7rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: 0,
              border: '1px solid var(--borde)',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--primario)' }}>
              2. Datos del Representante Legal
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={estiloEtiqueta}>Nombres del Representante *</label>
                <input
                  type="text"
                  placeholder="Carlos Alberto"
                  value={repNombres}
                  onChange={(e) => setRepNombres(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>

              <div>
                <label style={estiloEtiqueta}>Apellidos del Representante *</label>
                <input
                  type="text"
                  placeholder="Pérez Gómez"
                  value={repApellidos}
                  onChange={(e) => setRepApellidos(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={estiloEtiqueta}>Cédula del Representante *</label>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <div style={{ width: '78px', flexShrink: 0 }}>
                    <SelectorPersonalizado
                      ariaLabel="Tipo de documento del representante"
                      valor={repCedulaPrefijo}
                      alCambiar={(v) => setRepCedulaPrefijo(v as 'V' | 'E')}
                      opciones={OPCIONES_DOCUMENTO.filter((o) => o.valor === 'V' || o.valor === 'E')}
                      compacto
                    />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="12345678"
                    maxLength={10}
                    value={repCedulaNumero}
                    onChange={(e) => setRepCedulaNumero(e.target.value.replace(/[^0-9]/g, ''))}
                    className="campo"
                    style={{ flex: 1, minWidth: 0 }}
                    required
                  />
                </div>
              </div>

              <div>
                <label style={estiloEtiqueta}>Teléfono del Representante *</label>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <div style={{ width: '92px', flexShrink: 0 }}>
                    <SelectorPersonalizado
                      ariaLabel="Prefijo telefónico del representante"
                      valor={repTelPrefijo}
                      alCambiar={setRepTelPrefijo}
                      opciones={OPCIONES_TELEFONO}
                      compacto
                    />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="1234567"
                    maxLength={7}
                    value={repTelNumero}
                    onChange={(e) => setRepTelNumero(e.target.value.replace(/[^0-9]/g, ''))}
                    className="campo"
                    style={{ flex: 1, minWidth: 0 }}
                    required
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <SubidorDocumento
                etiqueta="Cédula Representante (Frente)"
                descripcion="Anverso legible con foto, nombre y número."
                proposito="cedula_frontal"
                alSubir={setRepFrontalUrl}
                urlActual={repFrontalUrl}
              />
              <SubidorDocumento
                etiqueta="Cédula Representante (Reverso)"
                descripcion="Parte trasera de la cédula."
                proposito="cedula_trasera"
                alSubir={setRepTraseraUrl}
                urlActual={repTraseraUrl}
              />
            </div>
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.7rem', fontWeight: 700 }}
            disabled={procesando}
          >
            {procesando ? 'Validando documentos…' : 'Verificar Identidad con Aval del Representante'}
          </button>
        </form>
      )}
      </section>
      {usuario && (
        <ModalEditarPerfil usuario={usuario} abierto={editando} alCerrar={() => setEditando(false)} />
      )}
    </div>
  );
}
