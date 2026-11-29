import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { filter, switchMap } from 'rxjs';
import { sinAviso } from '../../../shared/helpers/errores-formulario';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { Plan } from '../../../shared/models/membresia.model';
import { listaDe } from '../../../shared/services/api';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PlanService } from '../../../shared/services/plan.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { FrmPlan } from '../../forms/frm-plan/frm-plan';

@Component({
  selector: 'app-planes',
  imports: [
    CurrencyPipe,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
  ],
  templateUrl: './planes.html',
})
export class Planes {
  private readonly planes = inject(PlanService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  // El admin recibe todos los planes, activos e inactivos.
  protected readonly recurso = this.planes.lista();
  protected readonly lista = listaDe(this.recurso);
  protected readonly columnas = ['nombre', 'duracion', 'precio', 'estado', 'acciones'];

  protected abrir(plan?: Plan): void {
    this.dialogo
      .open(FrmPlan, { data: { plan }, width: 'min(520px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.recurso.reload());
  }

  protected cambiarEstado(plan: Plan, activo: boolean): void {
    this.planes.actualizar(plan.id, { activo }).subscribe(() => {
      this.notificacion.exito(
        activo ? 'Plan activado.' : 'Plan desactivado: ya no se ofrece en membresías nuevas.',
      );
      this.recurso.reload();
    });
  }

  // Un plan con membresías no se borra (409): se ofrece desactivarlo.
  protected eliminar(plan: Plan): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar plan',
      mensaje: `¿Eliminar el plan "${plan.nombre}"?`,
      icono: 'delete',
      textoAceptar: 'Eliminar',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.planes.eliminar(plan.id, { context: sinAviso() })),
      )
      .subscribe({
        next: (respuesta) => {
          this.notificacion.exito(respuesta.message);
          this.recurso.reload();
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409 && plan.activo) {
            confirmar(this.dialogo, {
              titulo: 'No se puede eliminar',
              mensaje: `${mensajeDeError(error)}\n\n¿Desea desactivarlo para que no se ofrezca en membresías nuevas?`,
              icono: 'info',
              textoAceptar: 'Desactivar plan',
            })
              .pipe(filter(Boolean))
              .subscribe(() => this.cambiarEstado(plan, false));
          } else if (error instanceof HttpErrorResponse && !esErrorDeConexion(error.status)) {
            this.notificacion.error(mensajeDeError(error));
          }
        },
      });
  }
}
