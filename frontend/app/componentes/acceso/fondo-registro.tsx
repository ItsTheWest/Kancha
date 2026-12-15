'use client';

/** Fondo arquitectónico táctico para la vista centrada de registro. */
export function FondoRegistro() {
  return (
    <div className="registro-fondo" aria-hidden="true">
      <div className="registro-fondo__grilla" />
      <div className="registro-fondo__resplandor" />

      <svg
        className="registro-fondo__cancha"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Líneas diagonales dinámicas acordes al lenguaje visual del acceso */}
        <g stroke="currentColor" strokeOpacity="0.06" strokeWidth="1.5">
          <line x1="-120" y1="900" x2="420" y2="0" />
          <line x1="1020" y1="900" x2="1560" y2="0" />
        </g>
        <line x1="-100" y1="900" x2="440" y2="0" stroke="#e10600" strokeOpacity="0.22" strokeWidth="2" />
        <line x1="1000" y1="900" x2="1540" y2="0" stroke="#e10600" strokeOpacity="0.16" strokeWidth="2" />

        {/* Geometría táctica de cancha */}
        <g fill="none" stroke="currentColor" strokeOpacity="0.075" strokeWidth="2">
          <rect x="140" y="70" width="1160" height="760" rx="4" />
          <line x1="720" y1="70" x2="720" y2="830" />
          <circle cx="720" cy="450" r="140" />
          <circle cx="720" cy="450" r="5" fill="currentColor" fillOpacity="0.14" />

          {/* Áreas izquierda y derecha */}
          <rect x="140" y="250" width="180" height="400" />
          <rect x="140" y="340" width="68" height="220" />
          <path d="M320 375a95 95 0 0 1 0 150" />

          <rect x="1120" y="250" width="180" height="400" />
          <rect x="1232" y="340" width="68" height="220" />
          <path d="M1120 375a95 95 0 0 0 0 150" />

          {/* Córners */}
          <path d="M140 94a24 24 0 0 0 24-24" />
          <path d="M1276 70a24 24 0 0 0 24 24" />
          <path d="M140 806a24 24 0 0 1 24 24" />
          <path d="M1276 830a24 24 0 0 1 24-24" />
        </g>

        {/* Puntos tácticos sutiles en las bandas */}
        <g fill="#e10600" fillOpacity="0.35">
          <circle cx="240" cy="180" r="3" />
          <circle cx="1200" cy="720" r="3" />
          <circle cx="460" cy="740" r="2.5" />
          <circle cx="980" cy="160" r="2.5" />
        </g>
      </svg>

      <div className="registro-fondo__marca-sup">KANCHA // REGISTRO_ATLETA</div>
      <div className="registro-fondo__marca-inf">TEMPORADA 2026 · GESTIÓN DEPORTIVA</div>
    </div>
  );
}
