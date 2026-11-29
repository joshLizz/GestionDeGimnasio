import { Component, computed, input } from '@angular/core';
import { numero } from '../../../shared/helpers/formato';
import { PuntoGrafico } from '../grafico-barras/grafico-barras';

// Línea de 2 px en SVG para cambios en el tiempo. Encima hay una franja invisible por punto
// que muestra la guía vertical, el punto y el valor al pasar el mouse o con el teclado.
@Component({
  selector: 'app-grafico-linea',
  templateUrl: './grafico-linea.html',
  styleUrl: './grafico-linea.css',
})
export class GraficoLinea {
  readonly datos = input.required<PuntoGrafico[]>();
  readonly titulo = input.required<string>();
  readonly formato = input<(valor: number) => string>(numero);

  private readonly tope = computed(() => Math.max(1, ...this.datos().map((d) => d.valor)));

  // Coordenadas en un lienzo de 1000 x 100 que el SVG estira al ancho disponible.
  protected readonly puntos = computed(() => {
    const datos = this.datos();
    const paso = datos.length > 1 ? 1000 / (datos.length - 1) : 0;
    return datos.map((d, i) => ({
      ...d,
      x: datos.length > 1 ? i * paso : 500,
      y: 100 - (d.valor * 100) / this.tope(),
    }));
  });

  protected readonly trazo = computed(() =>
    this.puntos()
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' '),
  );

  protected readonly cadaCuantas = computed(() => Math.max(1, Math.ceil(this.datos().length / 8)));
}
