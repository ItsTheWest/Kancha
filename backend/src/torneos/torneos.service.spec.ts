import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { describe, it } from 'node:test';
import type { ClubesService } from '../clubes/clubes.service';
import type { Database } from '../database/database.module';
import { TorneosService } from './torneos.service';

const CLUB_ORG = '11111111-1111-4111-8111-111111111111';
const CLUB_INVITADO = '22222222-2222-4222-8222-222222222222';
const CLUB_AJENO = '33333333-3333-4333-8333-333333333333';
const TORNEO_ID = '44444444-4444-4444-8444-444444444444';
const USUARIO_ID = '55555555-5555-4555-8555-555555555555';

const torneoMock = {
  id: TORNEO_ID,
  clubOrganizadorId: CLUB_ORG,
  nombre: 'Copa Invitación',
  descripcion: null,
  deporte: 'futbol',
  modalidad: 'liga' as const,
  cantidadEquipos: 4,
  numGrupos: null,
  clasificanPorGrupo: null,
  idaYVuelta: false,
  tercerPuesto: false,
  ptsVictoria: 3,
  ptsEmpate: 1,
  ptsDerrota: 0,
  criteriosDesempate: ['puntos', 'diferencia', 'favor', 'directo'],
  estado: 'inscripcion' as const,
  fechaInicio: null,
  creadoPor: USUARIO_ID,
  creadoEn: new Date(),
  actualizadoEn: new Date(),
};

function crearDbMock(respuestasSelect: unknown[][]) {
  let indice = 0;
  const siguiente = () => Promise.resolve(respuestasSelect[indice++] ?? []);

  const constructorConsulta = () => {
    const cadena = {
      from: () => cadena,
      innerJoin: () => cadena,
      leftJoin: () => cadena,
      where: () => cadena,
      groupBy: () => cadena,
      orderBy: () => {
        const p = siguiente();
        return Object.assign(p, { limit: () => p });
      },
      limit: () => siguiente(),
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => siguiente().then(res, rej),
    };
    return cadena;
  };

  return {
    select: () => constructorConsulta(),
  } as unknown as Database;
}

describe('TorneosService permisos de organizador vs club vinculado', () => {
  it('permite lectura en modo solo lectura al club participante vinculado', async () => {
    const db = crearDbMock([
      [torneoMock], // select torneo en asegurarLecturaTorneo
      [{ id: 'eq-1' }], // select participacion en torneo_equipos
      [{ nombre: 'Club Organizador' }], // nombre organizador
      [
        {
          equipo: {
            id: 'eq-1',
            torneoId: TORNEO_ID,
            esTemporal: false,
            clubId: CLUB_INVITADO,
            categoriaId: null,
            nombre: 'Club Invitado',
            siglas: 'CI',
            colorPrimario: '#2563eb',
            logoUrl: null,
            contactoDelegado: null,
            grupo: null,
            semilla: null,
            jugadoresTemporales: [],
            creadoEn: new Date(),
            actualizadoEn: new Date(),
          },
          clubNombre: 'Club Invitado',
          categoriaNombre: null,
        },
      ], // equipos
      [], // partidos
    ]);

    const clubesService = {
      asegurarMembresiaClub: async () => ({ id: CLUB_INVITADO }),
      asegurarGestionClub: async () => ({ id: CLUB_INVITADO }),
    } as unknown as ClubesService;

    const servicio = new TorneosService(db, clubesService);
    const detalle = await servicio.obtener(CLUB_INVITADO, TORNEO_ID, USUARIO_ID);

    assert.equal(detalle.esOrganizador, false);
    assert.equal(detalle.puedeEditar, false);
    assert.equal(detalle.clubOrganizadorNombre, 'Club Organizador');
    assert.equal(detalle.equipos.length, 1);
  });

  it('bloquea la lectura a un club que no organiza ni participa', async () => {
    const db = crearDbMock([
      [torneoMock],
      [], // no participa en torneo_equipos
    ]);

    const clubesService = {
      asegurarMembresiaClub: async () => ({ id: CLUB_AJENO }),
      asegurarGestionClub: async () => ({ id: CLUB_AJENO }),
    } as unknown as ClubesService;

    const servicio = new TorneosService(db, clubesService);
    await assert.rejects(
      () => servicio.obtener(CLUB_AJENO, TORNEO_ID, USUARIO_ID),
      (err: unknown) => err instanceof ForbiddenException && err.message === 'no_autorizado_torneo',
    );
  });

  it('bloquea la edición cuando un club participante intenta modificar el torneo externo', async () => {
    const db = crearDbMock([[torneoMock]]);
    const clubesService = {
      asegurarMembresiaClub: async () => ({ id: CLUB_INVITADO }),
      asegurarGestionClub: async () => ({ id: CLUB_INVITADO }),
    } as unknown as ClubesService;

    const servicio = new TorneosService(db, clubesService);
    await assert.rejects(
      () => servicio.actualizar(CLUB_INVITADO, TORNEO_ID, USUARIO_ID, { nombre: 'Hack' }),
      (err: unknown) => err instanceof ForbiddenException && err.message === 'solo_organizador_puede_editar',
    );
  });
});
