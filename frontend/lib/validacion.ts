// Las mismas reglas que la tabla `usuarios` (migración 001) para dar el aviso antes de enviar.
// El backend sigue siendo quien decide: esto solo mejora la experiencia.

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type Errores = Record<string, string>;

export function validarCorreo(valor: string): string | undefined {
  if (!valor.trim()) return 'Escribe tu correo.';
  if (!CORREO.test(valor.trim())) return 'Ese correo no parece válido.';
}

export function datosDe(formulario: HTMLFormElement): Record<string, string> {
  const datos: Record<string, string> = {};
  new FormData(formulario).forEach((valor, clave) => {
    if (typeof valor === 'string') datos[clave] = valor;
  });
  return datos;
}
