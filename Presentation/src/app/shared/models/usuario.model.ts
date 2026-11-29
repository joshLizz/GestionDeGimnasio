import { Roles } from './roles';

export interface Usuario {
  id: number;
  username: string;
  rol_id: Roles;
  nombre_rol: string;
  activo: boolean;
  nombre_completo: string | null;
  perfil_id: number | null;
}

// POST /usuarios crea siempre un administrador; socios y entrenadores se crean en sus módulos.
export interface AdministradorNuevo {
  username: string;
  password: string;
  nombre_completo: string;
}

export interface FiltroUsuarios {
  username?: string;
  nombre?: string;
  rol_id?: Roles;
  activo?: 0 | 1;
}
