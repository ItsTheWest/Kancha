'use client';

import { useEffect, useState } from 'react';

interface Diapositiva {
  etiqueta: string;
  titulo: string;
  texto: string;
  arte: 'cancha' | 'plantilla' | 'pizarra';
  /** Foto opcional en /public (ej. '/login/estadio.jpg'). Si existe, reemplaza el dibujo. */
  imagen?: string;
}

const DIAPOSITIVAS: Diapositiva[] = [
  {
    etiqueta: 'Clubes',
    titulo: 'Tu club en una sola cancha',
    texto: 'Administra categorías, miembros y cada detalle de tu institución.',
    arte: 'cancha',
  },
  {
    etiqueta: 'Plantilla',
    titulo: 'Arma tu equipo',
    texto: 'Organiza jugadores y cuerpo técnico por categoría.',
    arte: 'plantilla',
  },
  {
    etiqueta: 'Alineaciones',
    titulo: 'Gana desde la pizarra',
    texto: 'Diseña formaciones tácticas antes de saltar al campo.',
    arte: 'pizarra',
  },
];

const DURACION = 6000;

const JUGADORES: [number, number, number][] = [
  [400, 800, 1],
  [160, 640, 3], [320, 670, 4], [480, 670, 2], [640, 640, 6],
  [220, 480, 8], [400, 520, 5], [580, 480, 10],
  [200, 300, 11], [400, 260, 9], [600, 300, 7],
];

function Arte({ tipo }: { tipo: Diapositiva['arte'] }) {
  return (
    <svg className="carrusel-arte" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="3">
        <rect x="60" y="60" width="680" height="780" />
        <line x1="60" y1="450" x2="740" y2="450" />
        <circle cx="400" cy="450" r="110" />
        <rect x="220" y="60" width="360" height="140" />
        <rect x="220" y="700" width="360" height="140" />
      </g>

      {tipo === 'cancha' && (
        <g>
          <circle cx="400" cy="450" r="210" fill="#e10600" fillOpacity="0.22" />
          <path d="M330 270h60l-35 150 135-150h80L430 425l90 185h-75l-65-135-35 38-22 97h-60z" fill="#fff" fillOpacity="0.92" />
        </g>
      )}

      {tipo === 'plantilla' && (
        <g fontFamily="Impact, 'Arial Narrow', sans-serif" textAnchor="middle">
          {[
            { x: 210, y: 270, n: 7, c: '#161616' },
            { x: 590, y: 270, n: 9, c: '#161616' },
            { x: 400, y: 230, n: 10, c: '#e10600' },
          ].map((j) => (
            <g key={j.n} transform={`translate(${j.x} ${j.y})`}>
              <path d="M-55 0-120 40-95 110-65 95V270H65V95l30 15 25-70L55 0Q0 45-55 0Z" fill={j.c} stroke="#fff" strokeOpacity="0.7" strokeWidth="4" />
              <text y="185" fontSize="100" fill="#fff">{j.n}</text>
            </g>
          ))}
        </g>
      )}

      {tipo === 'pizarra' && (
        <g fontFamily="system-ui, sans-serif" fontWeight="700" textAnchor="middle">
          <path d="M400 520Q300 400 200 300M200 300Q290 200 400 260M580 480Q660 400 600 300" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="12 12" strokeOpacity="0.75" />
          {JUGADORES.map(([x, y, n]) => (
            <g key={n}>
              <circle cx={x} cy={y} r="28" fill={n === 1 ? '#fff' : '#e10600'} />
              <text x={x} y={y + 8} fontSize="23" fill={n === 1 ? '#000' : '#fff'}>{n}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export function CarruselMarca() {
  const [activa, setActiva] = useState(0);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (pausado || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const temporizador = setTimeout(() => setActiva((i) => (i + 1) % DIAPOSITIVAS.length), DURACION);
    return () => clearTimeout(temporizador);
  }, [activa, pausado]);

  return (
    <aside
      className="login-visual"
      aria-roledescription="carrusel"
      aria-label="Novedades de Kancha"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className="carrusel">
        {DIAPOSITIVAS.map((d, i) => (
          <div key={d.titulo} className={`carrusel-diapositiva${i === activa ? ' activa' : ''}`} aria-hidden={i !== activa}>
            {d.imagen ? <img className="carrusel-arte" src={d.imagen} alt="" /> : <Arte tipo={d.arte} />}
            <div className="carrusel-sombra" />
            <div className="carrusel-texto">
              <span className="carrusel-etiqueta">{d.etiqueta}</span>
              <h2>{d.titulo}</h2>
              <p>{d.texto}</p>
            </div>
          </div>
        ))}
        <div className="carrusel-controles">
          {DIAPOSITIVAS.map((d, i) => (
            <button
              key={d.titulo}
              type="button"
              className={i === activa ? 'activo' : undefined}
              onClick={() => setActiva(i)}
              aria-label={`Ver: ${d.titulo}`}
              aria-current={i === activa}
            >
              <span />
              {d.etiqueta}
            </button>
          ))}
        </div>
      </div>
      <div className="carrusel-filo" aria-hidden="true" />
    </aside>
  );
}
