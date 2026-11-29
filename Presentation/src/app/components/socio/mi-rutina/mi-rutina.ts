import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { firstValueFrom } from 'rxjs';
import { Rutina } from '../../../shared/models/rutina.model';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { PrintService } from '../../../shared/services/print.service';
import { RutinaService } from '../../../shared/services/rutina.service';
import { VerRutina } from '../../shared/ver-rutina/ver-rutina';
import { VistaRutina, imprimirRutina } from '../../shared/vista-rutina/vista-rutina';

@Component({
  selector: 'app-mi-rutina',
  imports: [DatePipe, VistaRutina, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './mi-rutina.html',
})
export class MiRutina {
  private readonly rutinas = inject(RutinaService);
  private readonly dialogo = inject(MatDialog);
  private readonly impresion = inject(PrintService);
  private readonly socioId = signal(inject(AuthService).usuario()?.perfil_id ?? null);

  protected readonly activaRecurso = this.rutinas.activaDelSocio(this.socioId);
  protected readonly activa = valorDe(this.activaRecurso);
  private readonly todas = listaDe(this.rutinas.delSocio(this.socioId));
  protected readonly anteriores = computed(() =>
    this.todas().filter((r) => r.id !== this.activa()?.id),
  );

  protected imprimir(): void {
    const rutina = this.activa();
    if (rutina) {
      void imprimirRutina(this.impresion, rutina);
    }
  }

  protected async ver(rutina: Rutina): Promise<void> {
    try {
      const detalle = await firstValueFrom(this.rutinas.obtener(rutina.id));
      this.dialogo.open(VerRutina, { data: { rutina: detalle }, width: 'min(720px, 95vw)' });
    } catch {
      // El interceptor ya mostró el aviso.
    }
  }
}
