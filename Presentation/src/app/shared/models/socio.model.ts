export type EstadoMembresiaSocio = 'Activa' | 'Inactiva';

export interface Socio {
  id: number;
  usuario_id: number;
  username: string;
  activo: boolean;
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string | null;
  fecha_registro: string;
  membresia_estado: EstadoMembresiaSocio;
  // Solo viene en GET /socios/{id}; los listados no la incluyen por tamaño.
  foto?: string | null;
}

export interface SocioNuevo {
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono?: string;
  username: string;
  password: string;
}

export type SocioCambios = Partial<
  Pick<Socio, 'cedula' | 'nombre_completo' | 'fecha_nacimiento' | 'telefono'>
>;

export interface FiltroSocios {
  nombre?: string;
  cedula?: string;
  membresia?: EstadoMembresiaSocio;
}
