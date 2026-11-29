import { Component, Injectable, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RecursoPaginado, TAMANOS_PAGINA } from '../../../shared/helpers/recurso-paginado';

@Injectable()
export class PaginadorEnEspanol extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Filas por página';
  override nextPageLabel = 'Página siguiente';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primera página';
  override lastPageLabel = 'Última página';
  override getRangeLabel = (pagina: number, tamano: number, total: number) => {
    if (total === 0) {
      return '0 de 0';
    }
    const inicio = pagina * tamano + 1;
    return `${inicio} – ${Math.min(inicio + tamano - 1, total)} de ${total}`;
  };
}

// Marco común de los listados: barra de carga, contenido proyectado (la mat-table de cada vista),
// mensajes de vacío o error y el paginador conectado al servidor.
@Component({
  selector: 'app-tabla-paginada',
  imports: [MatPaginatorModule, MatProgressBarModule, MatButtonModule, MatIconModule],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  templateUrl: './tabla-paginada.html',
  styleUrl: './tabla-paginada.css',
})
export class TablaPaginada {
  readonly datos = input.required<RecursoPaginado>();
  readonly textoVacio = input('No hay registros que coincidan con los filtros.');
  readonly etiqueta = input('Paginación');

  protected readonly tamanos = TAMANOS_PAGINA;
}
