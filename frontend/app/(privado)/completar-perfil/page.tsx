import { FormularioCompletarPerfil } from './formulario';

export const dynamic = 'force-dynamic';

export default function CompletarPerfil() {
  return (
    <main style={{ width: '100%' }}>
      <h1 style={{ fontSize: '1.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-0.01em' }}>
        Completa tu ficha
      </h1>
      <p className="sub">Para finalizar tu registro con Google, completa los datos obligatorios:</p>
      <FormularioCompletarPerfil />
    </main>
  );
}
