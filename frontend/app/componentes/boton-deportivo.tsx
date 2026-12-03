'use client';

interface BotonDeportivoProps {
  texto: string;
  textoCargando: string;
  cargando: boolean;
  type?: 'submit' | 'button';
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

export function BotonDeportivo({
  texto,
  textoCargando,
  cargando,
  type = 'submit',
  className = 'boton',
  onClick,
  disabled = false,
}: BotonDeportivoProps) {
  return (
    <button
      type={type}
      className={`${className} boton-deportivo${cargando ? ' boton-deportivo--cargando' : ''}`}
      disabled={cargando || disabled}
      onClick={onClick}
    >
      {cargando ? (
        <span className="boton-deportivo__contenido">
          <svg
            className="boton-deportivo__balon"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" />
            <polygon points="12 7.5 15.8 10.3 14.3 14.8 9.7 14.8 8.2 10.3" fill="currentColor" fillOpacity="0.25" />
            <line x1="12" y1="2.5" x2="12" y2="7.5" />
            <line x1="21" y1="9" x2="15.8" y2="10.3" />
            <line x1="17.8" y1="19.6" x2="14.3" y2="14.8" />
            <line x1="6.2" y1="19.6" x2="9.7" y2="14.8" />
            <line x1="3" y1="9" x2="8.2" y2="10.3" />
          </svg>
          <span>{textoCargando}</span>
          <span className="boton-deportivo__barras" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </span>
      ) : (
        <span>{texto}</span>
      )}
    </button>
  );
}
