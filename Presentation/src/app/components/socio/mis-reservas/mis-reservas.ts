import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { fechaYHora, horaCorta, hoyISO } from '../../../shared/helpers/fechas';
import { ReservaSocio } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';

const UNA_HORA = 60 * 60 * 1000;

@Component({
  selector: 'app-mis-reservas',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './mis-reservas.html',
})
export class MisReservas {
  private readonly reservas = inject(ReservaService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly horaCorta = horaCorta;

  protected readonly recurso = this.reservas.delSocio(this.socioId);
  private readonly lista = listaDe(this.recurso);

  protected readonly proximas = computed(() => {
    const hoy = hoyISO();
    return this.lista()
      .filter((r) => r.estado === 'Reservada' && r.fecha_clase >= hoy)
      .sort(
        (a, b) =>
          a.fecha_clase.localeCompare(b.fecha_clase) || a.hora_inicio.localeCompare(b.hora_inicio),
      );
  });

  // El backend permite cancelar hasta 1 hora antes del inicio.
  protected puedeCancelar(reserva: ReservaSocio): boolean {
    return fechaYHora(reserva.fecha_clase, reserva.hora_inicio).getTime() - Date.now() > UNA_HORA;
  }

  protected cancelar(reserva: ReservaSocio): void {
    confirmar(this.dialogo, {
      titulo: 'Cancelar reserva',
      mensaje: `¿Cancelar su reserva de ${reserva.disciplina} a las ${horaCorta(reserva.hora_inicio)}? El cupo quedará libre para otro socio.`,
      icono: 'event_busy',
      textoAceptar: 'Cancelar reserva',
      textoCancelar: 'Volver',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.reservas.cancelar(reserva.id)),
      )
      .subscribe((respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.recurso.reload();
      });
  }
}
