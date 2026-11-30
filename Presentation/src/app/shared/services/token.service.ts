import { Injectable } from '@angular/core';
import { JwtHelperService } from '@auth0/angular-jwt';
import { RespuestaLogin, TokenPayload, UsuarioSesion } from '../models/auth.model';

export const CLAVE_TOKEN = 'gym_token';
const CLAVE_TKREF = 'gym_tkref';
const CLAVE_USUARIO = 'gym_usuario';
export const CLAVES_SESION = [CLAVE_TOKEN, CLAVE_TKREF, CLAVE_USUARIO];

@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly jwt = new JwtHelperService();

  get token(): string | null {
    return localStorage.getItem(CLAVE_TOKEN);
  }

  get tkRef(): string | null {
    return localStorage.getItem(CLAVE_TKREF);
  }

  get usuario(): UsuarioSesion | null {
    const texto = localStorage.getItem(CLAVE_USUARIO);
    if (!texto) {
      return null;
    }
    try {
      return JSON.parse(texto) as UsuarioSesion;
    } catch {
      return null;
    }
  }

  // La sesión depende del tkRef, no del token: un token vencido se renueva con el tkRef.
  get haySesion(): boolean {
    return !!this.tkRef && this.usuario !== null;
  }

  guardar(respuesta: RespuestaLogin): void {
    localStorage.setItem(CLAVE_TOKEN, respuesta.token);
    localStorage.setItem(CLAVE_TKREF, respuesta.tkRef);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(respuesta.usuario));
  }

  limpiar(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_TKREF);
    localStorage.removeItem(CLAVE_USUARIO);
  }

  payload(): TokenPayload | null {
    const token = this.token;
    if (!token) {
      return null;
    }
    try {
      return this.jwt.decodeToken<TokenPayload>(token);
    } catch {
      return null;
    }
  }

  // Negativo si el token ya venció.
  segundosRestantes(): number {
    const exp = this.payload()?.exp;
    return exp ? exp - Date.now() / 1000 : 0;
  }
}
