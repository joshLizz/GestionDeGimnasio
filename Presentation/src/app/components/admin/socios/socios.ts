import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { filter, firstValueFrom, switchMap } from 'rxjs';
import { sinAviso } from '../../../shared/helpers/errores-formulario';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { EstadoMembresiaSocio, Socio } from '../../../shared/models/socio.model';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PrintService } from '../../../shared/services/print.service';
import { SocioService } from '../../../shared/services/socio.service';
import { UsuarioService } from '../../../shared/services/usuario.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { FrmSocio } from '../../forms/frm-socio/frm-socio';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface FiltroForm {
  nombre: string;
  cedula: string;
  membresia: EstadoMembresiaSocio | '';
}

@Component({
  selector: 'app-socios',
  imports: [
    RouterLink,
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './socios.html',
})
export class Socios {
  private readonly socios = inject(SocioService);
  private readonly usuarios = inject(UsuarioService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly impresion = inject(PrintService);

  private readonly modeloFiltro = signal<FiltroForm>({ nombre: '', cedula: '', membresia: '' });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = this.socios.listado(
    computed(() => {
      const { membresia, ...texto } = this.modeloFiltro();
      return { ...texto, membresia: membresia || undefined };
    }),
  );

  protected readonly columnas = ['cedula', 'nombre', 'telefono', 'membresia', 'acceso', 'acciones'];

  protected nuevo(): void {
    this.abrirFormulario();
  }

  // Se abre con los datos del GET, no con los de la fila, para editar siempre la versión actual.
  protected async editar(socio: Socio): Promise<void> {
    try {
      this.abrirFormulario(await firstValueFrom(this.socios.obtener(socio.id)));
    } catch (error) {
      this.avisarError(error);
    }
  }

  private abrirFormulario(socio?: Socio): void {
    this.dialogo
      .open(FrmSocio, { data: { socio }, width: 'min(640px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.lista.recargar());
  }

  protected eliminar(socio: Socio): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar socio',
      mensaje: `¿Eliminar a ${socio.nombre_completo}? Esta acción no se puede deshacer.`,
      icono: 'delete',
      textoAceptar: 'Eliminar',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.socios.eliminar(socio.id, { context: sinAviso() })),
      )
      .subscribe({
        next: (respuesta) => {
          this.notificacion.exito(respuesta.message);
          this.lista.recargar();
        },
        error: (error) => this.trasErrorAlEliminar(error, socio),
      });
  }

  // Un socio con historial no se borra (409): se ofrece desactivar su acceso, que conserva los datos.
  private trasErrorAlEliminar(error: unknown, socio: Socio): void {
    if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
      this.avisarError(error);
      return;
    }
    confirmar(this.dialogo, {
      titulo: 'No se puede eliminar',
      mensaje: `${mensajeDeError(error)}\n\n¿Desea desactivar su acceso? Conservará todo su historial.`,
      icono: 'info',
      textoAceptar: 'Desactivar acceso',
    })
      .pipe(filter(Boolean))
      .subscribe(() => this.cambiarAcceso(socio, false));
  }

  protected cambiarAcceso(socio: Socio, activo: boolean): void {
    this.usuarios.cambiarEstado(socio.usuario_id, activo).subscribe(() => {
      this.notificacion.exito(
        activo ? 'Acceso activado.' : 'Acceso desactivado. Su sesión se cerró.',
      );
      this.lista.recargar();
    });
  }

  protected exportar(): void {
    void this.impresion.pdf({
      titulo: 'Socios',
      columnas: ['Cédula', 'Nombre', 'Teléfono', 'Membresía', 'Acceso'],
      filas: this.lista
        .filas()
        .map((s) => [
          s.cedula,
          s.nombre_completo,
          s.telefono,
          s.membresia_estado,
          s.activo ? 'Activo' : 'Inactivo',
        ]),
      archivo: 'socios',
    });
  }

  private avisarError(error: unknown): void {
    if (error instanceof HttpErrorResponse && !esErrorDeConexion(error.status)) {
      this.notificacion.error(mensajeDeError(error));
    }
  }
}
