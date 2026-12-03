import type { InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  error?: string;
  ayuda?: string;
};

export default function Campo({ etiqueta, error, ayuda, id, ...resto }: Props) {
  const idCampo = id ?? resto.name;
  const idDetalle = `${idCampo}-detalle`;
  return (
    <div className="campo" data-error={Boolean(error)}>
      <label htmlFor={idCampo}>{etiqueta}</label>
      <input
        id={idCampo}
        aria-invalid={Boolean(error)}
        aria-describedby={error || ayuda ? idDetalle : undefined}
        {...resto}
      />
      {(error || ayuda) && (
        <small id={idDetalle} role={error ? 'alert' : undefined}>
          {error ?? ayuda}
        </small>
      )}
    </div>
  );
}
