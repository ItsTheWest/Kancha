// Test E2E de creación y edición completa de club con personalización de colores y fondo blanco

const BASE_URL = process.env.API_URL || 'http://localhost:53001';

function afirmar(condicion, mensaje, detalle = '') {
  if (!condicion) {
    console.error(`❌ FALLÓ: ${mensaje}`, detalle);
    process.exit(1);
  }
  console.log(`✅ OK: ${mensaje}`);
}

async function ejecutar() {
  console.log('--- Iniciando verificación de Modificación de Club y Color de Fondo ---');

  const random = Math.floor(1000000 + Math.random() * 9000000);
  const email = `propietario_${random}@kancha.test`;
  const contrasena = 'Password123!';
  const cedula = `V${random}`;

  // 1. Registro de usuario con rol propietario
  console.log('\n1. Registro de usuario propietario');
  const resReg = await fetch(`${BASE_URL}/auth/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      correo: email,
      contrasena,
      cedula,
      nombres: 'Carlos',
      apellidos: 'Pérez',
      rol: 'propietario',
    }),
  });

  const dataReg = await resReg.json();
  afirmar(resReg.status === 201, 'Registro exitoso (HTTP 201)', dataReg);
  const token = dataReg.accessToken;
  afirmar(Boolean(token), 'Access token obtenido');

  // 2. Creación inicial del club
  console.log('\n2. Creación de club inicial');
  const clubInicial = {
    nombre: `Club Inicial ${random}`,
    deporte: 'futbol',
    ciudad: 'Caracas',
    colorPrimario: '#10b981',
    colorSecundario: '#0f172a',
    colorAcento: '#34d399',
    colorFondo: '#0b0f14',
  };

  const resClub = await fetch(`${BASE_URL}/clubes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(clubInicial),
  });

  const dataClub = await resClub.json();
  afirmar(resClub.status === 201, 'Creación de club exitosa (HTTP 201)', dataClub);
  const clubId = dataClub.id;
  afirmar(Boolean(clubId), 'ID de club generado');
  afirmar(dataClub.colorFondo === '#0b0f14', 'Color de fondo inicial verificado');

  // 3. Modificar datos y colores del club (PATCH con modo blanco/claro)
  console.log('\n3. Modificar datos y colores del club');
  const nuevosColores = {
    nombre: 'Halcones Dorados BBC',
    deporte: 'beisbol',
    ciudad: 'Maracay',
    colorPrimario: '#f59e0b',
    colorSecundario: '#1e3a8a',
    colorAcento: '#fde68a',
    colorFondo: '#ffffff',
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
  afirmar(resPatch.status === 200, 'Modificación de club exitosa (HTTP 200)', dataPatch);
  afirmar(dataPatch.nombre === 'Halcones Dorados BBC', 'Nombre actualizado verificado');
  afirmar(dataPatch.deporte === 'beisbol', 'Deporte actualizado verificado');
  afirmar(dataPatch.ciudad === 'Maracay', 'Ciudad actualizada verificada');
  afirmar(dataPatch.colorPrimario === '#f59e0b', 'Color primario actualizado verificado');
  afirmar(dataPatch.colorSecundario === '#1e3a8a', 'Color secundario (header) actualizado verificado');
  afirmar(dataPatch.colorAcento === '#fde68a', 'Color acento actualizado verificado');
  afirmar(dataPatch.colorFondo === '#ffffff', 'Color de fondo blanco actualizado verificado');

  // 4. Verificar en mis-clubes que los cambios persistan
  console.log('\n4. Verificación de persistencia en mis-clubes');
  const resMisClubes = await fetch(`${BASE_URL}/clubes/mis-clubes`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const misClubes = await resMisClubes.json();
  const clubActualizado = misClubes.find((c) => c.id === clubId);
  afirmar(Boolean(clubActualizado), 'Club listado en mis-clubes');
  afirmar(clubActualizado.colorPrimario === '#f59e0b', 'Color primario persiste correctamente');
  afirmar(clubActualizado.colorSecundario === '#1e3a8a', 'Color secundario (header) persiste correctamente');
  afirmar(clubActualizado.colorFondo === '#ffffff', 'Color de fondo blanco persiste correctamente');
  afirmar(clubActualizado.nombre === 'Halcones Dorados BBC', 'Nombre persiste correctamente');

  console.log('\n🎉 ¡TODAS LAS PRUEBAS DE EDICIÓN Y FONDO BLANCO PASARON CON ÉXITO!\n');
}

ejecutar().catch((err) => {
  console.error('Error inesperado:', err);
  process.exit(1);
});
