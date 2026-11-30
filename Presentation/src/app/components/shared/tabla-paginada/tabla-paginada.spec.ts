import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RecursoPaginado } from '../../../shared/helpers/recurso-paginado';
import { TablaPaginada } from './tabla-paginada';

// Recurso falso con signals: la tabla solo lee su estado y llama a recargar y cambiarPagina.
function recursoFalso(total: number, offset = 0) {
  const estado = {
    cargando: signal(false),
    conError: signal(false),
    total: signal(total),
    pagina: signal({ offset, limit: 10 }),
    recargar: vi.fn(),
    cambiarPagina: vi.fn(),
  };
  return { estado, recurso: estado as unknown as RecursoPaginado };
}

async function montar(recurso: RecursoPaginado, textoVacio?: string) {
  const fixture = TestBed.createComponent(TablaPaginada);
  fixture.componentRef.setInput('datos', recurso);
  if (textoVacio) {
    fixture.componentRef.setInput('textoVacio', textoVacio);
  }
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('TablaPaginada', () => {
  it('muestra el texto de vacío cuando no hay registros', async () => {
    const { recurso } = recursoFalso(0);
    const html = await montar(recurso, 'No hay socios.');
    expect(html.textContent).toContain('No hay socios.');
  });

  it('ante un error ofrece reintentar', async () => {
    const { estado, recurso } = recursoFalso(0);
    estado.conError.set(true);
    const html = await montar(recurso);
    expect(html.querySelector('[role=alert]')?.textContent).toContain('No se pudieron cargar');
    html.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    expect(estado.recargar).toHaveBeenCalled();
  });

  it('el paginador muestra el rango en español y avisa el cambio de página', async () => {
    const { estado, recurso } = recursoFalso(25, 10);
    const html = await montar(recurso);
    expect(html.querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe(
      '11 – 20 de 25',
    );
    html.querySelector<HTMLButtonElement>('button[aria-label="Página siguiente"]')!.click();
    expect(estado.cambiarPagina).toHaveBeenCalledWith(
      expect.objectContaining({ pageIndex: 2, pageSize: 10 }),
    );
  });
});
