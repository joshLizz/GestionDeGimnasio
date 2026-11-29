import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { aFechaHora } from '../../../shared/helpers/fechas';
import { METODOS_PAGO, MetodoPago, Pago } from '../../../shared/models/membresia.model';
import { PagoService } from '../../../shared/services/pago.service';
import { DatosExportacion, PrintService } from '../../../shared/services/print.service';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface FiltroForm {
  desde: string;
  hasta: string;
  metodo: MetodoPago | '';
  socio: string;
}

// Solo consulta: los pagos se registran al crear o renovar una membresía.
@Component({
  selector: 'app-pagos',
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './pagos.html',
})
export class Pagos {
  private readonly impresion = inject(PrintService);

  protected readonly metodos = METODOS_PAGO;
  protected readonly aFechaHora = aFechaHora;

  private readonly modeloFiltro = signal<FiltroForm>({
    desde: '',
    hasta: '',
    metodo: '',
    socio: '',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = inject(PagoService).listado(
    computed(() => {
      const { metodo, ...resto } = this.modeloFiltro();
      return { ...resto, metodo: metodo || undefined };
    }),
  );

  protected readonly montoTotal = computed(() => this.lista.respuesta()?.monto_total ?? 0);
  protected readonly columnas = ['fecha', 'socio', 'plan', 'metodo', 'monto'];

  protected limpiar(): void {
    this.modeloFiltro.set({ desde: '', hasta: '', metodo: '', socio: '' });
  }

  protected exportar(formato: 'pdf' | 'csv'): void {
    const { desde, hasta } = this.modeloFiltro();
    const datos: DatosExportacion = {
      titulo: 'Pagos',
      subtitulo: `Del ${desde || 'inicio'} al ${hasta || 'hoy'} · Total ₡${this.montoTotal().toLocaleString('es-CR')}`,
      columnas: ['Fecha', 'Cédula', 'Socio', 'Plan', 'Método', 'Monto'],
      filas: this.lista
        .filas()
        .map((p: Pago) => [
          p.fecha_pago,
          p.cedula,
          p.nombre_socio,
          p.nombre_plan,
          p.metodo,
          p.monto,
        ]),
      archivo: 'pagos',
    };
    if (formato === 'pdf') {
      void this.impresion.pdf(datos);
    } else {
      this.impresion.csv(datos);
    }
  }
}
