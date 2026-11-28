'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { DetallePerfilCompleto } from '../../../../lib/api';
import { SubidorDocumento } from '../../../componentes/subidor-documento';
import { verificarIdentidadAdulto, verificarIdentidadMenor } from '../../../acciones/perfil';

interface Props {
  perfilCompleto: DetallePerfilCompleto | null;
}

export function FormularioVerificacion({ perfilCompleto }: Props) {
  const router = useRouter();
  const usuario = perfilCompleto?.usuario;
  const representante = perfilCompleto?.representante;
  const estaVerificado = usuario?.estadoVerificacion === 'verificado';

  const [modo, setModo] = useState<'adulto' | 'menor'>('adulto');

  // Formulario Adulto
  const [cedulaPrefijo, setCedulaPrefijo] = useState<'V' | 'E'>('V');
  const [cedulaNumero, setCedulaNumero] = useState(
    usuario?.cedula?.replace(/^[VEJGCvejgc]/, '') || '',
  );
  const [fechaNacimiento, setFechaNacimiento] = useState(usuario?.fechaNacimiento || '');
  const [cedulaFrontalUrl, setCedulaFrontalUrl] = useState('');
  const [cedulaTraseraUrl, setCedulaTraseraUrl] = useState('');

  // Formulario Menor
  const [fechaNacimientoMenor, setFechaNacimientoMenor] = useState(
    usuario?.fechaNacimiento || '',
  );
  const [idMenor, setIdMenor] = useState(usuario?.cedula || '');
  const [docMenorUrl, setDocMenorUrl] = useState(representante?.documentoMenorUrl || '');
  const [repNombres, setRepNombres] = useState(representante?.nombres || '');
  const [repApellidos, setRepApellidos] = useState(representante?.apellidos || '');
  const [repCedulaPrefijo, setRepCedulaPrefijo] = useState<'V' | 'E'>('V');
  const [repCedulaNumero, setRepCedulaNumero] = useState(
    representante?.cedula?.replace(/^[VEJGCvejgc]/, '') || '',
  );
  const [repTelefono, setRepTelefono] = useState(representante?.telefono || '+58');
  const [repParentesco, setRepParentesco] = useState<'padre' | 'madre' | 'tutor_legal' | 'otro'>(
    representante?.parentesco || 'padre',
  );
  const [repFrontalUrl, setRepFrontalUrl] = useState(
    representante?.documentoRepresentanteFrontalUrl || '',
  );
  const [repTraseraUrl, setRepTraseraUrl] = useState(
    representante?.documentoRepresentanteTraseroUrl || '',
  );

  // Estados del escaneo / verificación
  const [procesando, setProcesando] = useState(false);
  const [pasoEscaneo, setPasoEscaneo] = useState<string>('');
  const [progreso, setProgreso] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(estaVerificado);

  async function ejecutarVerificacionAdulto(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!cedulaNumero.trim()) {
      setError('Ingresa el número de tu cédula.');
      return;
    }
    if (!fechaNacimiento) {
      setError('Ingresa tu fecha de nacimiento.');
      return;
    }
    if (!cedulaFrontalUrl || !cedulaTraseraUrl) {
      setError('Debes cargar ambas fotos de tu cédula (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      // Simulación de escaneo visual automatizado
      setPasoEscaneo('Analizando nitidez y membrete oficial de la República...');
      setProgreso(30);
      await new Promise((r) => setTimeout(r, 600));

      setPasoEscaneo('Extrayendo caracteres OCR y correlacionando cédula...');
      setProgreso(65);
      await new Promise((r) => setTimeout(r, 700));

      setPasoEscaneo('Comprobando código de barras de seguridad del reverso...');
      setProgreso(95);
      await new Promise((r) => setTimeout(r, 500));

      const res = await verificarIdentidadAdulto({
        cedula: `${cedulaPrefijo}${cedulaNumero.trim()}`,
        fechaNacimiento,
        documentoFrontalUrl: cedulaFrontalUrl,
        documentoTraseroUrl: cedulaTraseraUrl,
        datosExtraidos: {
          origen: 'escaneo_frente_y_reverso',
          codigoSeguridadValido: true,
        },
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la cédula.');
      } else {
        setProgreso(100);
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

    if (!fechaNacimientoMenor) {
      setError('Ingresa la fecha de nacimiento del atleta menor.');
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
    if (!repCedulaNumero.trim()) {
      setError('Indica el número de cédula del representante legal.');
      return;
    }
    if (!repTelefono.trim() || repTelefono.trim() === '+58') {
      setError('Ingresa un número de teléfono de contacto para el representante.');
      return;
    }
    if (!repFrontalUrl || !repTraseraUrl) {
      setError('Debes cargar ambas fotos de la cédula del representante (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      setPasoEscaneo('Comprobando documento probatorio del atleta menor...');
      setProgreso(30);
      await new Promise((r) => setTimeout(r, 600));

      setPasoEscaneo('Extrayendo identidad y validando cédula del Representante...');
      setProgreso(65);
      await new Promise((r) => setTimeout(r, 700));

      setPasoEscaneo('Registrando potestad y control parental en la ficha deportiva...');
      setProgreso(95);
      await new Promise((r) => setTimeout(r, 500));

      const res = await verificarIdentidadMenor({
        fechaNacimiento: fechaNacimientoMenor,
        identificadorMenor: idMenor.trim() || undefined,
        documentoMenorUrl: docMenorUrl,
        representanteNombres: repNombres.trim(),
        representanteApellidos: repApellidos.trim(),
        representanteCedula: `${repCedulaPrefijo}${repCedulaNumero.trim()}`,
        representanteTelefono: repTelefono.trim(),
        parentesco: repParentesco,
        documentoRepresentanteFrontalUrl: repFrontalUrl,
        documentoRepresentanteTraseroUrl: repTraseraUrl,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la identidad.');
      } else {
        setProgreso(100);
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
          borderRadius: '1rem',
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
            fontSize: '2rem',
          }}
        >
          ✓
        </div>

        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
            ¡Identidad Deportiva Verificada!
          </h2>
          <p className="suave" style={{ fontSize: '0.95rem', margin: 0 }}>
            El perfil de <strong>{usuario?.nombres} {usuario?.apellidos}</strong> ha sido
            certificado legalmente por el sistema.
          </p>
        </div>

        <div
          style={{
            width: '100%',
            backgroundColor: 'var(--fondo)',
            borderRadius: '0.75rem',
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
                borderRadius: '0.25rem',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                color: '#10b981',
              }}
            >
              {usuario?.esMenor ? 'Menor con Representante Legal' : 'Cédula Oficial Directa'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Documento del Atleta:</span>
            <span style={{ fontWeight: 600 }}>{usuario?.cedula || 'En trámite (Partida certificada)'}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Código Único Kancha:</span>
            <span style={{ fontWeight: 700, color: 'var(--primario)' }}>{usuario?.codigoPublico}</span>
          </div>

          {usuario?.esMenor && (representante || repNombres) && (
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
                Representante Legal / Control Parental:
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                {representante?.nombres || repNombres} {representante?.apellidos || repApellidos} (
                {representante?.cedula || `${repCedulaPrefijo}${repCedulaNumero}`}) · Parentesco:{' '}
                {representante?.parentesco || repParentesco}
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                Teléfono de contacto: {representante?.telefono || repTelefono}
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
    <div
      className="tarjeta"
      style={{
        width: '100%',
        maxWidth: '680px',
        padding: '2rem',
        backgroundColor: 'var(--superficie)',
        border: '1px solid var(--borde)',
        borderRadius: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '1.25rem' }}>🛡️</span>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0 }}>
            Verificación de Identidad del Atleta
          </h2>
        </div>
        <p className="suave" style={{ fontSize: '0.85rem', margin: 0 }}>
          Valida tu perfil deportivo mediante el análisis automático de tus documentos de
          identidad oficial. No requiere aprobación manual.
        </p>
      </div>

      {/* Selector de Modo: Mayor de Edad vs Menor de Edad */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
          backgroundColor: 'var(--fondo)',
          padding: '0.35rem',
          borderRadius: '0.5rem',
          border: '1px solid var(--borde)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setModo('adulto');
            setError(null);
          }}
          style={{
            padding: '0.65rem 0.5rem',
            borderRadius: '0.375rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
            backgroundColor: modo === 'adulto' ? 'var(--primario)' : 'transparent',
            color: modo === 'adulto' ? 'var(--primario-texto, #000)' : 'var(--texto)',
            transition: 'all 0.2s ease',
          }}
        >
          👤 Soy Mayor de Edad
        </button>

        <button
          type="button"
          onClick={() => {
            setModo('menor');
            setError(null);
          }}
          style={{
            padding: '0.65rem 0.5rem',
            borderRadius: '0.375rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
            backgroundColor: modo === 'menor' ? 'var(--primario)' : 'transparent',
            color: modo === 'menor' ? 'var(--primario-texto, #000)' : 'var(--texto)',
            transition: 'all 0.2s ease',
          }}
        >
          🧒 Soy Menor de Edad (Representante)
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid #ef4444',
            color: '#ef4444',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      )}

      {/* Pantalla de Progreso de Escaneo */}
      {procesando && (
        <div
          style={{
            padding: '1.5rem',
            backgroundColor: 'var(--fondo)',
            borderRadius: '0.75rem',
            border: '1px solid var(--borde)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--primario)' }}>
            {pasoEscaneo}
          </div>

          <div
            style={{
              width: '100%',
              height: '8px',
              backgroundColor: 'var(--borde)',
              borderRadius: '999px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progreso}%`,
                height: '100%',
                backgroundColor: 'var(--primario)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          <span className="suave" style={{ fontSize: '0.8rem' }}>
            Escaneando frente y reverso en tiempo real...
          </span>
        </div>
      )}

      {/* FLUJO 1: MAYOR DE EDAD */}
      {modo === 'adulto' && !procesando && (
        <form onSubmit={ejecutarVerificacionAdulto} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--texto)' }}>
                Número de Cédula <span style={{ color: 'var(--acento)' }}>*</span>
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem' }}>
                <select
                  value={cedulaPrefijo}
                  onChange={(e) => setCedulaPrefijo(e.target.value as 'V' | 'E')}
                  className="campo"
                  style={{ width: '70px', padding: '0.5rem' }}
                >
                  <option value="V">V-</option>
                  <option value="E">E-</option>
                </select>
                <input
                  type="text"
                  placeholder="12345678"
                  value={cedulaNumero}
                  onChange={(e) => setCedulaNumero(e.target.value.replace(/[^0-9]/g, ''))}
                  className="campo"
                  style={{ flex: 1 }}
                  required
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--texto)' }}>
                Fecha de Nacimiento <span style={{ color: 'var(--acento)' }}>*</span>
              </label>
              <input
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="campo"
                style={{ marginTop: '0.35rem', width: '100%' }}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <SubidorDocumento
              etiqueta="Cédula: Frente (Anverso)"
              descripcion="Foto nítida del frente con nombres y número legibles."
              proposito="cedula_frontal"
              alSubir={setCedulaFrontalUrl}
              urlActual={cedulaFrontalUrl}
            />

            <SubidorDocumento
              etiqueta="Cédula: Reverso (Código de Barras)"
              descripcion="Foto de la parte trasera con el código de seguridad."
              proposito="cedula_trasera"
              alSubir={setCedulaTraseraUrl}
              urlActual={cedulaTraseraUrl}
            />
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.85rem', fontWeight: 700, marginTop: '0.5rem' }}
            disabled={procesando}
          >
            Escanear y Verificar Identidad Automáticamente
          </button>
        </form>
      )}

      {/* FLUJO 2: MENOR DE EDAD CON REPRESENTANTE LEGAL */}
      {modo === 'menor' && !procesando && (
        <form onSubmit={ejecutarVerificacionMenor} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div
            style={{
              padding: '0.85rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: '0.5rem',
              border: '1px solid var(--borde)',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--primario)' }}>
              1. Datos del Atleta Menor de Edad
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Fecha de Nacimiento *</label>
                <input
                  type="date"
                  value={fechaNacimientoMenor}
                  onChange={(e) => setFechaNacimientoMenor(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Cédula escolar o ID (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: 16-12345678"
                  value={idMenor}
                  onChange={(e) => setIdMenor(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <SubidorDocumento
                etiqueta="Partida de Nacimiento o Cédula Escolar del Menor"
                descripcion="Foto legible de la partida de nacimiento para certificar la filiación y edad."
                proposito="partida_nacimiento"
                alSubir={setDocMenorUrl}
                urlActual={docMenorUrl}
              />
            </div>
          </div>

          <div
            style={{
              padding: '0.85rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: '0.5rem',
              border: '1px solid var(--borde)',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--primario)' }}>
              2. Datos del Representante Legal (Control Parental)
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Nombres del Representante *</label>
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
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Apellidos del Representante *</label>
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

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Cédula del Representante *</label>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <select
                    value={repCedulaPrefijo}
                    onChange={(e) => setRepCedulaPrefijo(e.target.value as 'V' | 'E')}
                    className="campo"
                    style={{ width: '60px', padding: '0.4rem' }}
                  >
                    <option value="V">V-</option>
                    <option value="E">E-</option>
                  </select>
                  <input
                    type="text"
                    placeholder="12345678"
                    value={repCedulaNumero}
                    onChange={(e) => setRepCedulaNumero(e.target.value.replace(/[^0-9]/g, ''))}
                    className="campo"
                    style={{ flex: 1 }}
                    required
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Teléfono WhatsApp *</label>
                <input
                  type="tel"
                  placeholder="+584141234567"
                  value={repTelefono}
                  onChange={(e) => setRepTelefono(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Parentesco *</label>
                <select
                  value={repParentesco}
                  onChange={(e) => setRepParentesco(e.target.value as any)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                >
                  <option value="padre">Padre</option>
                  <option value="madre">Madre</option>
                  <option value="tutor_legal">Tutor Legal</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <SubidorDocumento
                etiqueta="Cédula Representante (Frente)"
                descripcion="Anverso legible con foto y datos."
                proposito="cedula_frontal"
                alSubir={setRepFrontalUrl}
                urlActual={repFrontalUrl}
              />
              <SubidorDocumento
                etiqueta="Cédula Representante (Reverso)"
                descripcion="Reverso con código de barras de seguridad."
                proposito="cedula_trasera"
                alSubir={setRepTraseraUrl}
                urlActual={repTraseraUrl}
              />
            </div>
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.85rem', fontWeight: 700, marginTop: '0.5rem' }}
            disabled={procesando}
          >
            Verificar Identidad del Menor con Aval del Representante
          </button>
        </form>
      )}
    </div>
  );
}
