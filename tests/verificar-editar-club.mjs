// Test E2E de creación y edición completa de club con fondo gris perla y subida de logo data URL

const BASE_URL = process.env.API_URL || 'http://localhost:53001';

function afirmar(condicion, mensaje, detalle = '') {
  if (!condicion) {
    console.error(`❌ FALLÓ: ${mensaje}`, detalle);
    process.exit(1);
  }
  console.log(`✅ OK: ${mensaje}`);
}

async function ejecutar() {
  console.log('--- Iniciando verificación de Modificación de Club y Color Gris Perla ---');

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

  // 3. Modificar datos y colores del club con fondo Gris Perla y Data URL grande
  console.log('\n3. Modificar datos, logo Data URL y fondo Gris Perla');
  // Simular logo en base64 de más de 1000 caracteres (lo que antes rompía con @MaxLength(500))
  const logoDataUrl = 'data:image/png;base64,' + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfgH5b5KfaQAAAABJRU5ErkJggg=='.repeat(50);

  const nuevosColores = {
    nombre: 'Halcones Dorados BBC',
    deporte: 'beisbol',
    ciudad: 'Maracay',
    logoUrl: logoDataUrl,
    colorPrimario: '#cfb73f',
    colorSecundario: '#1f367a',
    colorAcento: '#f07070',
    colorFondo: '#f8fafc', // Gris Perla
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
  afirmar(dataPatch.colorPrimario === '#cfb73f', 'Color primario actualizado verificado');
  afirmar(dataPatch.colorSecundario === '#1f367a', 'Color secundario (header) verificado');
  afirmar(dataPatch.colorAcento === '#f07070', 'Color acento verificado');
  afirmar(dataPatch.colorFondo === '#f8fafc', 'Color de fondo Gris Perla verificado');
  afirmar(Boolean(dataPatch.logoUrl && dataPatch.logoUrl.length > 1000), 'Logo en Data URL grande persistido correctamente');

  // 4. Verificar en mis-clubes que los cambios persistan
  console.log('\n4. Verificación de persistencia en mis-clubes');
  const resMisClubes = await fetch(`${BASE_URL}/clubes/mis-clubes`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const misClubes = await resMisClubes.json();
  const clubActualizado = misClubes.find((c) => c.id === clubId);
  afirmar(Boolean(clubActualizado), 'Club listado en mis-clubes');
  afirmar(clubActualizado.colorPrimario === '#cfb73f', 'Color primario persiste correctamente');
  afirmar(clubActualizado.colorSecundario === '#1f367a', 'Color secundario (header) persiste correctamente');
  afirmar(clubActualizado.colorFondo === '#f8fafc', 'Color de fondo Gris Perla persiste correctamente');
  afirmar(clubActualizado.nombre === 'Halcones Dorados BBC', 'Nombre persiste correctamente');

  console.log('\n🎉 ¡TODAS LAS PRUEBAS DE EDICIÓN, LOGO DATA URL Y FONDO GRIS PERLA PASARON CON ÉXITO!\n');
}

ejecutar().catch((err) => {
  console.error('Error inesperado:', err);
  process.exit(1);
});
