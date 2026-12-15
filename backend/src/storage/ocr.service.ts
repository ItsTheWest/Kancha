import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import type { DatosOcr } from '../database/schema';

const TIEMPO_MAXIMO_MS = 45_000;

// Confusiones típicas de OCR dentro de un número: O→0, I/l/|→1, S→5, B→8, Z→2.
const CORRECCIONES: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', '|': '1', S: '5', B: '8', Z: '2' };

/**
 * Extrae los números con forma de cédula venezolana de un texto OCR:
 * "V-12.345.678", "V 12345678", "12.345.678"… → ['12345678'].
 */
export function extraerCedulas(texto: string): string[] {
  // Corrige letras confundidas solo en tokens mayoritariamente numéricos ("1O.S45.678"),
  // sin tocar palabras como "VENEZUELA".
  const corregido = texto.toUpperCase().replace(/[0-9A-Z|.,]+/g, (token) => {
    const digitos = (token.match(/[0-9]/g) ?? []).length;
    const caracteres = token.replace(/[.,]/g, '').length;
    return digitos > 0 && digitos >= caracteres * 0.6
      ? token.replace(/[OQDILSBZ|]/g, (c) => CORRECCIONES[c] ?? c)
      : token;
  });

  const patrones = [
    /(?<!\d)\d{1,3}(?:[.,] ?\d{3}){1,3}(?!\d)/g, // 12.345.678
    /(?<!\d)\d{1,3}(?: \d{3}){1,3}(?!\d)/g, // 12 345 678
    /(?<!\d)\d{6,10}(?!\d)/g, // 12345678
  ];

  const encontrados = new Set<string>();
  for (const patron of patrones) {
    for (const coincidencia of corregido.match(patron) ?? []) {
      const digitos = coincidencia.replace(/[^0-9]/g, '');
      if (digitos.length >= 6 && digitos.length <= 10) encontrados.add(digitos.replace(/^0+/, ''));
    }
  }
  return [...encontrados];
}

// Compara números de cédula ignorando letra, separadores y ceros a la izquierda.
export function mismaCedula(a: string, b: string): boolean {
  const limpiar = (x: string) => x.replace(/[^0-9]/g, '').replace(/^0+/, '');
  return limpiar(a) !== '' && limpiar(a) === limpiar(b);
}

@Injectable()
export class OcrService implements OnModuleDestroy {
  private readonly logger = new Logger(OcrService.name);
  private worker: Promise<Worker> | null = null;

  // Un único worker perezoso; Tesseract encola los trabajos internamente.
  private obtenerWorker(): Promise<Worker> {
    if (!this.worker) {
      this.worker = createWorker('eng', undefined, {
        // En Docker el usuario `node` no puede escribir en /app: el traineddata se cachea en /tmp.
        cachePath: join(tmpdir(), 'kancha-tesseract'),
      })
        .then(async (w) => {
          await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
          this.logger.log('[OCR] worker de Tesseract listo');
          return w;
        })
        .catch((error) => {
          this.worker = null;
          throw error;
        });
    }
    return this.worker;
  }

  async leerCedula(imagen: Buffer): Promise<DatosOcr> {
    try {
      const worker = await this.obtenerWorker();
      const resultado = await Promise.race([
        worker.recognize(imagen),
        new Promise<never>((_, rechazar) =>
          setTimeout(() => rechazar(new Error('tiempo de OCR agotado')), TIEMPO_MAXIMO_MS),
        ),
      ]);
      return {
        cedulas: extraerCedulas(resultado.data.text),
        confianza: Math.round(resultado.data.confidence),
      };
    } catch (error) {
      this.logger.error(`[OCR] no se pudo procesar la imagen: ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        'No pudimos analizar la imagen en este momento. Inténtalo de nuevo en unos minutos.',
      );
    }
  }

  async onModuleDestroy() {
    if (!this.worker) return;
    const w = await this.worker.catch(() => null);
    await w?.terminate();
  }
}
