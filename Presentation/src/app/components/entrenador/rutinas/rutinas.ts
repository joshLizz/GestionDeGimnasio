import { DatePipe } from '@angular/common';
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
import { filter, firstValueFrom, switchMap } from 'rxjs';
import { Roles } from '../../../shared/models/roles';
import { EstadoRutina, Rutina, RutinaDetalle } from '../../../shared/models/rutina.model';
import { listaDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PrintService } from '../../../shared/services/print.service';
import { RutinaService } from '../../../shared/services/rutina.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { FrmRutina } from '../../forms/frm-rutina/frm-rutina';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';
import { VerRutina } from '../../shared/ver-rutina/ver-rutina';
import { imprimirRutina } from '../../shared/vista-rutina/vista-rutina';

interface FiltroForm {
  socio: string;
  estado: EstadoRutina | '';
  entrenador_id: number | '';
}

// La usan el entrenador (solo sus rutinas) y el admin (todas, con filtro por entrenador).
@Component({
  selector: 'app-rutinas',
  imports: [
    DatePipe,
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
  templateUrl: './rutinas.html',
})
export class Rutinas {
  private readonly rutinas = inject(RutinaService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly impresion = inject(PrintService);
  private readonly auth = inject(AuthService);

  protected readonly esAdmin = this.auth.rol() === Roles.Admin;
  protected readonly entrenadores = this.esAdmin
    ? listaDe(inject(EntrenadorService).todos())
    : signal([]);

  private readonly modeloFiltro = signal<FiltroForm>({
    socio: '',
    estado: 'Activa',
    entrenador_id: '',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = this.rutinas.listado(
    computed(() => {
      const { socio, estado, entrenador_id } = this.modeloFiltro();
      return {
        socio,
        estado: estado || undefined,
        entrenador_id: this.esAdmin
          ? entrenador_id || undefined
          : (this.auth.usuario()?.perfil_id ?? undefined),
      };
    }),
  );

  protected readonly columnas = this.esAdmin
    ? ['socio', 'nombre', 'entrenador', 'vigencia', 'ejercicios', 'estado', 'acciones']
    : ['socio', 'nombre', 'vigencia', 'ejercicios', 'estado', 'acciones'];

  protected nueva(): void {
    this.abrirFormulario({});
  }

  protected async ver(rutina: Rutina): Promise<void> {
    const detalle = await this.obtener(rutina);
    if (detalle) {
      this.dialogo.open(VerRutina, { data: { rutina: detalle }, width: 'min(720px, 95vw)' });
    }
  }

  // Se edita con los datos del GET para tener los ejercicios actuales.
  protected async editar(rutina: Rutina): Promise<void> {
    const detalle = await this.obtener(rutina);
    if (detalle) {
      this.abrirFormulario({ rutina: detalle });
    }
  }

  protected async imprimir(rutina: Rutina): Promise<void> {
    const detalle = await this.obtener(rutina);
    if (detalle) {
      await imprimirRutina(this.impresion, detalle);
    }
  }

  protected finalizar(rutina: Rutina): void {
    confirmar(this.dialogo, {
      titulo: 'Finalizar rutina',
      mensaje: `¿Finalizar la rutina "${rutina.nombre}" de ${rutina.nombre_socio}? El socio dejará de verla como activa.`,
      icono: 'flag',
      textoAceptar: 'Finalizar',
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.rutinas.finalizar(rutina.id)),
      )
      .subscribe((respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.lista.recargar();
      });
  }

  protected eliminar(rutina: Rutina): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar rutina',
      mensaje: `¿Eliminar la rutina "${rutina.nombre}" de ${rutina.nombre_socio}? Esta acción no se puede deshacer.`,
      icono: 'delete',
      textoAceptar: 'Eliminar',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.rutinas.eliminar(rutina.id)),
      )
      .subscribe((respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.lista.recargar();
      });
  }

  private abrirFormulario(data: { rutina?: RutinaDetalle }): void {
    this.dialogo
      .open(FrmRutina, { data, width: 'min(1100px, 96vw)', maxWidth: '96vw' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.lista.recargar());
  }

  // Si falla, el interceptor ya mostró el aviso.
  private async obtener(rutina: Rutina): Promise<RutinaDetalle | undefined> {
    try {
      return await firstValueFrom(this.rutinas.obtener(rutina.id));
    } catch {
      return undefined;
    }
  }
}
