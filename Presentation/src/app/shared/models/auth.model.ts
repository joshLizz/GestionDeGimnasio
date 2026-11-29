import { Roles } from './roles';

export interface Credenciales {
  username: string;
  password: string;
}

export interface UsuarioSesion {
  id: number;
  username: string;
  rol_id: Roles;
  perfil_id: number | null;
  nombre: string;
}

// Respuesta de POST /auth/login y POST /auth/refresh-session/{id}.
// expira_en son los segundos de vida del token (3600), no una fecha.
export interface RespuestaLogin {
  token: string;
  tkRef: string;
  expira_en: number;
  usuario: UsuarioSesion;
}

export interface TokenPayload {
  sub: number;
  username: string;
  rol_id: Roles;
  perfil_id: number | null;
  sid: string;
  iat: number;
  exp: number;
}

export interface SesionActual {
  id: number;
  username: string;
  rol_id: Roles;
  perfil_id: number | null;
  expira: string;
}

export interface CambioPassword {
  actual: string;
  nueva: string;
}
