import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { aFechaHora, edadEnAnios, horaCorta } from '../../../shared/helpers/fechas';
import { fotoComoDataUrl } from '../../../shared/helpers/imagen';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AsistenciaService } from '../../../shared/services/asistencia.service';
import { MembresiaService } from '../../../shared/services/membresia.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { SocioService } from '../../../shared/services/socio.service';
import { FrmMembresia } from '../../forms/frm-membresia/frm-membresia';
import { FrmSocio } from '../../forms/frm-socio/frm-socio';

@Component({
  selector: 'app-socio-detalle',
  imports: [
    RouterLink,
    DatePipe,
    CurrencyPipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatTableModule,
    MatProgressBarModule,
  ],
  templateUrl: './socio-detalle.html',
})
export class SocioDetalle {
  private readonly socios = inject(SocioService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  // :id de la ruta /admin/socios/:id (withComponentInputBinding).
  readonly id = input.required({ transform: numberAttribute });

  protected readonly socioRecurso = this.socios.detalle(this.id);
  protected readonly socio = valorDe(this.socioRecurso);
  protected readonly membresiaRecurso = this.socios.membresiaActual(this.id);
  protected readonly membresia = valorDe(this.membresiaRecurso);
  private readonly historialRecurso = inject(MembresiaService).delSocio(this.id);
  protected readonly historial = listaDe(this.historialRecurso);
  protected readonly reservas = listaDe(inject(ReservaService).delSocio(this.id));
  protected readonly asistencias = listaDe(inject(AsistenciaService).delSocio(this.id));

  protected readonly edad = computed(() => {
    const fecha = this.socio()?.fecha_nacimiento;
    return fecha ? edadEnAnios(fecha) : null;
  });

  protected readonly subiendoFoto = signal(false);
  protected readonly horaCorta = horaCorta;
  protected readonly aFechaHora = aFechaHora;

  protected readonly colMembresias = ['plan', 'vigencia', 'estado', 'pagado'];
  protected readonly colReservas = ['fecha', 'clase', 'estado'];
  protected readonly colAsistencias = ['entrada'];

  protected editar(): void {
    const socio = this.socio();
    if (!socio) {
      return;
    }
    this.dialogo
      .open(FrmSocio, { data: { socio }, width: 'min(640px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.socioRecurso.reload());
  }

  protected nuevaMembresia(): void {
    const socio = this.socio();
    if (!socio) {
      return;
    }
    this.dialogo
      .open(FrmMembresia, {
        data: {
          modo: 'crear',
          socio: { id: socio.id, nombre_completo: socio.nombre_completo, cedula: socio.cedula },
        },
        width: 'min(560px, 95vw)',
      })
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.membresiaRecurso.reload();
          this.historialRecurso.reload();
        }
      });
  }

  protected async cambiarFoto(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) {
      return;
    }
    this.subiendoFoto.set(true);
    try {
      const foto = await fotoComoDataUrl(archivo);
      this.socios.cambiarFoto(this.id(), foto).subscribe({
        next: (respuesta) => {
          this.notificacion.exito(respuesta.message);
          this.socioRecurso.reload();
          this.subiendoFoto.set(false);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && !esErrorDeConexion(error.status)) {
            this.notificacion.error(mensajeDeError(error));
          }
          this.subiendoFoto.set(false);
        },
      });
    } catch (error) {
      this.notificacion.error(
        error instanceof Error ? error.message : 'No se pudo leer la imagen.',
      );
      this.subiendoFoto.set(false);
    }
  }
}
