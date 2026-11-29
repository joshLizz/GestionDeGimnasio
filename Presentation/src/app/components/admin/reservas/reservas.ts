import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { fechaYHora, horaCorta } from '../../../shared/helpers/fechas';
import { describirClase } from '../../../shared/helpers/formato';
import { EstadoReserva, Reserva } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { ClaseService } from '../../../shared/services/clase.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { ReservaService } from '../../../shared/services/reserva.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface FiltroForm {
  fecha: string;
  clase_id: number | '';
  socio: string;
  estado: EstadoReserva | '';
}

const UNA_HORA = 60 * 60 * 1000;

// Una reserva se puede cancelar hasta 1 hora antes de que empiece la clase.
export const puedeCancelarReserva = (r: Pick<Reserva, 'estado' | 'fecha_clase' | 'hora_inicio'>) =>
  r.estado === 'Reservada' &&
  fechaYHora(r.fecha_clase, r.hora_inicio).getTime() - Date.now() > UNA_HORA;

@Component({
  selector: 'app-reservas',
  imports: [
    RouterLink,
    DatePipe,
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  templateUrl: './reservas.html',
})
export class Reservas {
  private readonly reservas = inject(ReservaService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  protected readonly clases = listaDe(inject(ClaseService).todas());
  protected readonly describirClase = describirClase;
  protected readonly horaCorta = horaCorta;
  protected readonly puedeCancelar = puedeCancelarReserva;

  private readonly modeloFiltro = signal<FiltroForm>({
    fecha: '',
    clase_id: '',
    socio: '',
    estado: '',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly lista = this.reservas.listado(
    computed(() => {
      const { clase_id, estado, ...resto } = this.modeloFiltro();
      return { ...resto, clase_id: clase_id || undefined, estado: estado || undefined };
    }),
  );

  protected readonly columnas = ['fecha', 'clase', 'socio', 'estado', 'acciones'];

  protected cancelar(reserva: Reserva): void {
    confirmar(this.dialogo, {
      titulo: 'Cancelar reserva',
      mensaje: `¿Cancelar la reserva de ${reserva.nombre_socio} para ${reserva.nombre_disciplina} el ${reserva.fecha_clase}?`,
      icono: 'event_busy',
      textoAceptar: 'Cancelar reserva',
      textoCancelar: 'Volver',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.reservas.cancelar(reserva.id)),
      )
      .subscribe((respuesta) => {
        this.notificacion.exito(respuesta.message);
        this.lista.recargar();
      });
  }
}
