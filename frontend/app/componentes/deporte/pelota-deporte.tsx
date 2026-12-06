export type DeporteOpcion =
  | 'futbol'
  | 'baloncesto'
  | 'beisbol'
  | 'voleibol'
  | 'tenis'
  | 'padel'
  | 'otro';

export interface InfoDeporte {
  valor: DeporteOpcion;
  nombre: string;
  sub: string;
  acento: string;
}

export const OPCIONES_DEPORTES: InfoDeporte[] = [
  { valor: 'futbol', nombre: 'Fútbol', sub: '11 · F7 · Futsal', acento: '#22c55e' },
  { valor: 'baloncesto', nombre: 'Baloncesto', sub: '5 vs 5 · 3x3', acento: '#f97316' },
  { valor: 'beisbol', nombre: 'Béisbol', sub: 'Diamante', acento: '#ef4444' },
  { valor: 'voleibol', nombre: 'Voleibol', sub: 'Pista · Playa', acento: '#3b82f6' },
  { valor: 'tenis', nombre: 'Tenis', sub: 'Singles · Dobles', acento: '#84cc16' },
  { valor: 'padel', nombre: 'Pádel', sub: 'Parejas', acento: '#06b6d4' },
  { valor: 'otro', nombre: 'Otro deporte', sub: 'Otras disciplinas', acento: '#a855f7' },
];

export function etiquetaDeporte(valor?: string | null): string {
  const encontrado = OPCIONES_DEPORTES.find((d) => d.valor === valor);
  return encontrado ? encontrado.nombre : 'Sin especificar';
}

export function PelotaDeporteSVG({
  deporte,
  size = 34,
}: {
  deporte: DeporteOpcion | string;
  size?: number;
}) {
  switch (deporte) {
    case 'futbol':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <defs>
            <radialGradient id="pelota-futbol" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="75%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="15.5" fill="url(#pelota-futbol)" stroke="#0f172a" strokeWidth="1.4" />
          <polygon points="18,12.2 23.4,16.1 21.3,22.4 14.7,22.4 12.6,16.1" fill="#0f172a" />
          <path d="M18 12.2V7.2M23.4 16.1l4.4-1.5M21.3 22.4l2.8 4.1M14.7 22.4l-2.8 4.1M12.6 16.1l-4.4-1.5" stroke="#0f172a" strokeWidth="1.3" strokeLinecap="round" />
          <polygon points="18,2.6 21.5,6.8 18,8 14.5,6.8" fill="#0f172a" />
          <polygon points="32.6,13.4 27.6,14.8 29,19.3 33.4,18.2" fill="#0f172a" />
          <polygon points="3.4,13.4 8.4,14.8 7,19.3 2.6,18.2" fill="#0f172a" />
          <polygon points="27.2,30.2 23.9,26.1 27.6,24.1 30.2,27.5" fill="#0f172a" />
          <polygon points="8.8,30.2 12.1,26.1 8.4,24.1 5.8,27.5" fill="#0f172a" />
        </svg>
      );

    case 'baloncesto':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <defs>
            <radialGradient id="pelota-basket" cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="45%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#9a3412" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="15.5" fill="url(#pelota-basket)" stroke="#431407" strokeWidth="1.3" />
          <line x1="18" y1="2.5" x2="18" y2="33.5" stroke="#271104" strokeWidth="1.45" />
          <line x1="2.5" y1="18" x2="33.5" y2="18" stroke="#271104" strokeWidth="1.45" />
          <path d="M8.2 6.2a16 16 0 0 1 0 23.6" fill="none" stroke="#271104" strokeWidth="1.45" />
          <path d="M27.8 6.2a16 16 0 0 0 0 23.6" fill="none" stroke="#271104" strokeWidth="1.45" />
        </svg>
      );

    case 'beisbol':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <defs>
            <radialGradient id="pelota-beisbol" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="72%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="15.5" fill="url(#pelota-beisbol)" stroke="#64748b" strokeWidth="1.2" />
          <path d="M9.6 5.4c3.8 4.4 3.8 20.8 0 25.2" fill="none" stroke="#e10600" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M26.4 5.4c-3.8 4.4-3.8 20.8 0 25.2" fill="none" stroke="#e10600" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M9.2 9.2l2.3-1M10.4 13.4l2.4-.5M10.8 18l2.5 0M10.4 22.6l2.4.5M9.2 26.8l2.3 1"
            stroke="#e10600"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M26.8 9.2l-2.3-1M25.6 13.4l-2.4-.5M25.2 18l-2.5 0M25.6 22.6l-2.4.5M26.8 26.8l-2.3 1"
            stroke="#e10600"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'voleibol':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <defs>
            <clipPath id="clip-voley">
              <circle cx="18" cy="18" r="15.5" />
            </clipPath>
          </defs>
          <circle cx="18" cy="18" r="15.5" fill="#f8fafc" />
          <g clipPath="url(#clip-voley)">
            <path d="M2 10c7-4 15-3 22 4l9-6V2H2v8Z" fill="#2563eb" />
            <path d="M2 27c8 5 17 4 24-3l8 5v6H2v-8Z" fill="#facc15" />
            <path d="M18 18c-3-6-1-12 4-16M18 18c-6 3-12 1-16-4M18 18c6 3 12 1 16-4M18 18c-2 6-1 12 3 16" fill="none" stroke="#0f172a" strokeWidth="1.25" opacity="0.72" />
          </g>
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#1e293b" strokeWidth="1.2" />
        </svg>
      );

    case 'tenis':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <defs>
            <radialGradient id="pelota-tenis" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ecfccb" />
              <stop offset="55%" stopColor="#bef264" />
              <stop offset="100%" stopColor="#65a30d" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="15.5" fill="url(#pelota-tenis)" stroke="#3f6212" strokeWidth="1.2" />
          <path d="M6.4 7.6c4.2 3.2 4.2 17.6 0 20.8" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M29.6 7.6c-4.2 3.2-4.2 17.6 0 20.8" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case 'padel':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <rect
            x="4"
            y="4"
            width="19"
            height="22"
            rx="9.5"
            transform="rotate(-24 13.5 15)"
            fill="#0284c7"
            stroke="#bae6fd"
            strokeWidth="1.3"
          />
          <line x1="17" y1="23" x2="21.5" y2="31.5" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="11" cy="12" r="1.15" fill="#e0f2fe" />
          <circle cx="15" cy="10.5" r="1.15" fill="#e0f2fe" />
          <circle cx="13" cy="15.5" r="1.15" fill="#e0f2fe" />
          <circle cx="17" cy="14" r="1.15" fill="#e0f2fe" />
          <circle cx="24.5" cy="23.5" r="8.2" fill="#bef264" stroke="#3f6212" strokeWidth="1.2" />
          <path d="M19.6 18.6c2 2.2 2 7.6 0 9.8" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M29.4 18.6c-2 2.2-2 7.6 0 9.8" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="selector-deporte__pelota">
          <polygon
            points="18,3 22.3,12.2 32.4,13.5 25,20.5 26.9,30.5 18,25.6 9.1,30.5 11,20.5 3.6,13.5 13.7,12.2"
            fill="#a855f7"
            fillOpacity="0.22"
            stroke="#c084fc"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="4.5" fill="#c084fc" />
        </svg>
      );
  }
}
