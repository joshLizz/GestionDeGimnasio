import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Observable, map } from 'rxjs';

export interface DatosDialogo {
  titulo: string;
  mensaje: string;
  icono?: string;
  textoAceptar?: string;
  // Sin textoCancelar el diálogo es solo un aviso con un botón.
  textoCancelar?: string;
  // Pinta el botón de aceptar en color de error (eliminar, cancelar membresía...).
  peligro?: boolean;
}

@Component({
  selector: 'app-dialogo-general',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './dialogo-general.html',
})
export class DialogoGeneral {
  protected readonly datos = inject<DatosDialogo>(MAT_DIALOG_DATA);
}

// Devuelve true solo si el usuario presionó el botón de aceptar.
export function confirmar(dialogo: MatDialog, datos: DatosDialogo): Observable<boolean> {
  return dialogo
    .open<DialogoGeneral, DatosDialogo, boolean>(DialogoGeneral, {
      data: { textoAceptar: 'Aceptar', textoCancelar: 'Cancelar', ...datos },
      width: 'min(440px, 95vw)',
      autoFocus: 'dialog',
    })
    .afterClosed()
    .pipe(map((respuesta) => respuesta === true));
}
