import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { saludo } from '../../../shared/helpers/formato';
import { valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { ReporteService } from '../../../shared/services/reporte.service';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatProgressBarModule,
  ],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  protected readonly recurso = inject(ReporteService).dashboard();
  protected readonly datos = valorDe(this.recurso);
  protected readonly titulo = computed(() => saludo(this.auth.usuario()?.nombre));

  protected readonly columnas = ['socio', 'plan', 'vence', 'dias', 'telefono'];
}
