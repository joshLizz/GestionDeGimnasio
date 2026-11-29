import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { aFechaHora, horaCorta, hoyISO } from '../../../shared/helpers/fechas';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AsistenciaService } from '../../../shared/services/asistencia.service';
import { AuthService } from '../../../shared/services/auth.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { SocioService } from '../../../shared/services/socio.service';

// El socio marca su propia entrada (una por día). El backend toma el socio del token y marca
// como "Asistió" sus reservas de hoy.
@Component({
  selector: 'app-checkin',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './checkin.html',
})
export class Checkin {
  private readonly asistencias = inject(AsistenciaService);
  private readonly notificacion = inject(NotificacionService);
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly horaCorta = horaCorta;
  protected readonly hoy = new Date();
  protected readonly membresiaRecurso = inject(SocioService).membresiaActual(this.socioId);
  protected readonly membresia = valorDe(this.membresiaRecurso);

  protected readonly recurso = this.asistencias.delSocio(this.socioId);
  private readonly entradas = listaDe(this.recurso);
  // La API devuelve la entrada más reciente primero.
  protected readonly entradaHoy = computed(() => {
    const ultima = this.entradas()[0];
    return ultima?.fecha_hora_entrada.startsWith(hoyISO())
      ? aFechaHora(ultima.fecha_hora_entrada)
      : null;
  });

  private readonly reservasRecurso = inject(ReservaService).delSocio(this.socioId);
  private readonly reservas = listaDe(this.reservasRecurso);
  protected readonly clasesDeHoy = computed(() =>
    this.reservas()
      .filter((r) => r.fecha_clase === hoyISO() && r.estado !== 'Cancelada')
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)),
  );

  protected readonly marcando = signal(false);

  // 409 si ya marcó hoy o si la membresía no está vigente: el interceptor muestra el motivo.
  protected marcar(): void {
    this.marcando.set(true);
    this.asistencias.checkin().subscribe({
      next: (respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.recurso.reload();
        this.reservasRecurso.reload();
        this.marcando.set(false);
      },
      error: () => this.marcando.set(false),
    });
  }
}
