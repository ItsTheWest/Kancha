import { FormularioCompletarPerfil } from './formulario';

export const dynamic = 'force-dynamic';

export default function CompletarPerfil() {
  return (
    <main style={{ width: '100%' }}>
      <h1 className="kancha-onboarding__titulo">Completa tu ficha</h1>
      <p className="sub kancha-onboarding__sub">
        Para finalizar tu registro con Google, completa los datos obligatorios:
      </p>
      <FormularioCompletarPerfil />
    </main>
  );
}
