export type DeporteCancha =
  | 'futbol'
  | 'baloncesto'
  | 'beisbol'
  | 'voleibol'
  | 'tenis'
  | 'padel'
  | 'otro';

export function normalizarDeporteCancha(deporte?: string | null): DeporteCancha {
  const norm = (deporte ?? '').toLowerCase().trim();
  if (
    norm === 'futbol' ||
    norm === 'baloncesto' ||
    norm === 'beisbol' ||
    norm === 'voleibol' ||
    norm === 'tenis' ||
    norm === 'padel'
  ) {
    return norm;
  }
  return 'futbol';
}

export function claseCanchaDeporte(deporte?: string | null): string {
  return `cancha-deporte--${normalizarDeporteCancha(deporte)}`;
}

/**
 * Icono de jugador en forma de camiseta/dorsal deportivo para representar
 * cada posición táctica sobre la cancha.
 */
export function IconoJugadorCancha({
  asignado = false,
  dorsal,
  size = 34,
}: {
  asignado?: boolean;
  dorsal?: string | null;
  size?: number;
}) {
  const textoDorsal = dorsal?.trim() ?? '';

  return (
    <svg
      viewBox="0 0 36 36"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="kancha-icono-jugador"
    >
      {/* Silueta de camiseta / dorsal deportivo */}
      <path
        d="M11.5 5.2 4.2 9.4 2.2 15.8 7.4 17.8 8.6 13.6V31.5H27.4V13.6L28.6 17.8 33.8 15.8 31.8 9.4 24.5 5.2C22.9 7.6 20.6 8.8 18 8.8C15.4 8.8 13.1 7.6 11.5 5.2Z"
        fill={asignado ? 'var(--color-club-primario, #e10600)' : 'rgba(12, 18, 28, 0.88)'}
        stroke="#ffffff"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Cuello deportivo */}
      <path
        d="M12.4 5.5A6.1 6.1 0 0 0 23.6 5.5"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity={asignado ? 0.92 : 0.72}
      />
      {/* Franja sutil o número de dorsal */}
      {asignado && textoDorsal ? (
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          fill="var(--color-texto-boton-primario, #ffffff)"
          fontSize={textoDorsal.length > 2 ? '9.5' : '11.5'}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="-0.03em"
        >
          {textoDorsal}
        </text>
      ) : (
        <path
          d="M13 15.5H23M15 21H21"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/**
 * Líneas y geometría de cancha adaptadas al deporte del club.
 * ViewBox vertical (300x400) compatible con coordenadas x/y en porcentaje (0..100).
 */
export function CanchaDeporteSVG({ deporte }: { deporte?: string | null }) {
  const tipo = normalizarDeporteCancha(deporte);

  if (tipo === 'baloncesto') {
    return (
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
        {/* Perímetro */}
        <rect x="12" y="12" width="276" height="376" fill="none" stroke="#ffffff" strokeWidth="2.2" />
        {/* Pintura / zona superior e inferior */}
        <rect x="108" y="12" width="84" height="76" fill="rgba(18, 42, 82, 0.46)" stroke="#ffffff" strokeWidth="2" />
        <rect x="108" y="312" width="84" height="76" fill="rgba(18, 42, 82, 0.46)" stroke="#ffffff" strokeWidth="2" />
        {/* Círculos de tiro libre */}
        <circle cx="150" cy="88" r="28" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="150" cy="312" r="28" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        {/* Media cancha y círculo central */}
        <line x1="12" y1="200" x2="288" y2="200" stroke="#ffffff" strokeWidth="2.2" />
        <circle cx="150" cy="200" r="34" fill="rgba(18, 42, 82, 0.28)" stroke="#ffffff" strokeWidth="2" />
        <circle cx="150" cy="200" r="10" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        {/* Líneas de 3 puntos */}
        <path d="M 36 12 L 36 56 A 114 98 0 0 0 264 56 L 264 12" fill="none" stroke="#ffffff" strokeWidth="2" />
        <path d="M 36 388 L 36 344 A 114 98 0 0 1 264 344 L 264 388" fill="none" stroke="#ffffff" strokeWidth="2" />
        {/* Tableros y aros */}
        <line x1="130" y1="22" x2="170" y2="22" stroke="#ffffff" strokeWidth="2.6" />
        <circle cx="150" cy="30" r="5.5" fill="none" stroke="#fb923c" strokeWidth="2" />
        <line x1="130" y1="378" x2="170" y2="378" stroke="#ffffff" strokeWidth="2.6" />
        <circle cx="150" cy="370" r="5.5" fill="none" stroke="#fb923c" strokeWidth="2" />
      </svg>
    );
  }

  if (tipo === 'beisbol') {
    return (
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
        {/* Sector de tierra del infield */}
        <path d="M 150 368 L 42 224 Q 150 132 258 224 Z" fill="#9c6137" opacity="0.88" />
        {/* Grama interna del diamante */}
        <polygon points="150,336 86,252 150,180 214,252" fill="#1b6f35" />
        {/* Líneas de foul y barda exterior */}
        <path d="M 14 148 Q 150 -62 286 148" fill="none" stroke="#ffffff" strokeWidth="2.4" opacity="0.9" />
        <line x1="150" y1="354" x2="14" y2="148" stroke="#ffffff" strokeWidth="2" />
        <line x1="150" y1="354" x2="286" y2="148" stroke="#ffffff" strokeWidth="2" />
        {/* Montículo del lanzador */}
        <circle cx="150" cy="256" r="15" fill="#9c6137" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
        <rect x="144" y="254" width="12" height="3.5" fill="#ffffff" rx="1" />
        {/* Círculo de home plate */}
        <circle cx="150" cy="352" r="18" fill="#9c6137" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" />
        <polygon points="150,358 143,352 143,345 157,345 157,352" fill="#ffffff" />
        {/* Almohadillas 1B, 2B, 3B */}
        <rect x="214" y="246" width="10" height="10" fill="#ffffff" transform="rotate(45 219 251)" />
        <rect x="145" y="168" width="10" height="10" fill="#ffffff" transform="rotate(45 150 173)" />
        <rect x="76" y="246" width="10" height="10" fill="#ffffff" transform="rotate(45 81 251)" />
      </svg>
    );
  }

  if (tipo === 'voleibol') {
    return (
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
        {/* Área de juego terracota dentro de banda azul */}
        <rect x="34" y="26" width="232" height="348" fill="#d46534" stroke="#ffffff" strokeWidth="2.5" />
        {/* Líneas de ataque (3 metros) */}
        <line x1="34" y1="142" x2="266" y2="142" stroke="#ffffff" strokeWidth="2" />
        <line x1="34" y1="258" x2="266" y2="258" stroke="#ffffff" strokeWidth="2" />
        <line x1="20" y1="142" x2="34" y2="142" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="3 3" />
        <line x1="266" y1="142" x2="280" y2="142" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="3 3" />
        <line x1="20" y1="258" x2="34" y2="258" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="3 3" />
        <line x1="266" y1="258" x2="280" y2="258" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="3 3" />
        {/* Red central */}
        <line x1="22" y1="200" x2="278" y2="200" stroke="#ffffff" strokeWidth="3.6" />
        <line x1="22" y1="197" x2="278" y2="197" stroke="rgba(255,255,255,0.65)" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="24" cy="200" r="4" fill="#ffffff" />
        <circle cx="276" cy="200" r="4" fill="#ffffff" />
      </svg>
    );
  }

  if (tipo === 'tenis') {
    return (
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
        {/* Pista interior azul Grand Slam */}
        <rect x="34" y="26" width="232" height="348" fill="#1e62b5" stroke="#ffffff" strokeWidth="2.2" />
        {/* Pasillos de dobles / líneas de singles */}
        <line x1="62" y1="26" x2="62" y2="374" stroke="#ffffff" strokeWidth="1.8" />
        <line x1="238" y1="26" x2="238" y2="374" stroke="#ffffff" strokeWidth="1.8" />
        {/* Cuadros de saque */}
        <line x1="62" y1="114" x2="238" y2="114" stroke="#ffffff" strokeWidth="1.8" />
        <line x1="62" y1="286" x2="238" y2="286" stroke="#ffffff" strokeWidth="1.8" />
        <line x1="150" y1="114" x2="150" y2="286" stroke="#ffffff" strokeWidth="1.8" />
        {/* Marcas centrales de fondo */}
        <line x1="150" y1="26" x2="150" y2="36" stroke="#ffffff" strokeWidth="1.8" />
        <line x1="150" y1="364" x2="150" y2="374" stroke="#ffffff" strokeWidth="1.8" />
        {/* Red central */}
        <line x1="22" y1="200" x2="278" y2="200" stroke="#ffffff" strokeWidth="3.2" />
        <line x1="22" y1="197" x2="278" y2="197" stroke="rgba(255,255,255,0.65)" strokeWidth="1" strokeDasharray="3 3" />
      </svg>
    );
  }

  if (tipo === 'padel') {
    return (
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
        {/* Perímetro panorámico cristal */}
        <rect
          x="26"
          y="22"
          width="248"
          height="356"
          fill="rgba(20, 89, 168, 0.35)"
          stroke="rgba(186, 230, 253, 0.9)"
          strokeWidth="3"
        />
        {/* Marcas modulares de los cristales */}
        <line x1="150" y1="22" x2="150" y2="30" stroke="rgba(186, 230, 253, 0.7)" strokeWidth="2" />
        <line x1="150" y1="370" x2="150" y2="378" stroke="rgba(186, 230, 253, 0.7)" strokeWidth="2" />
        {/* Líneas de servicio */}
        <line x1="26" y1="88" x2="274" y2="88" stroke="#ffffff" strokeWidth="2" />
        <line x1="26" y1="312" x2="274" y2="312" stroke="#ffffff" strokeWidth="2" />
        {/* Línea central de saque */}
        <line x1="150" y1="88" x2="150" y2="312" stroke="#ffffff" strokeWidth="2" />
        {/* Red central */}
        <line x1="18" y1="200" x2="282" y2="200" stroke="#ffffff" strokeWidth="3.4" />
        <line x1="18" y1="197" x2="282" y2="197" stroke="rgba(255,255,255,0.6)" strokeWidth="1" strokeDasharray="3 3" />
      </svg>
    );
  }

  // Fútbol / fallback
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="cancha-deporte__svg" aria-hidden="true">
      <rect x="10" y="10" width="280" height="380" fill="none" stroke="#ffffff" strokeWidth="2" />
      <line x1="10" y1="200" x2="290" y2="200" stroke="#ffffff" strokeWidth="2" />
      <circle cx="150" cy="200" r="36" fill="none" stroke="#ffffff" strokeWidth="2" />
      <circle cx="150" cy="200" r="3" fill="#ffffff" />
      {/* Áreas grandes y chicas */}
      <rect x="74" y="10" width="152" height="58" fill="none" stroke="#ffffff" strokeWidth="2" />
      <rect x="110" y="10" width="80" height="22" fill="none" stroke="#ffffff" strokeWidth="2" />
      <path d="M 118 68 A 38 26 0 0 0 182 68" fill="none" stroke="#ffffff" strokeWidth="1.8" />
      <rect x="74" y="332" width="152" height="58" fill="none" stroke="#ffffff" strokeWidth="2" />
      <rect x="110" y="368" width="80" height="22" fill="none" stroke="#ffffff" strokeWidth="2" />
      <path d="M 118 332 A 38 26 0 0 1 182 332" fill="none" stroke="#ffffff" strokeWidth="1.8" />
      {/* Córners */}
      <path d="M 10 22 A 12 12 0 0 0 22 10" fill="none" stroke="#ffffff" strokeWidth="1.6" />
      <path d="M 278 10 A 12 12 0 0 0 290 22" fill="none" stroke="#ffffff" strokeWidth="1.6" />
      <path d="M 10 378 A 12 12 0 0 1 22 390" fill="none" stroke="#ffffff" strokeWidth="1.6" />
      <path d="M 278 390 A 12 12 0 0 1 290 378" fill="none" stroke="#ffffff" strokeWidth="1.6" />
    </svg>
  );
}
