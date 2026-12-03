// Las mismas reglas que la tabla `usuarios` (migración 001) para dar el aviso antes de enviar.
// El backend sigue siendo quien decide: esto solo mejora la experiencia.

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TELEFONO = /^\+[0-9]{8,15}$/;

export const MIN_PASSWORD = 8;

export type Errores = Record<string, string>;

export function validarCorreo(valor: string): string | undefined {
  if (!valor.trim()) return 'Escribe tu correo.';
  if (!CORREO.test(valor.trim())) return 'Ese correo no parece válido.';
}

export function validarTelefono(valor: string): string | undefined {
  if (!valor.trim()) return undefined; // opcional
  if (!TELEFONO.test(valor.replace(/[\s-]/g, ''))) {
    return 'Usa el formato internacional, por ejemplo +584121234567.';
  }
}

export function validarPassword(valor: string): string | undefined {
  if (!valor) return 'Escribe tu contraseña.';
  if (valor.length < MIN_PASSWORD) return `Debe tener al menos ${MIN_PASSWORD} caracteres.`;
}

export function datosDe(formulario: HTMLFormElement): Record<string, string> {
  const datos: Record<string, string> = {};
  new FormData(formulario).forEach((valor, clave) => {
    if (typeof valor === 'string') datos[clave] = valor;
  });
  return datos;
}
