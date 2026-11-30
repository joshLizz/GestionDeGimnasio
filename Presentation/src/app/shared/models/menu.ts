import { Routes } from '@angular/router';
import { Roles } from './roles';

// Se declara en data.menu de cada ruta que debe aparecer en el menú lateral.
export interface EntradaMenu {
  etiqueta: string;
  icono: string;
  // Con este texto corto la vista también aparece en la barra inferior del teléfono (máximo cinco).
  barra?: string;
}

export interface OpcionMenu extends EntradaMenu {
  ruta: string;
}

// El menú se arma desde las rutas: solo muestra vistas que existen y que el rol puede abrir.
// Los roles se heredan de la ruta padre (admin, entrenador, socio).
export function menuDelRol(rutas: Routes, rol: Roles): OpcionMenu[] {
  const opciones: OpcionMenu[] = [];

  const recorrer = (lista: Routes, base: string, rolesPadre?: Roles[]) => {
    for (const ruta of lista) {
      const roles = (ruta.data?.['roles'] as Roles[] | undefined) ?? rolesPadre;
      const camino = [base, ruta.path].filter(Boolean).join('/');
      const menu = ruta.data?.['menu'] as EntradaMenu | undefined;
      if (menu && roles?.includes(rol)) {
        opciones.push({ ...menu, ruta: `/${camino}` });
      }
      if (ruta.children) {
        recorrer(ruta.children, camino, roles);
      }
    }
  };

  recorrer(rutas, '');
  return opciones;
}
