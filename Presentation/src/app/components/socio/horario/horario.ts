import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { colorDisciplina } from '../../../shared/helpers/disciplinas';
import {
  diaSemanaDe,
  fechaYHora,
  horaCorta,
  hoyISO,
  sumarDias,
} from '../../../shared/helpers/fechas';
import { Clase } from '../../../shared/models/clase.model';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { SocioService } from '../../../shared/services/socio.service';

// Las reservas se abren con 14 días de anticipación. El cupo lo valida el backend (409 si está lleno).
const DIAS_DE_RESERVA = 14;

@Component({
  selector: 'app-horario',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './horario.html',
  styleUrl: './horario.css',
})
export class Horario {
  private readonly reservas = inject(ReservaService);
  private readonly notificacion = inject(NotificacionService);
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly horaCorta = horaCorta;
  protected readonly colorDisciplina = colorDisciplina;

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

  // Clases que todavía se pueden reservar en una fecha: las de hoy que ya empezaron no.
  private clasesDe(fecha: string): Clase[] {
    const dia = diaSemanaDe(fecha);
    const ahora = new Date();
    return this.clases()
      .filter((c) => c.activa && c.dia_semana === dia && fechaYHora(fecha, c.hora_inicio) > ahora)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
  }

  protected readonly fechas = computed(() =>
    Array.from({ length: DIAS_DE_RESERVA + 1 }, (_, i) => {
      const fecha = sumarDias(hoyISO(), i);
      return { fecha, clases: this.clasesDe(fecha).length };
    }),
  );

  // Mientras el socio no elija, se abre el primer día que tenga clases disponibles.
  private readonly elegida = signal<string | null>(null);
  protected readonly fecha = computed(
    () =>
      this.elegida() ?? this.fechas().find((f) => f.clases > 0)?.fecha ?? this.fechas()[0].fecha,
  );

  protected readonly clasesDelDia = computed(() => {
    const fecha = this.fecha();
    return this.clasesDe(fecha).map((clase) => ({
      clase,
      reservada: this.reservadas().has(`${clase.id}-${fecha}`),
    }));
  });

  protected readonly siguienteConClases = computed(
    () => this.fechas().find((f) => f.fecha > this.fecha() && f.clases > 0)?.fecha ?? null,
  );

  protected readonly enviando = signal<number | null>(null);

  protected elegir(fecha: string): void {
    this.elegida.set(fecha);
  }

  protected reservar(clase: Clase): void {
    this.enviando.set(clase.id);
    this.reservas.crear({ clase_id: clase.id, fecha_clase: this.fecha() }).subscribe({
      next: (respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.reservasRecurso.reload();
        this.enviando.set(null);
      },
      error: () => this.enviando.set(null),
    });
  }
}
