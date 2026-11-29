import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { filter, switchMap } from 'rxjs';
import { sinAviso } from '../../../shared/helpers/errores-formulario';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { Entrenador, FiltroEntrenadores } from '../../../shared/models/entrenador.model';
import { listaDe } from '../../../shared/services/api';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { UsuarioService } from '../../../shared/services/usuario.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { FrmEntrenador } from '../../forms/frm-entrenador/frm-entrenador';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

@Component({
  selector: 'app-entrenadores',
  imports: [
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
  ],
  templateUrl: './entrenadores.html',
})
export class Entrenadores {
  private readonly entrenadores = inject(EntrenadorService);
  private readonly usuarios = inject(UsuarioService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  protected readonly disciplinas = listaDe(inject(CatalogoService).disciplinas());

  // El filtro "disciplina" del backend busca por nombre.
  private readonly modeloFiltro = signal<Required<FiltroEntrenadores>>({
    nombre: '',
    disciplina: '',
  });
  protected readonly filtro = form(this.modeloFiltro);
  protected readonly lista = this.entrenadores.listado(this.modeloFiltro);

  protected readonly columnas = ['nombre', 'disciplina', 'contacto', 'acceso', 'acciones'];

  protected abrir(entrenador?: Entrenador): void {
    this.dialogo
      .open(FrmEntrenador, { data: { entrenador, modo: 'admin' }, width: 'min(640px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.lista.recargar());
  }

  protected cambiarAcceso(entrenador: Entrenador, activo: boolean): void {
    this.usuarios.cambiarEstado(entrenador.usuario_id, activo).subscribe(() => {
      this.notificacion.exito(
        activo ? 'Acceso activado.' : 'Acceso desactivado. Su sesión se cerró.',
      );
      this.lista.recargar();
    });
  }

  // Con clases o rutinas no se borra (409): se ofrece desactivar su acceso.
  protected eliminar(entrenador: Entrenador): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar entrenador',
      mensaje: `¿Eliminar a ${entrenador.nombre_completo}?`,
      icono: 'delete',
      textoAceptar: 'Eliminar',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.entrenadores.eliminar(entrenador.id, { context: sinAviso() })),
      )
      .subscribe({
        next: (respuesta) => {
          this.notificacion.exito(respuesta.message);
          this.lista.recargar();
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409 && entrenador.activo) {
            confirmar(this.dialogo, {
              titulo: 'No se puede eliminar',
              mensaje: `${mensajeDeError(error)}\n\n¿Desea desactivar su acceso? Conservará sus clases y rutinas.`,
              icono: 'info',
              textoAceptar: 'Desactivar acceso',
            })
              .pipe(filter(Boolean))
              .subscribe(() => this.cambiarAcceso(entrenador, false));
          } else if (error instanceof HttpErrorResponse && !esErrorDeConexion(error.status)) {
            this.notificacion.error(mensajeDeError(error));
          }
        },
      });
  }
}
