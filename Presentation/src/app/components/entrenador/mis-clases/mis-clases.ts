import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { diaSemanaDe, horaCorta, hoyISO } from '../../../shared/helpers/fechas';
import { saludo } from '../../../shared/helpers/formato';
import { Clase, DIAS_SEMANA } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { InscritosClase } from '../../shared/inscritos-clase/inscritos-clase';

// El backend devuelve solo las clases activas a quien no es admin; aquí se dejan las del entrenador.
@Component({
  selector: 'app-mis-clases',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './mis-clases.html',
})
export class MisClases {
  private readonly dialogo = inject(MatDialog);
  private readonly usuario = inject(AuthService).usuario;
  private readonly perfilId = this.usuario()?.perfil_id;

  protected readonly titulo = computed(() => saludo(this.usuario()?.nombre));

  protected readonly recurso = inject(ClaseService).todas();
  private readonly lista = listaDe(this.recurso);
  protected readonly horaCorta = horaCorta;
  protected readonly hoy = diaSemanaDe(hoyISO());

  private readonly mias = computed(() =>
    this.lista().filter((c) => c.entrenador_id === this.perfilId),
  );
  protected readonly total = computed(() => this.mias().length);

  // Empieza por el día de hoy y sigue con el resto de la semana.
  protected readonly semana = computed(() => {
    const dias = [...DIAS_SEMANA.slice(this.hoy - 1), ...DIAS_SEMANA.slice(0, this.hoy - 1)];
    return dias
      .map((dia) => ({
        ...dia,
        clases: this.mias()
          .filter((c) => c.dia_semana === dia.valor)
          .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)),
      }))
      .filter((dia) => dia.clases.length > 0);
  });

  protected verInscritos(clase: Clase): void {
    this.dialogo.open(InscritosClase, { data: { clase }, width: 'min(560px, 95vw)' });
  }
}
