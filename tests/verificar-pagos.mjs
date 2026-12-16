/**
 * Pruebas de integración del módulo de pagos contra la API en ejecución.
 * Cubre: permisos por rol, aislamiento entre clubes, moneda y tasas (BCV y personalizada),
 * cuentas de cobro, conceptos (mensualidad predefinida, periodicidad, becas, alcance),
 * cargos (vencimiento opcional, anulación), pagos (parcial, reparto, rechazo, reversa, tasa manual,
 * cruce de divisas, sobrepago, referencias duplicadas, concurrencia), gastos y estadísticas.
 *
 *   node tests/verificar-pagos.mjs         (API en http://localhost:53001)
 *
 * Registra 4 usuarios y el registro permite 5 por IP cada 15 minutos. Si repites la prueba antes, limpia el contador:
 *   docker exec kancha-redis-1 redis-cli del auth:ip:172.20.0.1:registro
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

const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([4, 0, 0, 0]), Buffer.from('WEBP')]).toString('base64');
const comprobante = { nombreArchivo: 'comprobante.webp', tipoMime: 'image/webp', contenidoBase64: WEBP };
const hoyISO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
const manana = () => {
  const d = new Date(`${hoyISO()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const suma = (xs) => Math.round(xs.reduce((s, x) => s + x * 100, 0)) / 100;
const cerca = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;

async function main() {
  console.log(`[kancha-test] Pruebas del módulo de pagos en ${BASE}\n`);

  // ==========================================================================
  seccion('1. Preparación: usuarios, club y plantilla');
  const tokenOwner = await registrar('Tesorera', 'propietario');
  const tokenJugador = await registrar('Jugador', 'jugador');
  const tokenAfuera = await registrar('Afuera', 'jugador');
  const tokenOwner2 = await registrar('Otro', 'propietario');

  const club = await api('POST', '/clubes', tokenOwner, { nombre: `Club Pagos ${sufijo}`, deporte: 'futbol' });
  afirmar(club.status === 201, 'Club creado', club.data);
  const clubId = club.data.id;
  const club2 = await api('POST', '/clubes', tokenOwner2, { nombre: `Club Dos ${sufijo}`, deporte: 'futbol' });
  const club2Id = club2.data.id;
  const P = `/clubes/${clubId}/pagos`;
  const P2 = `/clubes/${club2Id}/pagos`;

  const miembros = [];
  for (const n of ['Ana', 'Beto', 'Cora', 'Dani']) {
    const m = await api('POST', `/clubes/${clubId}/miembros/manual`, tokenOwner, { nombres: n, apellidos: 'Jugadora', rolNombre: 'Jugador' });
    miembros.push(m.data);
  }
  const [ana, beto, cora, dani] = miembros;
  const unirse = await api('POST', '/clubes/unirse', tokenJugador, { codigo: ana.codigoVinculacion });
  afirmar(unirse.status === 201 || unirse.status === 200, 'Ana vinculada a la cuenta del jugador', unirse.data);

  // ==========================================================================
  seccion('2. Permisos y aislamiento entre clubes');
  const cfgOwner = await api('GET', `${P}/configuracion`, tokenOwner);
  afirmar(cfgOwner.status === 200, 'El administrador consulta la configuración');
  afirmar(cfgOwner.data.monedaCobro === 'USD' && cfgOwner.data.tipoTasa === 'bcv', 'Configuración por defecto: USD y tasa BCV', cfgOwner.data);
  afirmar(cfgOwner.data.tasaVigente?.fuente === 'oficial' && cfgOwner.data.tasaVigente?.promedio > 0, 'Hay tasa oficial del BCV vigente (cargada desde la API)', cfgOwner.data.tasaVigente);
  afirmar(cfgOwner.data.oficiales?.USD?.promedio > 0 && cfgOwner.data.oficiales?.EUR?.promedio > 0, 'Tasas oficiales de USD y EUR disponibles');

  for (const [ruta, desc] of [
    [`${P}/configuracion`, 'configuración'],
    [`${P}/conceptos`, 'conceptos'],
    [`${P}/cargos`, 'cargos'],
    [`${P}/pagos`, 'pagos'],
    [`${P}/gastos`, 'gastos'],
    [`${P}/estadisticas`, 'estadísticas'],
    [`${P}/cuentas`, 'cuentas'],
  ]) {
    const r = await api('GET', ruta, tokenAfuera);
    afirmar(r.status === 403, `Un usuario ajeno al club no ve ${desc} (403)`, r.status);
  }
  const sinToken = await api('GET', `${P}/configuracion`, null);
  afirmar(sinToken.status === 401, 'Sin sesión: 401', sinToken.status);

  const jugConfig = await api('GET', `${P}/configuracion`, tokenJugador);
  afirmar(jugConfig.status === 200, 'Un jugador del club puede ver la tasa vigente');
  for (const [ruta, desc] of [[`${P}/conceptos`, 'conceptos'], [`${P}/cargos`, 'todos los cargos'], [`${P}/pagos`, 'todos los pagos'], [`${P}/gastos`, 'gastos'], [`${P}/estadisticas`, 'estadísticas']]) {
    const r = await api('GET', ruta, tokenJugador);
    afirmar(r.status === 403, `Un jugador no accede a ${desc} (403)`, r.status);
  }
  const jugEscribe = await api('PUT', `${P}/configuracion`, tokenJugador, { monedaCobro: 'EUR' });
  afirmar(jugEscribe.status === 403, 'Un jugador no puede cambiar la configuración');
  const cruce = await api('GET', `${P2}/pagos`, tokenOwner);
  afirmar(cruce.status === 403, 'El administrador de otro club no ve los pagos de este (403)');

  // ==========================================================================
  seccion('3. Moneda y tasas');
  const sinDefinir = await api('PUT', `${P}/configuracion`, tokenOwner, { tipoTasa: 'personalizada' });
  afirmar(sinDefinir.status === 422 && sinDefinir.msg === 'define_la_tasa_personalizada_primero', 'No se activa la tasa personalizada sin definirla', sinDefinir.data);
  for (const mala of [0, -5, 'abc', null, 2000000000]) {
    const r = await api('PUT', `${P}/tasa-personalizada`, tokenOwner, { tasa: mala });
    afirmar(r.status === 400, `Tasa personalizada inválida (${JSON.stringify(mala)}) rechazada`, r.status);
  }
  const def = await api('PUT', `${P}/tasa-personalizada`, tokenOwner, { tasa: 1000 });
  afirmar(def.status === 200 && def.data.personalizada?.promedio === 1000, 'Tasa personalizada 1000 definida', def.data);
  const activar = await api('PUT', `${P}/configuracion`, tokenOwner, { tipoTasa: 'personalizada' });
  afirmar(activar.status === 200 && activar.data.tasaVigente.fuente === 'personalizada' && activar.data.tasaVigente.promedio === 1000, 'El club usa su tasa personalizada', activar.data.tasaVigente);
  const hist = await api('GET', `${P}/tasas/historial?moneda=USD`, tokenOwner);
  afirmar(hist.status === 200 && hist.data.some((t) => t.fuente === 'oficial') && hist.data.some((t) => t.fuente === 'personalizada'), 'El historial incluye tasas oficiales y personalizadas');
  const sync = await api('POST', `${P}/tasas/sincronizar`, tokenOwner);
  afirmar(sync.status === 200 && typeof sync.data.nuevas === 'number', 'Sincronización manual contra la API de cotizaciones', sync.data);
  const syncJug = await api('POST', `${P}/tasas/sincronizar`, tokenJugador);
  afirmar(syncJug.status === 403, 'Un jugador no puede forzar la sincronización');
  const monedaMala = await api('PUT', `${P}/configuracion`, tokenOwner, { monedaCobro: 'COP' });
  afirmar(monedaMala.status === 400, 'Moneda no soportada rechazada');

  // Club 2: cambiar a euros (sin deudas) y usar la tasa del BCV
  const eur = await api('PUT', `${P2}/configuracion`, tokenOwner2, { monedaCobro: 'EUR' });
  afirmar(eur.status === 200 && eur.data.monedaCobro === 'EUR', 'Un club sin deudas puede cobrar en euros');
  afirmar(eur.data.tasaVigente?.moneda === 'EUR' && eur.data.tasaVigente?.promedio === eur.data.oficiales.EUR.promedio, 'En EUR la tasa vigente es la oficial del euro', eur.data.tasaVigente);

  // ==========================================================================
  seccion('4. Cuentas de cobro');
  const cuenta = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'pago_movil', titular: 'Club Pagos', banco: 'Banesco', identificador: '04121234567', documentoTitular: 'J-12345678-0' });
  afirmar(cuenta.status === 201, 'Cuenta de pago móvil creada', cuenta.data);
  const cuentaMala = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'bitcoin', titular: 'x', identificador: 'y' });
  afirmar(cuentaMala.status === 400, 'Método de cobro inválido rechazado');
  const cuentaVacia = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'zelle', titular: '   ', identificador: 'a@b.com' });
  afirmar(cuentaVacia.status === 400, 'Titular vacío rechazado');
  const cuentaJug = await api('POST', `${P}/cuentas`, tokenJugador, { metodo: 'zelle', titular: 'x', identificador: 'y' });
  afirmar(cuentaJug.status === 403, 'Un jugador no crea cuentas de cobro');
  const verJug = await api('GET', `${P}/cuentas`, tokenJugador);
  afirmar(verJug.status === 200 && verJug.data.length === 1, 'El jugador ve a dónde pagar');
  await api('PATCH', `${P}/cuentas/${cuenta.data.id}`, tokenOwner, { activa: false });
  const verJug2 = await api('GET', `${P}/cuentas`, tokenJugador);
  const verOwner = await api('GET', `${P}/cuentas`, tokenOwner);
  afirmar(verJug2.data.length === 0 && verOwner.data.length === 1, 'Una cuenta desactivada se oculta al jugador pero no al tesorero');
  await api('PATCH', `${P}/cuentas/${cuenta.data.id}`, tokenOwner, { activa: true });
  const cuentaAjena = await api('PATCH', `${P2}/cuentas/${cuenta.data.id}`, tokenOwner2, { activa: false });
  afirmar(cuentaAjena.status === 404, 'No se edita la cuenta de otro club (404)');
  const cuentaNoExiste = await api('DELETE', `${P}/cuentas/no-es-uuid`, tokenOwner);
  afirmar(cuentaNoExiste.status === 404, 'Eliminar con id inválido: 404');
  const zelle = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'zelle', titular: 'Club', identificador: 'club@pagos.com' });
  const borrar = await api('DELETE', `${P}/cuentas/${zelle.data.id}`, tokenOwner);
  afirmar(borrar.status === 200, 'Cuenta eliminada');
  const pmLetras = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'pago_movil', titular: 'Club Pagos', banco: 'Banesco', identificador: 'aaaaaaaaaaa' });
  afirmar(pmLetras.status === 422 && pmLetras.msg === 'telefono_invalido', 'Pago móvil con letras rechazado', pmLetras.data);
  const docLetras = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'pago_movil', titular: 'Club Pagos', banco: 'Banesco', identificador: '04121234567', documentoTitular: '32055070aaaa' });
  afirmar(docLetras.status === 422 && docLetras.msg === 'documento_titular_invalido', 'Cédula con letras rechazada', docLetras.data);
  const ctaCorta = await api('POST', `${P}/cuentas`, tokenOwner, { metodo: 'transferencia', titular: 'Club Pagos', banco: 'Banesco', identificador: '0134123' });
  afirmar(ctaCorta.status === 422 && ctaCorta.msg === 'cuenta_bancaria_invalida', 'Cuenta bancaria distinta de 20 dígitos rechazada', ctaCorta.data);

  // ==========================================================================
  seccion('5. Conceptos: mensualidad predefinida y reglas');
  const lista = await api('GET', `${P}/conceptos`, tokenOwner);
  const mens = lista.data.find((c) => c.tipo === 'mensualidad');
  afirmar(mens && mens.esSistema && mens.frecuencia === 'mensual' && mens.diaEmision === 1 && mens.vencimientoModo === 'dia_fijo' && mens.vencimientoValor === 5, 'La «Mensualidad» viene predefinida (mensual, emite el 1, vence el 5)', mens);
  afirmar(mens.montoBase === 0, 'La mensualidad predefinida no tiene monto hasta que el club lo defina');
  const lista2 = await api('GET', `${P}/conceptos`, tokenOwner);
  afirmar(lista2.data.filter((c) => c.tipo === 'mensualidad').length === 1, 'No se duplica la mensualidad al volver a listar');

  const sinMonto = await api('POST', `${P}/conceptos/${mens.id}/generar`, tokenOwner, {});
  afirmar(sinMonto.status === 422 && sinMonto.msg === 'concepto_sin_monto', 'No se generan cargos de un concepto sin monto', sinMonto.data);
  const elimMens = await api('DELETE', `${P}/conceptos/${mens.id}`, tokenOwner);
  afirmar(elimMens.status === 422 && elimMens.msg === 'concepto_predefinido_no_se_elimina', 'La mensualidad predefinida no se elimina');
  const setMens = await api('PATCH', `${P}/conceptos/${mens.id}`, tokenOwner, { montoBase: 30 });
  afirmar(setMens.status === 200 && setMens.data.montoBase === 30, 'El club define el monto de la mensualidad (30)');

  const malos = [
    [{ nombre: 'X', montoBase: -1, frecuencia: 'unico' }, 400, 'monto negativo'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'diaria' }, 400, 'frecuencia inexistente'],
    [{ nombre: '  ', montoBase: 10, frecuencia: 'unico' }, 400, 'nombre vacío'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'mensual', diaEmision: 40 }, 400, 'día de emisión fuera de rango'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'unico', alcance: 'categoria' }, 400, 'alcance categoría sin categoría'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'unico', vencimientoModo: 'dia_fijo' }, 422, 'vencimiento sin valor'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'unico', vencimientoModo: 'fecha_fija' }, 422, 'fecha específica sin fecha'],
    [{ nombre: 'X', montoBase: 10, frecuencia: 'unico', campoExtra: 1 }, 400, 'campo no permitido'],
  ];
  for (const [cuerpo, esperado, desc] of malos) {
    const r = await api('POST', `${P}/conceptos`, tokenOwner, cuerpo);
    afirmar(r.status === esperado, `Concepto inválido (${desc}) → ${esperado}`, r.status);
  }

  const inscripcion = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Inscripción', tipo: 'inscripcion', montoBase: 40, frecuencia: 'unico' });
  afirmar(inscripcion.status === 201 && inscripcion.data.vencimientoModo === 'ninguno' && inscripcion.data.diaEmision === null, 'Concepto único sin vencimiento creado', inscripcion.data);
  const arbitraje = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Arbitraje fecha 3', tipo: 'arbitraje', montoBase: 12, frecuencia: 'unico', vencimientoModo: 'dias_despues', vencimientoValor: 7 });
  afirmar(arbitraje.status === 201 && arbitraje.data.vencimientoValor === 7, 'Concepto con vencimiento a N días creado');
  const fechaEsp = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Torneo Navidad', tipo: 'torneo', montoBase: 25, frecuencia: 'unico', vencimientoModo: 'fecha_fija', vencimientoFecha: '2026-12-20' });
  afirmar(fechaEsp.status === 201 && fechaEsp.data.vencimientoModo === 'fecha_fija' && fechaEsp.data.vencimientoFecha === '2026-12-20', 'Concepto con fecha específica de vencimiento creado', fechaEsp.data);
  await api('DELETE', `${P}/conceptos/${fechaEsp.data.id}`, tokenOwner);
  const catAjena = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Cat ajena', montoBase: 5, frecuencia: 'unico', alcance: 'categoria', categoriaId: '00000000-0000-4000-8000-000000000000' });
  afirmar(catAjena.status === 422, 'Una categoría inexistente o de otro club es rechazada', catAjena.status);

  // ==========================================================================
  seccion('6. Emisión de cargos, periodicidad y becas');
  const em1 = await api('POST', `${P}/conceptos/emitir-periodicos`, tokenOwner);
  afirmar(em1.status === 200 && em1.data.creados === 4, 'La emisión mensual crea un cargo por jugador (4)', em1.data);
  const em2 = await api('POST', `${P}/conceptos/emitir-periodicos`, tokenOwner);
  afirmar(em2.data.creados === 0 && em2.data.yaExistian === 4, 'Emitir de nuevo no duplica cargos (idempotente)', em2.data);
  const gen2 = await api('POST', `${P}/conceptos/${mens.id}/generar`, tokenOwner, {});
  afirmar(gen2.status === 200 && gen2.data.creados === 0, 'Generar manualmente el mismo periodo tampoco duplica', gen2.data);

  const todos = await api('GET', `${P}/cargos?porPagina=100`, tokenOwner);
  afirmar(todos.data.total === 4 && todos.data.items.every((c) => c.montoBase === 30 && c.moneda === 'USD'), '4 cargos de 30 USD', todos.data.total);
  afirmar(todos.data.items.every((c) => c.fechaVencimiento !== null), 'La mensualidad trae fecha de vencimiento');
  afirmar(!todos.data.items.some((c) => c.miembroNombre.includes('Tesorera')), 'El administrador (sin rol de jugador) no recibe cargos');

  // becas: Beto 100% (no se le cobra), Cora 25%
  const dest = await api('PUT', `${P}/conceptos/${inscripcion.data.id}/destinatarios`, tokenOwner, {
    destinatarios: [
      { miembroId: beto.id, descuentoTipo: 'porcentaje', descuentoValor: 100 },
      { miembroId: cora.id, descuentoTipo: 'porcentaje', descuentoValor: 25 },
    ],
  });
  afirmar(dest.status === 200 && dest.data.destinatarios.length === 2, 'Becas definidas');
  const destMal = await api('PUT', `${P}/conceptos/${inscripcion.data.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: beto.id, descuentoTipo: 'porcentaje', descuentoValor: 150 }] });
  afirmar(destMal.status === 422, 'Un porcentaje de beca mayor a 100 se rechaza');
  const destDup = await api('PUT', `${P}/conceptos/${inscripcion.data.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: beto.id }, { miembroId: beto.id }] });
  afirmar(destDup.status === 422, 'Destinatarios duplicados rechazados');
  const destAjeno = await api('PUT', `${P}/conceptos/${inscripcion.data.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: '00000000-0000-4000-8000-000000000000' }] });
  afirmar(destAjeno.status === 422, 'Un miembro que no es del club se rechaza');
  await api('PUT', `${P}/conceptos/${inscripcion.data.id}/destinatarios`, tokenOwner, { destinatarios: dest.data.destinatarios.map((d) => ({ miembroId: d.miembroId, descuentoTipo: d.descuentoTipo, descuentoValor: d.descuentoValor })) });

  const genInsc = await api('POST', `${P}/conceptos/${inscripcion.data.id}/generar`, tokenOwner, {});
  afirmar(genInsc.status === 200 && genInsc.data.creados === 3 && genInsc.data.omitidosPorBeca === 1, 'Inscripción: 3 cargos y 1 omitido por beca total', genInsc.data);
  const cargosAna = await api('GET', `${P}/cargos?miembroId=${ana.id}&porPagina=100`, tokenOwner);
  const cargosCora = await api('GET', `${P}/cargos?miembroId=${cora.id}&conceptoId=${inscripcion.data.id}`, tokenOwner);
  afirmar(cargosCora.data.items[0]?.montoBase === 30 && cargosCora.data.items[0]?.descuentoBase === 10, 'La beca del 25% deja la inscripción de Cora en 30', cargosCora.data.items[0]);

  const genManual = await api('POST', `${P}/conceptos/${arbitraje.data.id}/generar`, tokenOwner, { miembroIds: [ana.id, dani.id] });
  afirmar(genManual.data.creados === 2, 'Arbitraje generado solo para los jugadores elegidos (2)', genManual.data);
  const genInvalido = await api('POST', `${P}/conceptos/${arbitraje.data.id}/generar`, tokenOwner, { miembroIds: ['00000000-0000-4000-8000-000000000000'] });
  afirmar(genInvalido.status === 422 && genInvalido.msg === 'miembro_no_elegible', 'No se generan cargos a un miembro inexistente');
  const arbCargo = (await api('GET', `${P}/cargos?conceptoId=${arbitraje.data.id}`, tokenOwner)).data.items[0];
  const diff = (new Date(arbCargo.fechaVencimiento) - new Date(arbCargo.emitidoEn)) / 86_400_000;
  afirmar(diff === 7, 'El arbitraje vence 7 días después de emitirse', diff);

  // ==========================================================================
  seccion('6b. Monto especial por jugador (mensualidad distinta para algunos)');
  const mensDe = async (miembroId) => (await api('GET', `${P}/cargos?miembroId=${miembroId}&conceptoId=${mens.id}`, tokenOwner)).data.items[0];
  const espDani = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, {
    destinatarios: [
      { miembroId: dani.id, descuentoTipo: 'fijo', descuentoValor: 45, motivo: 'Categoría superior' },
      { miembroId: cora.id, descuentoTipo: 'fijo', descuentoValor: 20, motivo: 'Acuerdo con la familia' },
    ],
  });
  afirmar(espDani.status === 200 && espDani.data.cargosActualizados === 2, 'Fijar montos especiales reajusta los cargos pendientes del periodo (2)', espDani.data);
  const mDani = await mensDe(dani.id);
  const mCora = await mensDe(cora.id);
  const mBeto = await mensDe(beto.id);
  afirmar(mDani.montoBase === 45 && mDani.notaAjuste === 'Categoría superior', 'Dani paga más que el resto (45) y queda el motivo', mDani);
  afirmar(mCora.montoBase === 20 && mCora.notaAjuste === 'Acuerdo con la familia', 'Cora paga menos (20) con su motivo', mCora);
  afirmar(mBeto.montoBase === 30 && mBeto.notaAjuste === null, 'Los demás siguen pagando el monto normal (30)', mBeto);
  const espCero = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: dani.id, descuentoTipo: 'fijo', descuentoValor: 0 }] });
  afirmar(espCero.status === 422 && espCero.msg === 'descuento_invalido', 'Un monto especial de 0 se rechaza (para exonerar usa beca del 100%)');
  const espNeg = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: dani.id, descuentoTipo: 'fijo', descuentoValor: -5 }] });
  afirmar(espNeg.status === 400, 'Un monto especial negativo se rechaza');
  const espMotivoLargo = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: dani.id, descuentoTipo: 'fijo', descuentoValor: 40, motivo: 'x'.repeat(201) }] });
  afirmar(espMotivoLargo.status === 400, 'El motivo no puede superar 200 caracteres');
  const mDani2 = await mensDe(dani.id);
  afirmar(mDani2.montoBase === 45, 'Un reajuste rechazado no altera los cargos');
  const quitaEsp = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [] });
  afirmar(quitaEsp.status === 200 && quitaEsp.data.cargosActualizados === 2, 'Quitar los montos especiales devuelve los cargos al monto normal', quitaEsp.data);
  const mDani3 = await mensDe(dani.id);
  afirmar(mDani3.montoBase === 30 && mDani3.notaAjuste === null && mDani3.descuentoBase === 0, 'Dani vuelve a 30 sin nota', mDani3);

  // El monto especial también rige al emitir un cargo nuevo
  const cuotaExtra = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Cuota extra', montoBase: 20, frecuencia: 'unico' });
  await api('PUT', `${P}/conceptos/${cuotaExtra.data.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: beto.id, descuentoTipo: 'fijo', descuentoValor: 35, motivo: 'Incluye uniforme' }] });
  await api('POST', `${P}/conceptos/${cuotaExtra.data.id}/generar`, tokenOwner, {});
  const extras = (await api('GET', `${P}/cargos?conceptoId=${cuotaExtra.data.id}&porPagina=100`, tokenOwner)).data.items;
  const extraBeto = extras.find((c) => c.miembroId === beto.id);
  afirmar(extras.length === 4 && extraBeto.montoBase === 35 && extraBeto.notaAjuste === 'Incluye uniforme' && extras.filter((c) => c.montoBase === 20).length === 3, 'Al emitir, Beto paga 35 y los otros 3 pagan 20', extras.map((c) => c.montoBase));
  // Se anula para no alterar los totales de las secciones siguientes
  for (const c of extras) await api('POST', `${P}/cargos/${c.id}/anular`, tokenOwner, { motivo: 'prueba' });

  // alcance por categoría y por jugadores
  const cat = await api('POST', `/clubes/${clubId}/categorias`, tokenOwner, { nombre: `Sub-15 ${sufijo}` });
  const porCat = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Torneo Sub-15', montoBase: 20, frecuencia: 'unico', alcance: 'categoria', categoriaId: cat.data.id });
  const genCat = await api('POST', `${P}/conceptos/${porCat.data.id}/generar`, tokenOwner, {});
  afirmar(genCat.status === 200 && genCat.data.creados === 0 && genCat.data.sinDestinatarios === true, 'Una categoría sin jugadores no genera cargos', genCat.data);
  const porJug = await api('POST', `${P}/conceptos`, tokenOwner, { nombre: 'Uniforme', tipo: 'uniforme', montoBase: 25, frecuencia: 'unico', alcance: 'jugadores' });
  const sinDest = await api('POST', `${P}/conceptos/${porJug.data.id}/generar`, tokenOwner, {});
  afirmar(sinDest.data.sinDestinatarios === true && sinDest.data.creados === 0, 'Alcance «jugadores» sin destinatarios no genera nada');
  await api('PUT', `${P}/conceptos/${porJug.data.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: dani.id }] });
  const genJug = await api('POST', `${P}/conceptos/${porJug.data.id}/generar`, tokenOwner, {});
  afirmar(genJug.data.creados === 1, 'Alcance «jugadores»: solo al destinatario elegido', genJug.data);
  await api('PATCH', `${P}/conceptos/${porJug.data.id}`, tokenOwner, { activo: false });
  const inactivo = await api('POST', `${P}/conceptos/${porJug.data.id}/generar`, tokenOwner, {});
  afirmar(inactivo.status === 422 && inactivo.msg === 'concepto_inactivo', 'Un concepto inactivo no genera cargos');
  const elimConCargos = await api('DELETE', `${P}/conceptos/${porJug.data.id}`, tokenOwner);
  afirmar(elimConCargos.status === 422 && elimConCargos.msg === 'concepto_con_cargos', 'Un concepto con cargos no se elimina (solo se desactiva)');
  const elimSin = await api('DELETE', `${P}/conceptos/${porCat.data.id}`, tokenOwner);
  afirmar(elimSin.status === 200, 'Un concepto sin cargos sí se elimina');

  // ==========================================================================
  seccion('7. Vencimiento opcional y filtros de cargos');
  const cargoMensAna = cargosAna.data.items.find((c) => c.conceptoNombre === 'Mensualidad');
  const cargoInscAna = cargosAna.data.items.find((c) => c.conceptoNombre === 'Inscripción');
  const patchPasado = await api('PATCH', `${P}/cargos/${cargoMensAna.id}`, tokenOwner, { fechaVencimiento: '2020-01-01' });
  afirmar(patchPasado.status === 200, 'Se ajusta el vencimiento de un cargo (prórroga o corrección)');
  const patchMala = await api('PATCH', `${P}/cargos/${cargoMensAna.id}`, tokenOwner, { fechaVencimiento: '2026-02-31' });
  afirmar(patchMala.status === 422, 'Una fecha inexistente (31 de febrero) se rechaza', patchMala.status);
  const patchTexto = await api('PATCH', `${P}/cargos/${cargoMensAna.id}`, tokenOwner, { fechaVencimiento: 'mañana' });
  afirmar(patchTexto.status === 400, 'Una fecha en texto libre se rechaza');
  const vencidos = await api('GET', `${P}/cargos?estado=vencido&porPagina=100`, tokenOwner);
  afirmar(vencidos.data.items.some((c) => c.id === cargoMensAna.id && c.vencido === true), 'El filtro «vencido» incluye el cargo con fecha pasada');
  afirmar(!vencidos.data.items.some((c) => c.id === cargoInscAna.id), 'Un cargo sin vencimiento nunca aparece como vencido');
  const quitar = await api('PATCH', `${P}/cargos/${cargoMensAna.id}`, tokenOwner, { fechaVencimiento: null });
  afirmar(quitar.status === 200, 'Se puede quitar el vencimiento de un cargo');
  const vencidos2 = await api('GET', `${P}/cargos?estado=vencido&porPagina=100`, tokenOwner);
  afirmar(!vencidos2.data.items.some((c) => c.id === cargoMensAna.id), 'Sin vencimiento deja de estar vencido');
  await api('PATCH', `${P}/cargos/${cargoMensAna.id}`, tokenOwner, { fechaVencimiento: '2020-01-01' });

  const pag = await api('GET', `${P}/cargos?porPagina=2&pagina=2`, tokenOwner);
  afirmar(pag.data.items.length === 2 && pag.data.pagina === 2 && pag.data.total >= 9, 'Paginación de cargos', { n: pag.data.items.length, total: pag.data.total });
  const buscar = await api('GET', `${P}/cargos?q=${encodeURIComponent('Dani')}&porPagina=100`, tokenOwner);
  afirmar(buscar.data.items.length > 0 && buscar.data.items.every((c) => c.miembroNombre.includes('Dani')), 'Búsqueda de cargos por jugador');
  const buscarPct = await api('GET', `${P}/cargos?q=${encodeURIComponent('%')}`, tokenOwner);
  afirmar(buscarPct.status === 200 && buscarPct.data.total === 0, 'El carácter % en la búsqueda se trata como texto literal');
  const estadoRaro = await api('GET', `${P}/cargos?estado=inventado&porPagina=100`, tokenOwner);
  afirmar(estadoRaro.status === 200 && estadoRaro.data.total >= 9, 'Un estado desconocido se ignora sin romper');
  const porPaginaGrande = await api('GET', `${P}/cargos?porPagina=9999`, tokenOwner);
  afirmar(porPaginaGrande.status === 200 && porPaginaGrande.data.porPagina === 100, 'El tamaño de página se limita a 100');

  const anulable = (await api('GET', `${P}/cargos?miembroId=${dani.id}&conceptoId=${arbitraje.data.id}`, tokenOwner)).data.items[0];
  const anula = await api('POST', `${P}/cargos/${anulable.id}/anular`, tokenOwner, { motivo: 'Partido suspendido' });
  afirmar(anula.status === 200, 'Un cargo sin abonos se anula');
  const anula2 = await api('POST', `${P}/cargos/${anulable.id}/anular`, tokenOwner, {});
  afirmar(anula2.status === 422 && anula2.msg === 'cargo_ya_anulado', 'No se anula dos veces');
  const parchAnulado = await api('PATCH', `${P}/cargos/${anulable.id}`, tokenOwner, { fechaVencimiento: '2030-01-01' });
  afirmar(parchAnulado.status === 422 && parchAnulado.msg === 'cargo_cerrado', 'Un cargo anulado no se modifica');

  // ==========================================================================
  seccion('8. Pagos: reporte del jugador y validaciones');
  const tasa = 1000;
  const ref1 = `REF-${sufijo}`;
  const sinRef = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 15000, comprobante });
  afirmar(sinRef.status === 422 && sinRef.msg === 'referencia_requerida', 'Pago móvil sin referencia se rechaza', sinRef.data);
  const sinComp = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 15000, referencia: ref1 });
  afirmar(sinComp.status === 422 && sinComp.msg === 'comprobante_requerido', 'El jugador debe adjuntar comprobante en pago móvil', sinComp.data);
  const futuro = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5, fechaPago: manana() });
  afirmar(futuro.status === 422 && futuro.msg === 'fecha_futura', 'No se aceptan pagos con fecha futura');
  const fechaMala = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5, fechaPago: '2026-13-45' });
  afirmar(fechaMala.status === 422 || fechaMala.status === 400, 'Fecha inexistente rechazada', fechaMala.status);
  for (const monto of [0, -5, 'diez']) {
    const r = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: monto });
    afirmar(r.status === 400, `Monto inválido (${JSON.stringify(monto)}) rechazado`, r.status);
  }
  const monedaRara = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'COP', montoPagado: 5 });
  afirmar(monedaRara.status === 400, 'Moneda de pago no soportada rechazada');
  const diminuto = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'VES', montoPagado: 0.01 });
  afirmar(diminuto.status === 422 && diminuto.msg === 'monto_demasiado_pequeno', '0,01 Bs no equivale a ningún centavo: rechazado');
  const aprobarJug = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5, aprobar: true });
  afirmar(aprobarJug.status === 403, 'Un jugador no puede auto-aprobar su pago');
  const tasaJug = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'VES', montoPagado: 5000, tasaManual: 1 });
  afirmar(tasaJug.status === 403, 'Un jugador no puede fijar su propia tasa');
  const ajeno = await api('POST', `${P}/pagos`, tokenJugador, { miembroId: beto.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5 });
  afirmar(ajeno.status === 403 || ajeno.status === 422, 'Un jugador no registra pagos de otro jugador (vía tesorería)', ajeno.status);
  const ajeno2 = await api('POST', `${P}/mis-pagos`, tokenJugador, { miembroId: beto.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5 });
  afirmar(ajeno2.status === 403, 'Un jugador no reporta pagos a nombre de otro');
  const sinFicha = await api('POST', `${P}/mis-pagos`, tokenAfuera, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5 });
  afirmar(sinFicha.status === 403, 'Quien no es del club no reporta pagos');
  const cargoAjeno = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5, cargoIds: [cargosCora.data.items[0].id] });
  afirmar(cargoAjeno.status === 422 && cargoAjeno.msg === 'cargo_no_disponible', 'No se puede apuntar el pago a un cargo de otro jugador');

  const p1 = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 15000, referencia: ref1, comprobante, notas: 'Primera parte' });
  afirmar(p1.status === 201 && p1.data.estado === 'pendiente', 'Ana reporta un pago móvil de 15.000 Bs', p1.data);
  afirmar(p1.data.tasaAplicada === tasa && p1.data.montoBase === 15, 'Convertido a 15 USD con la tasa personalizada de 1000', { tasa: p1.data.tasaAplicada, base: p1.data.montoBase });
  afirmar(typeof p1.data.comprobanteUrl === 'string' && p1.data.comprobanteUrl.length > 0, 'El pago incluye el comprobante');
  const dupe = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 1000, referencia: ref1.toLowerCase(), comprobante });
  afirmar(dupe.status === 422 && dupe.msg === 'referencia_duplicada', 'La misma referencia no se registra dos veces (sin distinguir mayúsculas)');

  const misPagos = await api('GET', `${P}/mis-pagos`, tokenJugador);
  afirmar(misPagos.data.length === 1, 'El jugador ve sus pagos');
  const miPago = await api('GET', `${P}/pagos/${p1.data.id}`, tokenJugador);
  afirmar(miPago.status === 200, 'El jugador consulta el detalle de su pago');
  const pagoDeOtro = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: beto.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 3 });
  const verAjeno = await api('GET', `${P}/pagos/${pagoDeOtro.data.id}`, tokenJugador);
  afirmar(verAjeno.status === 403, 'El jugador no ve el pago de otro jugador');
  const verOtroClub = await api('GET', `${P2}/pagos/${p1.data.id}`, tokenOwner2);
  afirmar(verOtroClub.status === 404, 'Otro club no puede consultar el pago por su id (404)');
  const pagoNoExiste = await api('GET', `${P}/pagos/no-es-un-uuid`, tokenOwner);
  afirmar(pagoNoExiste.status === 404, 'Id inválido de pago: 404');

  // ==========================================================================
  seccion('9. Verificación del tesorero y pago parcial');
  const pendientes = await api('GET', `${P}/pagos?estado=pendiente&porPagina=100`, tokenOwner);
  afirmar(pendientes.data.items.some((p) => p.id === p1.data.id), 'El tesorero ve el pago por verificar');
  const buscaRef = await api('GET', `${P}/pagos?q=${encodeURIComponent(ref1)}`, tokenOwner);
  afirmar(buscaRef.data.total === 1, 'Búsqueda de pagos por referencia');
  // Ana está vinculada: su nombre visible es el de la cuenta del jugador.
  const buscaNombre = await api('GET', `${P}/pagos?q=Jugador&metodo=pago_movil`, tokenOwner);
  afirmar(buscaNombre.data.items.some((p) => p.id === p1.data.id), 'Búsqueda por nombre y filtro de método');

  const aprobJug = await api('POST', `${P}/pagos/${p1.data.id}/aprobar`, tokenJugador, {});
  afirmar(aprobJug.status === 403, 'Un jugador no aprueba pagos');

  const ok1 = await api('POST', `${P}/pagos/${p1.data.id}/aprobar`, tokenOwner, {});
  afirmar(ok1.status === 200 && ok1.data.estado === 'aprobado', 'El tesorero aprueba el pago', ok1.data);
  afirmar(ok1.data.aplicaciones.length === 1 && ok1.data.aplicaciones[0].monto === 15 && ok1.data.aplicaciones[0].descripcion.startsWith('Mensualidad'), 'Se aplica primero al cargo más antiguo (mensualidad)', ok1.data.aplicaciones);
  const tras1 = (await api('GET', `${P}/cargos?miembroId=${ana.id}&porPagina=100`, tokenOwner)).data.items;
  const mens1 = tras1.find((c) => c.id === cargoMensAna.id);
  afirmar(mens1.estado === 'parcial' && mens1.montoPagadoBase === 15 && mens1.saldoBase === 15, 'Pago parcial: la mensualidad queda «parcial» con saldo 15', mens1);

  const espConAbono = await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [{ miembroId: ana.id, descuentoTipo: 'fijo', descuentoValor: 99, motivo: 'prueba' }] });
  afirmar(espConAbono.status === 200 && espConAbono.data.cargosActualizados === 0, 'Un cargo que ya recibió abonos no se reajusta', espConAbono.data);
  const mAna = (await api('GET', `${P}/cargos?miembroId=${ana.id}&conceptoId=${mens.id}`, tokenOwner)).data.items[0];
  afirmar(mAna.montoBase === 30 && mAna.estado === 'parcial', 'Ana sigue con su cargo de 30 en pago parcial', mAna);
  await api('PUT', `${P}/conceptos/${mens.id}/destinatarios`, tokenOwner, { destinatarios: [] });

  const otraVez = await api('POST', `${P}/pagos/${p1.data.id}/aprobar`, tokenOwner, {});
  afirmar(otraVez.status === 422 && otraVez.msg === 'pago_ya_procesado', 'Un pago aprobado no se aprueba dos veces');
  const rechAprobado = await api('POST', `${P}/pagos/${p1.data.id}/rechazar`, tokenOwner, { motivo: 'x' });
  afirmar(rechAprobado.status === 422, 'Un pago aprobado no se rechaza (hay que revertirlo)');

  const efectivo = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: ana.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 15, aprobar: true });
  afirmar(efectivo.status === 201 && efectivo.data.estado === 'aprobado', 'El tesorero registra efectivo y lo aprueba al instante', efectivo.data);
  const tras2 = (await api('GET', `${P}/cargos?miembroId=${ana.id}&porPagina=100`, tokenOwner)).data.items;
  afirmar(tras2.find((c) => c.id === cargoMensAna.id).estado === 'pagado', 'Segundo abono: la mensualidad queda «pagada»');
  afirmar(tras2.find((c) => c.id === cargoInscAna.id).estado === 'pendiente', 'La inscripción sigue pendiente');
  const noVencido = await api('GET', `${P}/cargos?estado=vencido&porPagina=100`, tokenOwner);
  afirmar(!noVencido.data.items.some((c) => c.id === cargoMensAna.id), 'Un cargo pagado no figura como vencido aunque su fecha ya pasó');

  const antes = (await api('GET', `${P}/pagos?miembroId=${ana.id}&porPagina=100`, tokenOwner)).data.total;
  const exceso = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: ana.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 500, aprobar: true });
  afirmar(exceso.status === 422 && exceso.msg === 'pago_excede_la_deuda', 'Un pago mayor a la deuda se rechaza', exceso.data);
  const despues = (await api('GET', `${P}/pagos?miembroId=${ana.id}&porPagina=100`, tokenOwner)).data.total;
  afirmar(antes === despues, 'El pago rechazado por exceso no queda registrado a medias');

  // reparto manual
  const p3 = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 10 });
  const repMalo = await api('POST', `${P}/pagos/${p3.data.id}/aprobar`, tokenOwner, { aplicaciones: [{ cargoId: cargoInscAna.id, monto: 9 }] });
  afirmar(repMalo.status === 422 && repMalo.msg === 'reparto_no_coincide_con_el_pago', 'El reparto manual debe sumar exactamente el pago');
  const repExceso = await api('POST', `${P}/pagos/${p3.data.id}/aprobar`, tokenOwner, { aplicaciones: [{ cargoId: cargoInscAna.id, monto: 50 }] });
  afirmar(repExceso.status === 400 || repExceso.status === 422, 'El reparto no puede exceder el saldo del cargo', repExceso.status);
  const repCerrado = await api('POST', `${P}/pagos/${p3.data.id}/aprobar`, tokenOwner, { aplicaciones: [{ cargoId: cargoMensAna.id, monto: 10 }] });
  afirmar(repCerrado.status === 422 && repCerrado.msg === 'cargo_no_disponible', 'No se aplica un pago a un cargo ya pagado');
  const repOk = await api('POST', `${P}/pagos/${p3.data.id}/aprobar`, tokenOwner, { aplicaciones: [{ cargoId: cargoInscAna.id, monto: 10 }] });
  afirmar(repOk.status === 200 && repOk.data.aplicaciones[0].cargoId === cargoInscAna.id, 'Reparto manual aplicado a la inscripción', repOk.data);

  // sugeridos por el jugador
  const cargoArbAna = (await api('GET', `${P}/cargos?miembroId=${ana.id}&conceptoId=${arbitraje.data.id}`, tokenOwner)).data.items[0];
  const p4 = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 12, cargoIds: [cargoArbAna.id] });
  const ok4 = await api('POST', `${P}/pagos/${p4.data.id}/aprobar`, tokenOwner, {});
  afirmar(ok4.status === 200 && ok4.data.aplicaciones[0].cargoId === cargoArbAna.id, 'El pago respeta el cargo que el jugador indicó (arbitraje)', ok4.data.aplicaciones);

  // rechazo
  const p5 = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'efectivo', monedaPago: 'USD', montoPagado: 5 });
  const rechSin = await api('POST', `${P}/pagos/${p5.data.id}/rechazar`, tokenOwner, { motivo: '   ' });
  afirmar(rechSin.status === 400 || rechSin.status === 422, 'Rechazar exige un motivo');
  const rechOk = await api('POST', `${P}/pagos/${p5.data.id}/rechazar`, tokenOwner, { motivo: 'El comprobante no se lee' });
  afirmar(rechOk.status === 200 && rechOk.data.estado === 'rechazado' && rechOk.data.motivoRechazo === 'El comprobante no se lee', 'Pago rechazado con su motivo');
  const rechDos = await api('POST', `${P}/pagos/${p5.data.id}/rechazar`, tokenOwner, { motivo: 'otra vez' });
  afirmar(rechDos.status === 422, 'Un pago rechazado no se rechaza de nuevo');
  const aprobRech = await api('POST', `${P}/pagos/${p5.data.id}/aprobar`, tokenOwner, {});
  afirmar(aprobRech.status === 422 && aprobRech.msg === 'pago_ya_procesado', 'Un pago rechazado no se aprueba (hay que reportar otro)');
  const refReuso = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 1000, referencia: `RECH-${sufijo}`, comprobante });
  await api('POST', `${P}/pagos/${refReuso.data.id}/rechazar`, tokenOwner, { motivo: 'Monto no coincide' });
  const refReuso2 = await api('POST', `${P}/mis-pagos`, tokenJugador, { metodo: 'pago_movil', monedaPago: 'VES', montoPagado: 1000, referencia: `RECH-${sufijo}`, comprobante });
  afirmar(refReuso2.status === 201, 'La referencia de un pago rechazado puede volver a usarse');
  await api('POST', `${P}/pagos/${refReuso2.data.id}/rechazar`, tokenOwner, { motivo: 'prueba' });

  // reversa
  const revPend = await api('POST', `${P}/pagos/${p3.data.id}/reversar`, tokenOwner, { motivo: 'x' });
  afirmar(revPend.status === 200, 'Se revierte un pago aprobado por error de verificación');
  const trasRev = (await api('GET', `${P}/cargos?miembroId=${ana.id}&porPagina=100`, tokenOwner)).data.items.find((c) => c.id === cargoInscAna.id);
  afirmar(trasRev.estado === 'pendiente' && trasRev.montoPagadoBase === 0, 'La reversa devuelve el saldo al cargo', trasRev);
  const revDos = await api('POST', `${P}/pagos/${p3.data.id}/reversar`, tokenOwner, { motivo: 'otra' });
  afirmar(revDos.status === 422 && revDos.msg === 'solo_se_revierten_pagos_aprobados', 'No se revierte dos veces');
  const revSinMotivo = await api('POST', `${P}/pagos/${ok1.data.id}/reversar`, tokenOwner, {});
  afirmar(revSinMotivo.status === 400, 'La reversa exige motivo');
  const anularConPagos = await api('POST', `${P}/cargos/${cargoArbAna.id}/anular`, tokenOwner, {});
  afirmar(anularConPagos.status === 422 && anularConPagos.msg === 'cargo_con_pagos', 'No se anula un cargo que ya recibió pagos');

  // ==========================================================================
  seccion('10. Tasa manual y cruce de divisas');
  const pVes = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: beto.id, metodo: 'transferencia', monedaPago: 'VES', montoPagado: 9000, referencia: `TR-${sufijo}` });
  afirmar(pVes.status === 201 && pVes.data.montoBase === 9, 'Transferencia de 9.000 Bs a la tasa del club: 9 USD', pVes.data);
  const aprobTasa = await api('POST', `${P}/pagos/${pVes.data.id}/aprobar`, tokenOwner, { tasaManual: 900 });
  afirmar(aprobTasa.status === 200 && aprobTasa.data.tasaAplicada === 900 && aprobTasa.data.montoBase === 10, 'El tesorero fija la tasa acordada (900): 10 USD', aprobTasa.data);
  const tasaMisma = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: beto.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 1, tasaManual: 2 });
  afirmar(tasaMisma.status === 422 && tasaMisma.msg === 'tasa_no_aplica_misma_moneda', 'La tasa manual no aplica cuando se paga en la moneda base');

  const oficial = (await api('GET', `${P}/configuracion`, tokenOwner)).data.oficiales;
  const euro = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: cora.id, metodo: 'efectivo', monedaPago: 'EUR', montoPagado: 10, aprobar: true });
  const esperado = (10 * oficial.EUR.promedio) / oficial.USD.promedio;
  afirmar(euro.status === 201 && cerca(euro.data.montoBase, esperado, 0.02) && euro.data.montoBase > 10, `10 EUR en un club que cobra USD equivalen a ${euro.data.montoBase} USD (cruce oficial)`, { esperado, real: euro.data.montoBase });

  // ==========================================================================
  seccion('11. Concurrencia');
  const dobleAprob = await api('POST', `${P}/pagos`, tokenOwner, { miembroId: dani.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 10 });
  const [r1, r2] = await Promise.all([
    api('POST', `${P}/pagos/${dobleAprob.data.id}/aprobar`, tokenOwner, {}),
    api('POST', `${P}/pagos/${dobleAprob.data.id}/aprobar`, tokenOwner, {}),
  ]);
  afirmar([r1.status, r2.status].sort().join() === '200,422', 'Dos aprobaciones simultáneas del mismo pago: solo una prospera', [r1.status, r2.status]);

  // Dani debe: Mensualidad 30 + Inscripción 40 + Uniforme 25 = 95 (el arbitraje fue anulado); ya pagó 10 → saldo 85.
  // Tres pagos de 40 (120 > 85): caben dos (80) y el tercero excede.
  const trio = [];
  for (let i = 0; i < 3; i++) trio.push((await api('POST', `${P}/pagos`, tokenOwner, { miembroId: dani.id, metodo: 'efectivo', monedaPago: 'USD', montoPagado: 40 })).data.id);
  const resultados = await Promise.all(trio.map((id) => api('POST', `${P}/pagos/${id}/aprobar`, tokenOwner, {})));
  const aprobados = resultados.filter((r) => r.status === 200).length;
  afirmar(aprobados === 2, 'Tres pagos que exceden la deuda aprobados a la vez: solo caben dos', resultados.map((r) => r.status));
  const cargosDani = (await api('GET', `${P}/cargos?miembroId=${dani.id}&porPagina=100`, tokenOwner)).data.items.filter((c) => c.estado !== 'anulado');
  afirmar(cargosDani.every((c) => c.montoPagadoBase <= c.montoBase), 'Ningún cargo queda cobrado de más', cargosDani.map((c) => [c.montoBase, c.montoPagadoBase]));
  afirmar(suma(cargosDani.map((c) => c.montoPagadoBase)) === 90, 'El total abonado de Dani suma exactamente lo aprobado (10 + 40 + 40)', suma(cargosDani.map((c) => c.montoPagadoBase)));

  // ==========================================================================
  seccion('12. Mis cargos (vista del jugador)');
  const mis = await api('GET', `${P}/mis-cargos`, tokenJugador);
  afirmar(mis.status === 200 && mis.data.miembroId === ana.id, 'El jugador ve su ficha y sus cargos');
  const abiertosAna = mis.data.items.filter((c) => c.estado === 'pendiente' || c.estado === 'parcial');
  afirmar(cerca(mis.data.saldoTotalBase, suma(abiertosAna.map((c) => c.saldoBase)), 0.001), 'El saldo total coincide con la suma de sus cargos abiertos', mis.data.saldoTotalBase);
  const misAfuera = await api('GET', `${P}/mis-cargos`, tokenAfuera);
  afirmar(misAfuera.status === 403, 'Quien no es del club no tiene «mis cargos»');
  afirmar(!mis.data.items.some((c) => c.estado === 'anulado'), 'Los cargos anulados no se muestran al jugador');

  // ==========================================================================
  seccion('13. Cambio de moneda con deudas');
  const cambio = await api('PUT', `${P}/configuracion`, tokenOwner, { monedaCobro: 'EUR' });
  afirmar(cambio.status === 422 && cambio.msg === 'hay_cargos_abiertos_en_otra_moneda', 'No se cambia de moneda mientras haya cargos abiertos', cambio.data);

  // ==========================================================================
  seccion('14. Gastos');
  const g1 = await api('POST', `${P}/gastos`, tokenOwner, { concepto: 'Pago de árbitro', categoriaGasto: 'arbitraje', moneda: 'VES', monto: 5000, comprobante });
  afirmar(g1.status === 201 && g1.data.montoBase === 5 && g1.data.tasaAplicada === 1000, 'Gasto en bolívares convertido a USD con la tasa del club (5)', g1.data);
  afirmar(typeof g1.data.comprobanteUrl === 'string', 'El gasto guarda su comprobante');
  const g2 = await api('POST', `${P}/gastos`, tokenOwner, { concepto: 'Alquiler de cancha', categoriaGasto: 'cancha', moneda: 'USD', monto: 20 });
  afirmar(g2.status === 201 && g2.data.montoBase === 20, 'Gasto en dólares sin conversión');
  for (const [cuerpo, esperado, desc] of [
    [{ concepto: 'x', moneda: 'USD', monto: 0 }, 400, 'monto cero'],
    [{ concepto: 'x', moneda: 'USD', monto: -3 }, 400, 'monto negativo'],
    [{ concepto: '', moneda: 'USD', monto: 3 }, 400, 'concepto vacío'],
    [{ concepto: 'x', moneda: 'USD', monto: 3, categoriaGasto: 'lujo' }, 400, 'categoría inexistente'],
    [{ concepto: 'x', moneda: 'USD', monto: 3, fechaGasto: manana() }, 422, 'fecha futura'],
  ]) {
    const r = await api('POST', `${P}/gastos`, tokenOwner, cuerpo);
    afirmar(r.status === esperado, `Gasto inválido (${desc}) → ${esperado}`, r.status);
  }
  const gJug = await api('POST', `${P}/gastos`, tokenJugador, { concepto: 'x', moneda: 'USD', monto: 3 });
  afirmar(gJug.status === 403, 'Un jugador no registra gastos');
  const gList = await api('GET', `${P}/gastos?categoria=cancha`, tokenOwner);
  afirmar(gList.data.total === 1 && gList.data.items[0].id === g2.data.id, 'Filtro de gastos por categoría');
  const gBusca = await api('GET', `${P}/gastos?q=${encodeURIComponent('árbitro')}`, tokenOwner);
  afirmar(gBusca.data.total === 1, 'Búsqueda de gastos por texto');
  const gEdit = await api('PATCH', `${P}/gastos/${g2.data.id}`, tokenOwner, { concepto: 'Alquiler de cancha sintética', notas: 'Fecha 3' });
  afirmar(gEdit.status === 200 && gEdit.data.concepto === 'Alquiler de cancha sintética', 'Gasto editado');
  const gAnula = await api('POST', `${P}/gastos/${g1.data.id}/anular`, tokenOwner);
  afirmar(gAnula.status === 200, 'Gasto anulado');
  const gAnula2 = await api('POST', `${P}/gastos/${g1.data.id}/anular`, tokenOwner);
  afirmar(gAnula2.status === 422 && gAnula2.msg === 'gasto_anulado', 'No se anula dos veces');
  const gEditAnulado = await api('PATCH', `${P}/gastos/${g1.data.id}`, tokenOwner, { notas: 'x' });
  afirmar(gEditAnulado.status === 422, 'Un gasto anulado no se edita');
  const gListado = await api('GET', `${P}/gastos`, tokenOwner);
  afirmar(gListado.data.total === 1, 'Los gastos anulados no aparecen por defecto');
  const gConAnulados = await api('GET', `${P}/gastos?incluirAnulados=true`, tokenOwner);
  afirmar(gConAnulados.data.total === 2, 'Se pueden listar incluyendo anulados');
  const gOtroClub = await api('POST', `${P2}/gastos/${g2.data.id}/anular`, tokenOwner2);
  afirmar(gOtroClub.status === 404, 'No se anula un gasto de otro club (404)');

  // ==========================================================================
  seccion('15. Estadísticas coherentes con los datos');
  const est = await api('GET', `${P}/estadisticas`, tokenOwner);
  const aprob = (await api('GET', `${P}/pagos?estado=aprobado&porPagina=100`, tokenOwner)).data.items;
  const abiertos = [
    ...(await api('GET', `${P}/cargos?estado=pendiente&porPagina=100`, tokenOwner)).data.items,
    ...(await api('GET', `${P}/cargos?estado=parcial&porPagina=100`, tokenOwner)).data.items,
  ];
  const pend = (await api('GET', `${P}/pagos?estado=pendiente&porPagina=100`, tokenOwner)).data.items;
  const venc = abiertos.filter((c) => c.vencido);
  afirmar(est.status === 200 && est.data.moneda === 'USD', 'Estadísticas del mes en la moneda del club');
  afirmar(cerca(est.data.recaudado, suma(aprob.map((p) => p.montoBase))), `Recaudado = suma de pagos aprobados (${est.data.recaudado})`, { api: est.data.recaudado, calc: suma(aprob.map((p) => p.montoBase)) });
  afirmar(cerca(est.data.porCobrar, suma(abiertos.map((c) => c.saldoBase))), `Por cobrar = saldo de cargos abiertos (${est.data.porCobrar})`, { api: est.data.porCobrar, calc: suma(abiertos.map((c) => c.saldoBase)) });
  afirmar(cerca(est.data.vencido, suma(venc.map((c) => c.saldoBase))) && est.data.cargosVencidos === venc.length, 'Vencido y cantidad de cargos vencidos coinciden', { api: est.data.vencido, n: est.data.cargosVencidos });
  afirmar(est.data.pagosPorVerificar === pend.length, 'Pagos por verificar coincide con la lista', est.data.pagosPorVerificar);
  afirmar(cerca(est.data.gastos, 20), 'Gastos del mes: solo los no anulados (20)', est.data.gastos);
  afirmar(cerca(est.data.balance, est.data.recaudado - est.data.gastos), 'Balance = recaudado − gastos');
  afirmar(est.data.equivalenteBs.recaudado !== null && cerca(est.data.equivalenteBs.recaudado, est.data.recaudado * 1000, 0.5), 'Equivalente en bolívares a la tasa del club', est.data.equivalenteBs);
  const estMesVacio = await api('GET', `${P}/estadisticas?mes=2020-01`, tokenOwner);
  afirmar(estMesVacio.status === 200 && estMesVacio.data.recaudado === 0 && estMesVacio.data.gastos === 0, 'Un mes sin movimientos da ceros');
  for (const mala of ['2026-13', '26-01', 'enero', '2026-1']) {
    const r = await api('GET', `${P}/estadisticas?mes=${mala}`, tokenOwner);
    afirmar(r.status === 422, `Mes inválido (${mala}) rechazado`, r.status);
  }

  // ==========================================================================
  console.log(`\n[kancha-test] Resultado: ${exitos} correctas, ${fallos} fallos`);
  process.exit(fallos > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('[kancha-test] Error inesperado:', e);
  process.exit(1);
});
