import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { aFechaHora, diaSemanaDe, horaCorta, hoyISO } from '../../../shared/helpers/fechas';
import { saludo } from '../../../shared/helpers/formato';
import { DIAS_SEMANA } from '../../../shared/models/clase.model';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AsistenciaService } from '../../../shared/services/asistencia.service';
import { AuthService } from '../../../shared/services/auth.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { RutinaService } from '../../../shared/services/rutina.service';
import { SocioService } from '../../../shared/services/socio.service';

@Component({
  selector: 'app-inicio',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  private readonly auth = inject(AuthService);
  private readonly socioId = signal(this.auth.usuario()?.perfil_id ?? null);

  protected readonly titulo = computed(() => saludo(this.auth.usuario()?.nombre));
  protected readonly horaCorta = horaCorta;

  protected readonly membresiaRecurso = inject(SocioService).membresiaActual(this.socioId);
  protected readonly membresia = valorDe(this.membresiaRecurso);

  private readonly reservas = listaDe(inject(ReservaService).delSocio(this.socioId));
  // La API las ordena de la más reciente a la más antigua; aquí se muestran las próximas primero.
  protected readonly proximas = computed(() => {
    const hoy = hoyISO();
    return this.reservas()
      .filter((r) => r.estado === 'Reservada' && r.fecha_clase >= hoy)
      .sort(
        (a, b) =>
          a.fecha_clase.localeCompare(b.fecha_clase) || a.hora_inicio.localeCompare(b.hora_inicio),
      )
      .slice(0, 3);
  });

  private readonly rutina = valorDe(inject(RutinaService).activaDelSocio(this.socioId));
  protected readonly hoy = DIAS_SEMANA[diaSemanaDe(hoyISO()) - 1].nombre;
  protected readonly rutinaDeHoy = computed(() => {
    const rutina = this.rutina();
    if (!rutina) {
      return null;
    }
    const dia = diaSemanaDe(hoyISO());
    return {
      nombre: rutina.nombre,
      ejercicios: rutina.ejercicios.filter((e) => e.dia_semana === dia).length,
    };
  });

  private readonly asistencias = listaDe(inject(AsistenciaService).delSocio(this.socioId));
  // La API devuelve la entrada más reciente primero.
  protected readonly entradaHoy = computed(() => {
    const ultima = this.asistencias()[0];
    return ultima?.fecha_hora_entrada.startsWith(hoyISO())
      ? aFechaHora(ultima.fecha_hora_entrada)
      : null;
  });
}
