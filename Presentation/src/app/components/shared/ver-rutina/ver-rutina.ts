import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RutinaDetalle } from '../../../shared/models/rutina.model';
import { PrintService } from '../../../shared/services/print.service';
import { VistaRutina, imprimirRutina } from '../vista-rutina/vista-rutina';

@Component({
  selector: 'app-ver-rutina',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, VistaRutina],
  templateUrl: './ver-rutina.html',
})
export class VerRutina {
  protected readonly rutina = inject<{ rutina: RutinaDetalle }>(MAT_DIALOG_DATA).rutina;
  private readonly impresion = inject(PrintService);

  protected imprimir(): void {
    void imprimirRutina(this.impresion, this.rutina);
  }
}
