import { Component, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { Roles } from '../../../shared/models/roles';
import { AuthService } from '../../../shared/services/auth.service';
import { ReporteAsistencia } from './reporte-asistencia';
import { ReporteIngresos } from './reporte-ingresos';
import { ReporteMembresias } from './reporte-membresias';
import { ReporteOcupacion } from './reporte-ocupacion';

// El admin ve los 4 reportes; el entrenador solo el de ocupación (el backend le niega los demás).
// Cada pestaña se crea al abrirla, así solo se consulta el reporte que se está viendo.
@Component({
  selector: 'app-reportes',
  imports: [MatTabsModule, ReporteIngresos, ReporteMembresias, ReporteAsistencia, ReporteOcupacion],
  templateUrl: './reportes.html',
})
export class Reportes {
  protected readonly esAdmin = inject(AuthService).rol() === Roles.Admin;
}
