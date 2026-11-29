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
import { filter, switchMap } from 'rxjs';
import { NOMBRE_ROL, Roles, TODOS_LOS_ROLES } from '../../../shared/models/roles';
import { Usuario } from '../../../shared/models/usuario.model';
import { AuthService } from '../../../shared/services/auth.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { UsuarioService } from '../../../shared/services/usuario.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { DatosFrmUsuario, FrmUsuario } from '../../forms/frm-usuario/frm-usuario';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface FiltroForm {
  username: string;
  nombre: string;
  rol_id: Roles | '';
  activo: 0 | 1 | '';
}

@Component({
  selector: 'app-usuarios',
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
  templateUrl: './usuarios.html',
})
export class Usuarios {
  private readonly usuarios = inject(UsuarioService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  protected readonly miId = inject(AuthService).usuario()?.id;

  protected readonly roles = TODOS_LOS_ROLES.map((rol) => ({
    valor: rol,
    nombre: NOMBRE_ROL[rol],
  }));

  private readonly modeloFiltro = signal<FiltroForm>({
    username: '',
    nombre: '',
    rol_id: '',
    activo: '',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = this.usuarios.listado(
    computed(() => {
      const { rol_id, activo, ...texto } = this.modeloFiltro();
      return { ...texto, rol_id: rol_id || undefined, activo: activo === '' ? undefined : activo };
    }),
  );

  protected readonly columnas = ['usuario', 'nombre', 'rol', 'estado', 'acciones'];

  protected abrir(datos: DatosFrmUsuario): void {
    this.dialogo
      .open(FrmUsuario, { data: datos, width: 'min(520px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.lista.recargar());
  }

  // El backend responde 409 si es el último administrador activo; el interceptor muestra su mensaje.
  protected cambiarEstado(usuario: Usuario): void {
    const activar = !usuario.activo;
    confirmar(this.dialogo, {
      titulo: activar ? 'Activar usuario' : 'Desactivar usuario',
      mensaje: activar
        ? `${usuario.username} podrá volver a iniciar sesión.`
        : `${usuario.username} no podrá iniciar sesión y su sesión actual se cerrará. Sus datos se conservan.`,
      icono: activar ? 'person_check' : 'person_off',
      textoAceptar: activar ? 'Activar' : 'Desactivar',
      peligro: !activar,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.usuarios.cambiarEstado(usuario.id, activar)),
      )
      .subscribe(() => {
        this.notificacion.exito(activar ? 'Usuario activado.' : 'Usuario desactivado.');
        this.lista.recargar();
      });
  }
}
