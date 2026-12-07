// Prepara fotos en el navegador antes de subirlas: recorte cuadrado centrado y
// conversión a WebP. Mantiene la resolución útil (hasta LADO_MAXIMO) pero pesa
// una fracción del original; una foto de celular de 4 MB queda en ~100-200 KB.

const LADO_MAXIMO = 1024;
const CALIDAD_WEBP = 0.85;

export interface FotoPreparada {
  base64: string;
  tipoMime: 'image/webp' | 'image/jpeg';
  nombreArchivo: string;
  bytes: number;
  vistaPrevia: string;
}

function blobABase64(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });
}

function aBlob(canvas: HTMLCanvasElement, tipo: string, calidad: number): Promise<Blob | null> {
  return new Promise((resolver) => canvas.toBlob(resolver, tipo, calidad));
}

export async function prepararFotoCuadrada(archivo: File): Promise<FotoPreparada> {
  if (!archivo.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');

  // `imageOrientation` respeta la rotación EXIF de las fotos tomadas con el celular.
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const lado = Math.min(imagen.width, imagen.height);
  const destino = Math.min(lado, LADO_MAXIMO); // nunca se agranda
  const canvas = document.createElement('canvas');
  canvas.width = destino;
  canvas.height = destino;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    imagen,
    (imagen.width - lado) / 2,
    (imagen.height - lado) / 2,
    lado,
    lado,
    0,
    0,
    destino,
    destino,
  );
  imagen.close();

  // Algunos navegadores no codifican WebP y devuelven PNG: en ese caso se usa JPEG.
  let blob = await aBlob(canvas, 'image/webp', CALIDAD_WEBP);
  if (!blob || blob.type !== 'image/webp') blob = await aBlob(canvas, 'image/jpeg', CALIDAD_WEBP);
  if (!blob) throw new Error('No se pudo comprimir la imagen.');

  const tipoMime = blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const base = archivo.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'foto';
  return {
    base64: await blobABase64(blob),
    tipoMime,
    nombreArchivo: `${base}.${tipoMime === 'image/webp' ? 'webp' : 'jpg'}`,
    bytes: blob.size,
    vistaPrevia: URL.createObjectURL(blob),
  };
}
