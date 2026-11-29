import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  diaSemanaDe,
  fechaYHora,
  fechasParaReservar,
  horaCorta,
  hoyISO,
} from '../../../shared/helpers/fechas';
import { Clase, DIAS_SEMANA, DiaSemana } from '../../../shared/models/clase.model';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { SocioService } from '../../../shared/services/socio.service';

// Las reservas se abren con 14 días de anticipación. El cupo lo valida el backend (409 si está lleno).
@Component({
  selector: 'app-horario',
  imports: [DatePipe, MatButtonModule, MatChipsModule, MatIconModule, MatProgressBarModule],
  templateUrl: './horario.html',
})
export class Horario {
  private readonly reservas = inject(ReservaService);
  private readonly notificacion = inject(NotificacionService);
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly dias = DIAS_SEMANA;
  protected readonly horaCorta = horaCorta;
  protected readonly dia = signal<DiaSemana>(diaSemanaDe(hoyISO()));

  protected readonly clasesRecurso = inject(ClaseService).todas();
  private readonly clases = listaDe(this.clasesRecurso);
  private readonly reservasRecurso = this.reservas.delSocio(this.socioId);
  private readonly misReservas = listaDe(this.reservasRecurso);
  protected readonly membresia = valorDe(inject(SocioService).membresiaActual(this.socioId));

  // Clave clase-fecha de las reservas pendientes del socio.
  private readonly reservadas = computed(
    () =>
      new Set(
        this.misReservas()
          .filter((r) => r.estado === 'Reservada')
          .map((r) => `${r.clase_id}-${r.fecha_clase}`),
      ),
  );

  protected readonly clasesDelDia = computed(() =>
    this.clases()
      .filter((c) => c.activa && c.dia_semana === this.dia())
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
      .map((clase) => ({
        clase,
        // La de hoy ya no se puede reservar si ya empezó.
        fechas: fechasParaReservar(clase.dia_semana)
          .filter((fecha) => fechaYHora(fecha, clase.hora_inicio) > new Date())
          .map((fecha) => ({ fecha, reservada: this.reservadas().has(`${clase.id}-${fecha}`) })),
      })),
  );

  protected readonly enviando = signal<string | null>(null);

  protected reservar(clase: Clase, fecha: string): void {
    this.enviando.set(`${clase.id}-${fecha}`);
    this.reservas.crear({ clase_id: clase.id, fecha_clase: fecha }).subscribe({
      next: (respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.reservasRecurso.reload();
        this.enviando.set(null);
      },
      error: () => this.enviando.set(null),
    });
  }
}
