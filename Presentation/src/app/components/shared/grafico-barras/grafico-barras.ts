import { Component, computed, input } from '@angular/core';
import { numero } from '../../../shared/helpers/formato';

export interface PuntoGrafico {
  etiqueta: string;
  valor: number;
}

// Gráfico de barras en CSS (una sola serie): columnas verticales o barras horizontales.
// Cada barra se puede enfocar con el teclado y muestra su valor al pasar el mouse o con el foco.
@Component({
  selector: 'app-grafico-barras',
  templateUrl: './grafico-barras.html',
  styleUrl: './grafico-barras.css',
})
export class GraficoBarras {
  readonly datos = input.required<PuntoGrafico[]>();
  readonly titulo = input.required<string>();
  readonly formato = input<(valor: number) => string>(numero);
  readonly horizontal = input(false);
  // Para porcentajes se fija 100; si no, la barra más alta ocupa todo el alto.
  readonly maximo = input<number | null>(null);

  private readonly tope = computed(
    () => this.maximo() ?? Math.max(1, ...this.datos().map((d) => d.valor)),
  );

  // Con muchas columnas solo se rotulan algunas para que las etiquetas no se encimen.
  protected readonly cadaCuantas = computed(() => Math.max(1, Math.ceil(this.datos().length / 10)));

  // Con pocas columnas (meses, días de la semana) el valor se lee sobre cada barra, sin pasar el mouse.
  protected readonly conValores = computed(() => this.datos().length <= 8);

  protected alto(valor: number): number {
    return Math.max(0, Math.min(100, (valor * 100) / this.tope()));
  }
}
