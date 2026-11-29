import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { FrmEntrenador } from '../../forms/frm-entrenador/frm-entrenador';
import { CambiarPassword } from '../../shared/cambiar-password/cambiar-password';

@Component({
  selector: 'app-mi-perfil',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './mi-perfil.html',
})
export class MiPerfil {
  private readonly dialogo = inject(MatDialog);
  private readonly auth = inject(AuthService);
  private readonly perfilId = this.auth.usuario()?.perfil_id ?? null;

  protected readonly recurso = inject(EntrenadorService).detalle(signal(this.perfilId));
  protected readonly entrenador = valorDe(this.recurso);
  protected readonly username = computed(() => this.auth.usuario()?.username ?? '');

  private readonly clases = listaDe(inject(ClaseService).todas());
  protected readonly totalClases = computed(
    () => this.clases().filter((c) => c.entrenador_id === this.perfilId).length,
  );

  protected editar(): void {
    this.dialogo
      .open(FrmEntrenador, {
        data: { entrenador: this.entrenador(), modo: 'perfil' },
        width: 'min(560px, 95vw)',
      })
      .afterClosed()
      .subscribe((guardado) => guardado && this.recurso.reload());
  }

  protected cambiarPassword(): void {
    this.dialogo.open(CambiarPassword, { width: 'min(460px, 95vw)' });
  }
}
