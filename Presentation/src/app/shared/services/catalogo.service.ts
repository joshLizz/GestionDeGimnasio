import { Injectable, Signal, signal } from '@angular/core';
import { Disciplina } from '../models/clase.model';
import { Ejercicio } from '../models/rutina.model';
import { API, recursoData } from './api';

// Catálogos de solo lectura cargados por los seeders (6 disciplinas y 30 ejercicios).
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  disciplinas() {
    return recursoData<Disciplina[]>(() => `${API}/disciplinas`);
  }

  ejercicios(filtro: Signal<{ grupo?: string; nombre?: string }> = signal({})) {
    return recursoData<Ejercicio[]>(
      () => `${API}/ejercicios`,
      () => filtro(),
    );
  }
}
