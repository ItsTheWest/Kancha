/**
 * Pruebas de integración del módulo de torneos contra la API en ejecución.
 * Cubre: creación, modalidades (grupos + llaves), equipos existentes y temporales,
 * visibilidad de solo lectura para clubes vinculados participantes, bloqueo de edición 403,
 * inicio de torneo, carga de resultados, cierre de grupos, desempate por penales y campeón.
 *
 *   node tests/verificar-torneos.mjs         (API en http://localhost:53001)
 */

const BASE = process.env.API_URL || 'http://localhost:53001';
const sufijo = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

let exitos = 0;
let fallos = 0;
const afirmar = (condicion, descripcion, detalle) => {
  if (condicion) {
    console.log(`  ✓ ${descripcion}`);
    exitos++;
  } else {
    console.error(`  ✗ FALLO: ${descripcion}${detalle !== undefined ? ` → ${JSON.stringify(detalle)}` : ''}`);
    fallos++;
  }
};
const seccion = (titulo) => console.log(`\n${titulo}`);

async function api(metodo, ruta, token, cuerpo) {
  const res = await fetch(`${BASE}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* sin cuerpo */
  }
  return { status: res.status, data, msg: data?.message };
}

const cedulaAleatoria = () => `V${Math.floor(10000000 + Math.random() * 80000000)}`;
async function registrar(nombre, rol) {
  const r = await api('POST', '/auth/registro', null, {
    nombres: nombre,
    apellidos: 'Prueba',
    correo: `${nombre.toLowerCase()}_${sufijo}@kanchatest.com`,
    cedula: cedulaAleatoria(),
    fechaNacimiento: '1990-05-15',
    rol,
    contrasena: 'ClaveSegura123!',
  });
  if (r.status !== 201) throw new Error(`No se pudo registrar a ${nombre}: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data.accessToken;
}

async function main() {
  console.log(`[kancha-test] Pruebas del módulo de torneos en ${BASE}\n`);

  seccion('1. Preparación: 3 clubes (organizador, participante y ajeno)');
  const tokenOrg = await registrar('Org', 'propietario');
  const tokenPart = await registrar('Invitado', 'propietario');
  const tokenAjeno = await registrar('Ajeno', 'propietario');

  const clubOrg = (await api('POST', '/clubes', tokenOrg, { nombre: `Club Org ${sufijo}`, deporte: 'futbol' })).data;
  const clubPart = (await api('POST', '/clubes', tokenPart, { nombre: `Club Part ${sufijo}`, deporte: 'futbol' })).data;
  const clubAjeno = (await api('POST', '/clubes', tokenAjeno, { nombre: `Club Ajeno ${sufijo}`, deporte: 'futbol' })).data;
  afirmar(Boolean(clubOrg?.id && clubPart?.id && clubAjeno?.id), 'Se crearon los 3 clubes');

  seccion('2. Creación de torneo (Grupos + Eliminación) e inscripción mixta');
  const crear = await api('POST', `/clubes/${clubOrg.id}/torneos`, tokenOrg, {
    nombre: `Copa Kancha ${sufijo}`,
    deporte: 'futbol',
    modalidad: 'grupos_eliminatoria',
    cantidadEquipos: 4,
    numGrupos: 2,
    clasificanPorGrupo: 1,
    tercerPuesto: false,
  });
  afirmar(crear.status === 201, 'Organizador crea torneo de 2 grupos (4 equipos)', crear);
  const torneoId = crear.data.id;

  const eq1 = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/equipos`, tokenOrg, {
    esTemporal: false,
    equipoClubId: clubOrg.id,
  });
  const eq2 = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/equipos`, tokenOrg, {
    esTemporal: false,
    equipoClubId: clubPart.id,
  });
  const eq3 = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/equipos`, tokenOrg, {
    esTemporal: true,
    nombre: 'Relámpagos Temp',
    siglas: 'REL',
    colorPrimario: '#f59e0b',
    jugadoresTemporales: [{ nombre: 'Carlos Pérez', dorsal: 10 }],
  });
  const eq4 = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/equipos`, tokenOrg, {
    esTemporal: true,
    nombre: 'Titanes Temp',
    siglas: 'TIT',
    colorPrimario: '#2563eb',
  });
  afirmar(
    eq1.status === 201 && eq2.status === 201 && eq3.status === 201 && eq4.status === 201,
    'Se inscriben 2 equipos existentes del sistema y 2 equipos temporales',
  );

  seccion('3. Visibilidad solo lectura para club vinculado y bloqueo a club ajeno');
  const listaPart = await api('GET', `/clubes/${clubPart.id}/torneos`, tokenPart);
  afirmar(
    listaPart.status === 200 && listaPart.data.some((t) => t.id === torneoId && t.puedeEditar === false),
    'Club participante ve el torneo en su listado con puedeEditar = false',
    listaPart.data,
  );
  const detPart = await api('GET', `/clubes/${clubPart.id}/torneos/${torneoId}`, tokenPart);
  afirmar(
    detPart.status === 200 && detPart.data.puedeEditar === false && detPart.data.esOrganizador === false,
    'Club participante abre detalle en modo solo lectura',
  );
  const intentoEditarPart = await api('PATCH', `/clubes/${clubPart.id}/torneos/${torneoId}`, tokenPart, {
    nombre: 'No autorizado',
  });
  afirmar(intentoEditarPart.status === 403, 'Club participante recibe 403 al intentar editar', intentoEditarPart);

  const detAjeno = await api('GET', `/clubes/${clubAjeno.id}/torneos/${torneoId}`, tokenAjeno);
  afirmar(detAjeno.status === 403, 'Club ajeno recibe 403 al intentar consultar torneo', detAjeno);

  seccion('4. Inicio de torneo, grupos, cierre de grupos y final con penales');
  const inicio = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/iniciar`, tokenOrg);
  afirmar(inicio.status === 200 && inicio.data.estado === 'en_curso', 'Torneo iniciado correctamente');

  const partidosGrupos = inicio.data.partidos.filter((p) => p.fase === 'grupos');
  afirmar(partidosGrupos.length === 2, 'Se generaron 2 partidos de grupos (1 por grupo)', partidosGrupos.length);

  for (const p of partidosGrupos) {
    const r = await api('PATCH', `/clubes/${clubOrg.id}/torneos/${torneoId}/partidos/${p.id}`, tokenOrg, {
      marcadorLocal: 2,
      marcadorVisita: 0,
      estado: 'finalizado',
    });
    afirmar(r.status === 200, `Resultado cargado en partido de grupo ${p.grupo}`);
  }

  const cierre = await api('POST', `/clubes/${clubOrg.id}/torneos/${torneoId}/cerrar-grupos`, tokenOrg);
  afirmar(cierre.status === 200, 'Se cierran grupos y se puebla la final');
  const finalP = cierre.data.partidos.find((p) => p.fase === 'final');
  afirmar(Boolean(finalP?.localEquipoId && finalP?.visitaEquipoId), 'Final poblada con los ganadores de grupo', finalP);

  const empateSinPenales = await api(
    'PATCH',
    `/clubes/${clubOrg.id}/torneos/${torneoId}/partidos/${finalP.id}`,
    tokenOrg,
    { marcadorLocal: 1, marcadorVisita: 1, estado: 'finalizado' },
  );
  afirmar(
    empateSinPenales.status === 422 && empateSinPenales.msg === 'eliminatoria_requiere_ganador',
    'Eliminatoria exige penales si termina empatada',
    empateSinPenales,
  );

  const finConPenales = await api(
    'PATCH',
    `/clubes/${clubOrg.id}/torneos/${torneoId}/partidos/${finalP.id}`,
    tokenOrg,
    {
      marcadorLocal: 1,
      marcadorVisita: 1,
      detalleMarcador: { penalesLocal: 4, penalesVisita: 3 },
      estado: 'finalizado',
    },
  );
  afirmar(
    finConPenales.status === 200 && finConPenales.data.estado === 'finalizado',
    'Final decidida por penales cierra el torneo automáticamente',
  );

  console.log(`\nResumen: ${exitos} exitosas, ${fallos} fallos`);
  process.exit(fallos > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
