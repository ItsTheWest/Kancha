/**
 * Prueba de integración: Modificación de Club y Colores Institucionales
 */
const BASE_URL = process.env.TEST_API_URL ?? 'http://localhost:53001';

function afirmar(condicion, mensaje) {
  if (!condicion) {
    console.error(`  ✗ FALLO: ${mensaje}`);
    process.exitCode = 1;
    throw new Error(mensaje);
  }
  console.log(`  ✓ ${mensaje}`);
}

async function ejecutar() {
  console.log(`[kancha-test] Probando modificación de club y colores en ${BASE_URL}...\n`);

  // 1. Crear usuario de prueba
  const timestamp = Date.now();
  const correo = `owner_${timestamp}@kanchatest.com`;
  const cedula = `V${Math.floor(10000000 + Math.random() * 80000000)}`;

  const resReg = await fetch(`${BASE_URL}/auth/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombres: 'Owner',
      apellidos: 'Prueba',
      correo,
      cedula,
      rol: 'propietario',
      contrasena: 'ClaveSegura123!',
    }),
  });

  const dataReg = await resReg.json();
  afirmar(resReg.status === 201, 'Usuario registrado con éxito (HTTP 201)');
  const token = dataReg.accessToken;

  // 2. Crear club con colores iniciales
  console.log('\n2. Creación de club inicial');
  const resCrear = await fetch(`${BASE_URL}/clubes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      nombre: 'Club Halcones FC',
      deporte: 'futbol',
      ciudad: 'Caracas',
      colorPrimario: '#3ecf8e',
      colorSecundario: '#1f7a52',
      colorAcento: '#6ef0b0',
    }),
  });

  const dataCrear = await resCrear.json();
  afirmar(resCrear.status === 201, 'Club creado exitosamente');
  afirmar(dataCrear.nombre === 'Club Halcones FC', 'Nombre inicial verificado');
  afirmar(dataCrear.colorPrimario === '#3ecf8e', 'Color primario inicial verificado');
  const clubId = dataCrear.id;

  // 3. Modificar datos y colores del club (PATCH)
  console.log('\n3. Modificar datos y colores del club');
  const nuevosColores = {
    nombre: 'Halcones Dorados BBC',
    deporte: 'beisbol',
    ciudad: 'Maracay',
    colorPrimario: '#f59e0b',
    colorSecundario: '#78350f',
    colorAcento: '#fde68a',
  };

  const resPatch = await fetch(`${BASE_URL}/clubes/${clubId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(nuevosColores),
  });

  const dataPatch = await resPatch.json();
  afirmar(resPatch.status === 200, 'Modificación de club exitosa (HTTP 200)');
  afirmar(dataPatch.nombre === 'Halcones Dorados BBC', 'Nombre actualizado verificado');
  afirmar(dataPatch.deporte === 'beisbol', 'Deporte actualizado verificado');
  afirmar(dataPatch.ciudad === 'Maracay', 'Ciudad actualizada verificada');
  afirmar(dataPatch.colorPrimario === '#f59e0b', 'Color primario actualizado verificado');
  afirmar(dataPatch.colorSecundario === '#78350f', 'Color secundario actualizado verificado');
  afirmar(dataPatch.colorAcento === '#fde68a', 'Color acento actualizado verificado');

  // 4. Verificar en mis-clubes que los cambios persistan
  console.log('\n4. Verificación de persistencia en mis-clubes');
  const resMisClubes = await fetch(`${BASE_URL}/clubes/mis-clubes`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const misClubes = await resMisClubes.json();
  const clubActualizado = misClubes.find((c) => c.id === clubId);
  afirmar(Boolean(clubActualizado), 'Club listado en mis-clubes');
  afirmar(clubActualizado.colorPrimario === '#f59e0b', 'Color primario persiste correctamente');
  afirmar(clubActualizado.nombre === 'Halcones Dorados BBC', 'Nombre persiste correctamente');

  console.log('\n========================================');
  console.log('Resultado: Todas las pruebas de modificación superadas con éxito.');
  console.log('========================================\n');
}

ejecutar().catch((err) => {
  console.error('Error durante la ejecución del test:', err);
  process.exit(1);
});
