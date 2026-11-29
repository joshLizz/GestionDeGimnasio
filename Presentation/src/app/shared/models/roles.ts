export enum Roles {
  Admin = 1,
  Entrenador = 2,
  Socio = 3,
}

export const NOMBRE_ROL: Record<Roles, string> = {
  [Roles.Admin]: 'Administrador',
  [Roles.Entrenador]: 'Entrenador',
  [Roles.Socio]: 'Socio',
};

export const INICIO_POR_ROL: Record<Roles, string> = {
  [Roles.Admin]: '/admin/dashboard',
  [Roles.Entrenador]: '/entrenador/clases',
  [Roles.Socio]: '/socio/inicio',
};

export const TODOS_LOS_ROLES: Roles[] = [Roles.Admin, Roles.Entrenador, Roles.Socio];
