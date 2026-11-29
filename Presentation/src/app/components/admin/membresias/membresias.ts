import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { EstadoMembresia, Membresia } from '../../../shared/models/membresia.model';
import { valorDe } from '../../../shared/services/api';
import { MembresiaService } from '../../../shared/services/membresia.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PlanService } from '../../../shared/services/plan.service';
import { PrintService } from '../../../shared/services/print.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { DatosFrmMembresia, FrmMembresia } from '../../forms/frm-membresia/frm-membresia';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface FiltroForm {
  socio: string;
  estado: EstadoMembresia | '';
  plan_id: number | '';
  vence_en: number | '';
}

// Reglas del backend: renovar solo en los últimos 7 días o si ya venció; cancelar solo si está activa.
export const puedeRenovar = (m: Membresia) =>
  m.estado === 'Vencida' || (m.estado === 'Activa' && m.dias_restantes <= 7);
export const puedeCancelar = (m: Membresia) => m.estado === 'Activa';

@Component({
  selector: 'app-membresias',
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
    MatMenuModule,
  ],
  templateUrl: './membresias.html',
})
export class Membresias {
  private readonly membresias = inject(MembresiaService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly impresion = inject(PrintService);

  protected readonly planes = valorDe(inject(PlanService).lista());
  protected readonly puedeRenovar = puedeRenovar;
  protected readonly puedeCancelar = puedeCancelar;

  private readonly modeloFiltro = signal<FiltroForm>({
    socio: '',
    estado: '',
    plan_id: '',
    vence_en: '',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = this.membresias.listado(
    computed(() => {
      const { socio, estado, plan_id, vence_en } = this.modeloFiltro();
      return {
        socio,
        estado: estado || undefined,
        plan_id: plan_id || undefined,
        vence_en: vence_en || undefined,
      };
    }),
  );

  protected readonly columnas = ['socio', 'plan', 'vigencia', 'estado', 'pagado', 'acciones'];

  protected nueva(): void {
    this.abrir({ modo: 'crear' });
  }

  protected renovar(membresia: Membresia): void {
    this.abrir({ modo: 'renovar', membresia });
  }

  private abrir(datos: DatosFrmMembresia): void {
    this.dialogo
      .open(FrmMembresia, { data: datos, width: 'min(560px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.lista.recargar());
  }

  protected cancelar(membresia: Membresia): void {
    confirmar(this.dialogo, {
      titulo: 'Cancelar membresía',
      mensaje: `La membresía de ${membresia.nombre_socio} dejará de estar vigente desde hoy. El pago no se reembolsa automáticamente.`,
      icono: 'event_busy',
      textoAceptar: 'Cancelar membresía',
      textoCancelar: 'Volver',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.membresias.cancelar(membresia.id)),
      )
      .subscribe((respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.lista.recargar();
      });
  }

  protected exportar(): void {
    void this.impresion.pdf({
      titulo: 'Membresías',
      columnas: ['Cédula', 'Socio', 'Plan', 'Inicio', 'Fin', 'Estado', 'Días', 'Pagado'],
      filas: this.lista
        .filas()
        .map((m) => [
          m.cedula,
          m.nombre_socio,
          m.nombre_plan,
          m.fecha_inicio,
          m.fecha_fin,
          m.estado,
          m.dias_restantes,
          `₡${m.total_pagado.toLocaleString('es-CR')}`,
        ]),
      archivo: 'membresias',
      horizontal: true,
    });
  }
}
