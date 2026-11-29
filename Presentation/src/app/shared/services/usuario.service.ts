import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import { AdministradorNuevo, FiltroUsuarios, Usuario } from '../models/usuario.model';
import { API, OpcionesEscritura } from './api';

const URL = `${API}/usuarios`;

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroUsuarios>) {
    return recursoPaginado<Usuario>(URL, filtros);
  }

  crearAdministrador(datos: AdministradorNuevo, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Usuario>>(URL, datos, opciones);
  }

  // activo debe ir como booleano JSON (no 1 ni "true"). Desactivar cierra la sesión de ese usuario.
  // 409 al desactivarse a sí mismo o al último administrador activo.
  cambiarEstado(id: number, activo: boolean, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion<Usuario>>(`${URL}/estado/${id}`, { activo }, opciones);
  }

  // Cierra la sesión del usuario al que se le restablece.
  restablecerPassword(id: number, password: string, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion>(`${URL}/reset-password/${id}`, { password }, opciones);
  }
}
