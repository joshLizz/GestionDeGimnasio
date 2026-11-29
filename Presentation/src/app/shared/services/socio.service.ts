import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion, RespuestaData, RespuestaPaginada } from '../models/api.model';
import { MembresiaActual } from '../models/membresia.model';
import { FiltroSocios, Socio, SocioCambios, SocioNuevo } from '../models/socio.model';
import { API, OpcionesEscritura, conParametros, recursoData } from './api';

const URL = `${API}/socios`;

@Injectable({ providedIn: 'root' })
export class SocioService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroSocios>) {
    return recursoPaginado<Socio>(URL, filtros);
  }

  // Lista completa sin foto, con membresia_estado (para selects).
  todos() {
    return recursoData<Socio[]>(() => URL);
  }

  detalle(id: Signal<number | null | undefined>) {
    return recursoData<Socio>(() => (id() ? `${URL}/${id()}` : undefined));
  }

  // data es null si el socio no tiene una membresía vigente.
  membresiaActual(id: Signal<number | null | undefined>) {
    return recursoData<MembresiaActual | null>(() =>
      id() ? `${URL}/${id()}/membresia-actual` : undefined,
    );
  }

  // Lectura puntual: el formulario de edición se abre con la respuesta del GET (datos frescos).
  obtener(id: number): Observable<Socio> {
    return this.http
      .get<RespuestaData<Socio>>(`${URL}/${id}`)
      .pipe(map((respuesta) => respuesta.data));
  }

  // Para autocompletar por nombre o cédula: los primeros 10 resultados.
  buscar(texto: string, campo: 'nombre' | 'cedula' = 'nombre'): Observable<Socio[]> {
    return this.http
      .get<RespuestaPaginada<Socio>>(`${URL}/filter/0/10`, {
        params: conParametros({ [campo]: texto }),
      })
      .pipe(map((respuesta) => respuesta.data));
  }

  crear(socio: SocioNuevo, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Socio>>(URL, socio, opciones);
  }

  // El socio solo puede cambiar su telefono; el admin, cualquier campo.
  actualizar(id: number, cambios: SocioCambios, opciones?: OpcionesEscritura) {
    return this.http.put<RespuestaAccion<Socio>>(`${URL}/${id}`, cambios, opciones);
  }

  // foto: data URL de helpers/imagen.ts (PNG, JPEG o WEBP de 2 MB como máximo).
  cambiarFoto(id: number, foto: string, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion>(`${URL}/foto/${id}`, { foto }, opciones);
  }

  // 409 si tiene membresías, reservas, asistencias o rutinas: ofrecer desactivar el usuario.
  eliminar(id: number, opciones?: OpcionesEscritura) {
    return this.http.delete<RespuestaAccion>(`${URL}/${id}`, opciones);
  }
}
