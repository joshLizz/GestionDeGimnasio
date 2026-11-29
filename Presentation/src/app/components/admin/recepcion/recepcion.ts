import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { FormField, FormRoot, TreeValidationResult, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { sinAviso } from '../../../shared/helpers/errores-formulario';
import { aFechaHora, hoyISO } from '../../../shared/helpers/fechas';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { reglaCedula } from '../../../shared/helpers/validadores';
import { AsistenciaService } from '../../../shared/services/asistencia.service';
import { TablaPaginada } from '../../shared/tabla-paginada/tabla-paginada';

interface Resultado {
  tipo: 'ok' | 'aviso' | 'error';
  titulo: string;
  detalle: string;
}

// Mostrador de entrada: se escribe la cédula (o se lee con un lector de código de barras, que teclea y
// envía Enter) y el resultado se ve grande. El campo vuelve a quedar listo para el siguiente socio.
@Component({
  selector: 'app-recepcion',
  imports: [
    RouterLink,
    DatePipe,
    FormRoot,
    FormField,
    TablaPaginada,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './recepcion.html',
})
export class Recepcion {
  private readonly asistencias = inject(AsistenciaService);
  private readonly campoCedula = viewChild.required<ElementRef<HTMLInputElement>>('campoCedula');

  protected readonly aFechaHora = aFechaHora;
  protected readonly resultado = signal<Resultado | null>(null);

  private readonly modelo = signal({ cedula: '' });
  protected readonly formulario = form(this.modelo, (campo) => reglaCedula(campo.cedula), {
    submission: { action: () => this.registrar() },
  });

  protected readonly hoy = this.asistencias.listado(signal({ fecha: hoyISO() }));
  protected readonly columnas = ['hora', 'socio'];

  constructor() {
    afterNextRender(() => this.enfocar());
  }

  private async registrar(): Promise<TreeValidationResult> {
    const cedula = this.modelo().cedula.trim();
    try {
      const respuesta = await firstValueFrom(
        this.asistencias.checkin(cedula, { context: sinAviso() }),
      );
      this.resultado.set({
        tipo: 'ok',
        titulo: `Bienvenido, ${respuesta.data?.nombre_socio ?? cedula}`,
        detalle: respuesta.message,
      });
      this.hoy.recargar();
    } catch (error) {
      this.resultado.set(this.resultadoDeError(error, cedula));
    }
    this.modelo.set({ cedula: '' });
    this.formulario.cedula().reset();
    this.enfocar();
    return undefined;
  }

  // 409: ya entró hoy o la membresía no está vigente. 404: la cédula no existe.
  private resultadoDeError(error: unknown, cedula: string): Resultado {
    if (!(error instanceof HttpErrorResponse) || esErrorDeConexion(error.status)) {
      return {
        tipo: 'error',
        titulo: 'No se pudo registrar',
        detalle: 'Revise la conexión e intente de nuevo.',
      };
    }
    const texto = mensajeDeError(error).replace(/^Error:\s*/, '');
    return error.status === 409
      ? { tipo: 'aviso', titulo: 'Entrada no registrada', detalle: texto }
      : { tipo: 'error', titulo: `Cédula ${cedula}`, detalle: texto };
  }

  private enfocar(): void {
    this.campoCedula().nativeElement.focus();
  }
}
