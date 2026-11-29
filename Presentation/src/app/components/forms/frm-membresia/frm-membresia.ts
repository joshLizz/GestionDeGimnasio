import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  required,
} from '@angular/forms/signals';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  firstValueFrom,
  of,
  switchMap,
} from 'rxjs';
import {
  errorGeneral,
  erroresDelServidor,
  sinAviso,
} from '../../../shared/helpers/errores-formulario';
import { hoyISO, sumarDias } from '../../../shared/helpers/fechas';
import { METODOS_PAGO, Membresia, MetodoPago } from '../../../shared/models/membresia.model';
import { Socio } from '../../../shared/models/socio.model';
import { valorDe } from '../../../shared/services/api';
import { MembresiaService } from '../../../shared/services/membresia.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PlanService } from '../../../shared/services/plan.service';
import { SocioService } from '../../../shared/services/socio.service';

// crear: socio opcional (si viene del detalle del socio ya queda elegido). renovar: solo pide el método.
export type DatosFrmMembresia =
  | { modo: 'crear'; socio?: Pick<Socio, 'id' | 'nombre_completo' | 'cedula'> }
  | { modo: 'renovar'; membresia: Membresia };

interface ModeloMembresia {
  socio_id: number | null;
  plan_id: number | null;
  metodo: MetodoPago;
}

@Component({
  selector: 'app-frm-membresia',
  imports: [
    FormRoot,
    FormField,
    CurrencyPipe,
    DatePipe,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-membresia.html',
})
export class FrmMembresia {
  private readonly membresias = inject(MembresiaService);
  private readonly socios = inject(SocioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmMembresia, boolean>);
  protected readonly datos = inject<DatosFrmMembresia>(MAT_DIALOG_DATA);

  protected readonly metodos = METODOS_PAGO;
  protected readonly renovacion = this.datos.modo === 'renovar' ? this.datos.membresia : null;
  protected readonly socioFijo = this.datos.modo === 'crear' ? this.datos.socio : undefined;

  protected readonly planes = valorDe(inject(PlanService).lista(signal(true)));

  private readonly modelo = signal<ModeloMembresia>({
    socio_id: this.socioFijo?.id ?? this.renovacion?.socio_id ?? null,
    plan_id: this.renovacion?.plan_id ?? null,
    metodo: 'Efectivo',
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.socio_id, { message: 'Elija el socio.' });
      required(campo.plan_id, { message: 'Elija el plan.' });
      required(campo.metodo, { message: 'Elija el método de pago.' });
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  // Búsqueda del socio por nombre (o por cédula si empieza con un dígito), 300 ms después de escribir.
  protected readonly busqueda = signal('');
  protected readonly sugerencias = toSignal(
    toObservable(this.busqueda).pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((texto) =>
        texto.trim().length < 2
          ? of([])
          : this.socios
              .buscar(texto.trim(), /^\d/.test(texto) ? 'cedula' : 'nombre')
              .pipe(catchError(() => of([]))),
      ),
    ),
    { initialValue: [] as Socio[] },
  );

  protected readonly planElegido = computed(() =>
    this.planes()?.find((plan) => plan.id === this.modelo().plan_id),
  );

  // Vigencia estimada: el backend cuenta la duración desde hoy (o desde el fin actual al renovar a tiempo).
  protected readonly vigenciaHasta = computed(() => {
    const plan = this.planElegido();
    if (!plan) {
      return null;
    }
    const inicio =
      this.renovacion && this.renovacion.estado === 'Activa'
        ? sumarDias(this.renovacion.fecha_fin, 1)
        : hoyISO();
    return sumarDias(inicio, plan.duracion_dias - 1);
  });

  protected elegirSocio(socio: Socio): void {
    this.modelo.update((m) => ({ ...m, socio_id: socio.id }));
    this.busqueda.set(`${socio.nombre_completo} (${socio.cedula})`);
  }

  protected escribirBusqueda(texto: string): void {
    this.busqueda.set(texto);
    this.modelo.update((m) => ({ ...m, socio_id: null }));
  }

  private async guardar(campos: FieldTree<ModeloMembresia>): Promise<TreeValidationResult> {
    const { socio_id, plan_id, metodo } = this.modelo();
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.renovacion
        ? await firstValueFrom(this.membresias.renovar(this.renovacion.id, metodo, opciones))
        : await firstValueFrom(
            this.membresias.crear({ socio_id: socio_id!, plan_id: plan_id!, metodo }, opciones),
          );
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
