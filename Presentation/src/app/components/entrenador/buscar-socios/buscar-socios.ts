import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { firstValueFrom } from 'rxjs';
import { Socio } from '../../../shared/models/socio.model';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { RutinaService } from '../../../shared/services/rutina.service';
import { SocioService } from '../../../shared/services/socio.service';
import { FrmRutina } from '../../forms/frm-rutina/frm-rutina';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';
import { VerRutina } from '../../shared/ver-rutina/ver-rutina';

@Component({
  selector: 'app-buscar-socios',
  imports: [
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './buscar-socios.html',
})
export class BuscarSocios {
  private readonly rutinas = inject(RutinaService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  private readonly modeloFiltro = signal({ nombre: '', cedula: '' });
  protected readonly filtro = form(this.modeloFiltro);
  protected readonly lista = inject(SocioService).listado(computed(() => this.modeloFiltro()));
  protected readonly columnas = ['cedula', 'nombre', 'membresia', 'acciones'];

  protected async verRutina(socio: Socio): Promise<void> {
    try {
      const rutina = await firstValueFrom(this.rutinas.obtenerActiva(socio.id));
      if (rutina) {
        this.dialogo.open(VerRutina, { data: { rutina }, width: 'min(720px, 95vw)' });
      } else {
        this.notificacion.aviso(`${socio.nombre_completo} no tiene una rutina activa.`);
      }
    } catch {
      // El interceptor ya mostró el aviso.
    }
  }

  protected asignar(socio: Socio): void {
    this.dialogo.open(FrmRutina, {
      data: { socio },
      width: 'min(1100px, 96vw)',
      maxWidth: '96vw',
    });
  }
}
