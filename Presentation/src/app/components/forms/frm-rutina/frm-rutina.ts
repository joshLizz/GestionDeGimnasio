import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  applyEach,
  form,
  max,
  maxLength,
  min,
  minLength,
  required,
  validate,
  validateTree,
} from '@angular/forms/signals';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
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
import { desdeISO, hoyISO, sumarDias } from '../../../shared/helpers/fechas';
import { DIAS_SEMANA, DiaSemana } from '../../../shared/models/clase.model';
import { Roles } from '../../../shared/models/roles';
import {
  Ejercicio,
  EjercicioRutinaNuevo,
  RutinaDetalle,
} from '../../../shared/models/rutina.model';
import { Socio } from '../../../shared/models/socio.model';
import { listaDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { RutinaService } from '../../../shared/services/rutina.service';
import { SocioService } from '../../../shared/services/socio.service';

export interface DatosFrmRutina {
  // Con rutina se edita (el socio no cambia); con socio se asigna una nueva a ese socio.
  rutina?: RutinaDetalle;
  socio?: Pick<Socio, 'id' | 'nombre_completo' | 'cedula'>;
}

interface FilaEjercicio {
  ejercicio_id: number | null;
  dia_semana: DiaSemana;
  series: number;
  repeticiones: number;
  peso_kg: number | null;
  notas: string;
}

interface ModeloRutina {
  socio_id: number | null;
  entrenador_id: number | null;
  nombre: string;
  objetivo: string;
  fecha_inicio: string;
  fecha_fin: string;
  ejercicios: FilaEjercicio[];
}

const MAXIMO_EJERCICIOS = 40;
const VIGENCIA_MAXIMA = 180;

const filaNueva = (dia: DiaSemana = 1): FilaEjercicio => ({
  ejercicio_id: null,
  dia_semana: dia,
  series: 3,
  repeticiones: 12,
  peso_kg: null,
  notas: '',
});

@Component({
  selector: 'app-frm-rutina',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-rutina.html',
})
export class FrmRutina {
  private readonly rutinas = inject(RutinaService);
  private readonly socios = inject(SocioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmRutina, boolean>);
  private readonly auth = inject(AuthService);
  private readonly datos = inject<DatosFrmRutina>(MAT_DIALOG_DATA);

  protected readonly rutina = this.datos.rutina;
  protected readonly socioFijo = this.datos.socio;
  protected readonly esAdmin = this.auth.rol() === Roles.Admin;
  protected readonly dias = DIAS_SEMANA;
  protected readonly maximo = MAXIMO_EJERCICIOS;

  protected readonly entrenadores = this.esAdmin
    ? listaDe(inject(EntrenadorService).todos())
    : signal([]);
  private readonly catalogo = listaDe(inject(CatalogoService).ejercicios());

  // Ejercicios agrupados por grupo muscular para el select.
  protected readonly grupos = computed(() => {
    const porGrupo = new Map<string, Ejercicio[]>();
    for (const ejercicio of this.catalogo()) {
      porGrupo.set(ejercicio.grupo_muscular, [
        ...(porGrupo.get(ejercicio.grupo_muscular) ?? []),
        ejercicio,
      ]);
    }
    return [...porGrupo.entries()].map(([grupo, ejercicios]) => ({ grupo, ejercicios }));
  });

  private readonly modelo = signal<ModeloRutina>({
    socio_id: this.rutina?.socio_id ?? this.socioFijo?.id ?? null,
    entrenador_id:
      this.rutina?.entrenador_id ??
      (this.esAdmin ? null : (this.auth.usuario()?.perfil_id ?? null)),
    nombre: this.rutina?.nombre ?? '',
    objetivo: this.rutina?.objetivo ?? '',
    fecha_inicio: this.rutina?.fecha_inicio ?? hoyISO(),
    fecha_fin: this.rutina?.fecha_fin ?? sumarDias(hoyISO(), 59),
    ejercicios: this.rutina
      ? [...this.rutina.ejercicios]
          .sort((a, b) => a.dia_semana - b.dia_semana || a.orden - b.orden)
          .map((e) => ({
            ejercicio_id: e.ejercicio_id,
            dia_semana: e.dia_semana,
            series: e.series,
            repeticiones: e.repeticiones,
            peso_kg: e.peso_kg,
            notas: e.notas ?? '',
          }))
      : [filaNueva()],
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.socio_id, { message: 'Elija el socio.' });
      if (this.esAdmin) {
        required(campo.entrenador_id, { message: 'Elija el entrenador.' });
      }
      required(campo.nombre, { message: 'El nombre es obligatorio.' });
      minLength(campo.nombre, 3, { message: 'Debe tener entre 3 y 100 caracteres.' });
      maxLength(campo.nombre, 100, { message: 'Debe tener entre 3 y 100 caracteres.' });
      validate(campo.objetivo, ({ value }) => {
        const texto = value().trim();
        return texto && (texto.length < 3 || texto.length > 150)
          ? { kind: 'longitud', message: 'Debe tener entre 3 y 150 caracteres.' }
          : undefined;
      });
      required(campo.fecha_inicio, { message: 'La fecha de inicio es obligatoria.' });
      validate(campo.fecha_fin, ({ value, valueOf }) => {
        const fin = value();
        const inicio = valueOf(campo.fecha_inicio);
        if (!fin || !inicio) {
          return undefined;
        }
        const dias = Math.round(
          (desdeISO(fin).getTime() - desdeISO(inicio).getTime()) / 86_400_000,
        );
        if (dias < 0) {
          return { kind: 'orden', message: 'No puede ser anterior a la fecha de inicio.' };
        }
        return dias > VIGENCIA_MAXIMA
          ? { kind: 'vigencia', message: `Una rutina dura como máximo ${VIGENCIA_MAXIMA} días.` }
          : undefined;
      });

      validate(campo.ejercicios, ({ value }) => {
        if (value().length === 0) {
          return { kind: 'vacia', message: 'Agregue al menos un ejercicio.' };
        }
        return value().length > MAXIMO_EJERCICIOS
          ? { kind: 'maximo', message: `Máximo ${MAXIMO_EJERCICIOS} ejercicios por rutina.` }
          : undefined;
      });
      applyEach(campo.ejercicios, (fila) => {
        required(fila.ejercicio_id, { message: 'Elija el ejercicio.' });
        required(fila.series, { message: 'Requerido.' });
        min(fila.series, 1, { message: 'De 1 a 10.' });
        max(fila.series, 10, { message: 'De 1 a 10.' });
        required(fila.repeticiones, { message: 'Requerido.' });
        min(fila.repeticiones, 1, { message: 'De 1 a 100.' });
        max(fila.repeticiones, 100, { message: 'De 1 a 100.' });
        validate(fila.peso_kg, ({ value }) => {
          const peso = value();
          return peso !== null && (peso < 0 || peso > 500)
            ? { kind: 'rango', message: 'De 0 a 500 kg.' }
            : undefined;
        });
        maxLength(fila.notas, 255, { message: 'Máximo 255 caracteres.' });
      });
      // Igual que el backend: el mismo ejercicio no se repite en el mismo día (se suben las series).
      validateTree(campo.ejercicios, ({ value, fieldTree }) => {
        const vistos = new Set<string>();
        const errores: ValidationError.WithFieldTree[] = [];
        value().forEach((fila, i) => {
          if (fila.ejercicio_id === null) {
            return;
          }
          const clave = `${fila.ejercicio_id}-${fila.dia_semana}`;
          if (vistos.has(clave)) {
            errores.push({
              kind: 'repetido',
              message: 'Ya está asignado ese mismo día.',
              fieldTree: fieldTree[i]!.ejercicio_id,
            });
          }
          vistos.add(clave);
        });
        return errores;
      });
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));
  protected readonly errorEjercicios = computed(
    () => this.formulario.ejercicios().errors()[0]?.message ?? null,
  );
  protected readonly cantidad = computed(() => this.modelo().ejercicios.length);

  // Búsqueda del socio (solo al asignar una rutina nueva sin socio elegido). El texto no está enlazado al
  // formulario y el envío no lo marca como tocado, así que se marca al salir del campo o al guardar.
  protected readonly busqueda = signal('');
  protected readonly socioTocado = signal(false);
  protected readonly errorSocio: ErrorStateMatcher = {
    isErrorState: () => this.socioTocado() && this.formulario.socio_id().invalid(),
  };
  private readonly inputSocio = viewChild('buscadorSocio', { read: MatInput });
  // Sin NgControl, MatInput no recalcula su estado de error por sí solo.
  private readonly refrescarErrorSocio = effect(() => {
    this.errorSocio.isErrorState(null, null);
    this.inputSocio()?.updateErrorState();
  });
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

  protected elegirSocio(socio: Socio): void {
    this.modelo.update((m) => ({ ...m, socio_id: socio.id }));
    this.busqueda.set(`${socio.nombre_completo} (${socio.cedula})`);
  }

  protected escribirBusqueda(texto: string): void {
    this.busqueda.set(texto);
    this.modelo.update((m) => ({ ...m, socio_id: null }));
  }

  protected agregar(): void {
    this.modelo.update((m) => {
      const ultimoDia = m.ejercicios.at(-1)?.dia_semana ?? 1;
      return { ...m, ejercicios: [...m.ejercicios, filaNueva(ultimoDia)] };
    });
  }

  protected quitar(indice: number): void {
    this.modelo.update((m) => ({ ...m, ejercicios: m.ejercicios.filter((_, i) => i !== indice) }));
  }

  private async guardar(campos: FieldTree<ModeloRutina>): Promise<TreeValidationResult> {
    const m = this.modelo();
    const ejercicios: EjercicioRutinaNuevo[] = m.ejercicios.map((e) => ({
      ejercicio_id: e.ejercicio_id!,
      dia_semana: e.dia_semana,
      series: e.series,
      repeticiones: e.repeticiones,
      peso_kg: e.peso_kg,
      ...(e.notas.trim() ? { notas: e.notas.trim() } : {}),
    }));
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.rutina
        ? await firstValueFrom(
            this.rutinas.actualizar(
              this.rutina.id,
              {
                nombre: m.nombre.trim(),
                objetivo: m.objetivo.trim() || undefined,
                fecha_inicio: m.fecha_inicio,
                fecha_fin: m.fecha_fin || undefined,
                ejercicios,
                ...(this.esAdmin && m.entrenador_id ? { entrenador_id: m.entrenador_id } : {}),
              },
              opciones,
            ),
          )
        : await firstValueFrom(
            this.rutinas.crear(
              {
                socio_id: m.socio_id!,
                // Para el entrenador el backend usa siempre el de su sesión.
                entrenador_id: m.entrenador_id!,
                nombre: m.nombre.trim(),
                fecha_inicio: m.fecha_inicio,
                ejercicios,
                ...(m.objetivo.trim() ? { objetivo: m.objetivo.trim() } : {}),
                ...(m.fecha_fin ? { fecha_fin: m.fecha_fin } : {}),
              },
              opciones,
            ),
          );
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
