import { Injectable } from '@angular/core';
import { nombreArchivoConFecha } from '../helpers/fechas';

export type Celda = string | number | null | undefined;

export interface DatosExportacion {
  titulo: string;
  subtitulo?: string;
  columnas: string[];
  filas: Celda[][];
  archivo: string;
  horizontal?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PrintService {
  // jsPDF pesa cientos de kB: se descarga solo cuando el usuario exporta, no al abrir la app.
  async pdf(datos: DatosExportacion): Promise<void> {
    const [{ jsPDF }, { autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);

    const doc = new jsPDF({
      orientation: datos.horizontal ? 'landscape' : 'portrait',
      format: 'letter',
    });
    const ancho = doc.internal.pageSize.getWidth();

    doc.setFontSize(16);
    doc.text(datos.titulo, ancho / 2, 16, { align: 'center' });
    doc.setFontSize(10);
    doc.text(
      datos.subtitulo ?? `Generado el ${new Date().toLocaleString('es-CR')}`,
      ancho / 2,
      23,
      {
        align: 'center',
      },
    );

    autoTable(doc, {
      startY: 30,
      head: [datos.columnas],
      body: datos.filas.map((fila) => fila.map((celda) => celda ?? '')),
      headStyles: { fillColor: [70, 95, 255] },
      styles: { fontSize: 9 },
    });

    doc.save(nombreArchivoConFecha(datos.archivo, 'pdf'));
  }

  // Separador ";" y BOM para que Excel en español abra las columnas y las tildes correctamente.
  csv(datos: DatosExportacion): void {
    const escapar = (celda: Celda) => {
      const texto = String(celda ?? '');
      return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
    };
    const lineas = [datos.columnas, ...datos.filas].map((fila) => fila.map(escapar).join(';'));
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });

    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = nombreArchivoConFecha(datos.archivo, 'csv');
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }
}
