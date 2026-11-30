import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { aFechaHora, horaCorta, hoyISO } from '../../../shared/helpers/fechas';
import { colones } from '../../../shared/helpers/formato';
import { listaDe } from '../../../shared/services/api';
import { AsistenciaService } from '../../../shared/services/asistencia.service';
import { AuthService } from '../../../shared/services/auth.service';
import { MembresiaService } from '../../../shared/services/membresia.service';
import { PagoService } from '../../../shared/services/pago.service';
import { ReservaService } from '../../../shared/services/reserva.service';

@Component({
  selector: 'app-historial',
  imports: [DatePipe, MatTabsModule, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './historial.html',
})
export class Historial {
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly horaCorta = horaCorta;
  protected readonly aFechaHora = aFechaHora;
  protected readonly colones = colones;

  protected readonly reservasRecurso = inject(ReservaService).delSocio(this.socioId);
  private readonly reservas = listaDe(this.reservasRecurso);
  // Lo que ya pasó o se canceló; las pendientes están en "Mis reservas".
  protected readonly clases = computed(() =>
    this.reservas().filter((r) => r.estado !== 'Reservada' || r.fecha_clase < hoyISO()),
  );
  protected readonly asistidas = computed(
    () => this.clases().filter((r) => r.estado === 'Asistió').length,
  );

  protected readonly entradas = listaDe(inject(AsistenciaService).delSocio(this.socioId));
  protected readonly membresias = listaDe(inject(MembresiaService).delSocio(this.socioId));

  // Pagos de una membresía a la vez, al abrirla.
  protected readonly abierta = signal<number | null>(null);
  protected readonly pagosRecurso = inject(PagoService).deMembresia(this.abierta);
  protected readonly pagos = listaDe(this.pagosRecurso);

  protected alternar(id: number): void {
    this.abierta.update((actual) => (actual === id ? null : id));
  }
}
