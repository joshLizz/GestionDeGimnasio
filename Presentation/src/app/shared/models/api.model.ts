export interface RespuestaData<T> {
  data: T;
}

export interface Paginacion {
  offset: number;
  limit: number;
  total: number;
}

export interface RespuestaPaginada<T> {
  data: T[];
  pagination: Paginacion;
}

export interface RespuestaAccion<T = unknown> {
  message: string;
  data?: T;
}

// En rutinas los errores de ejercicios llegan por índice: { ejercicios: { "2": { series: "..." } } }.
// Si las filas con error son 0..n seguidas, PHP los serializa como lista: [{ series: "..." }].
export type ErroresPorIndice = Record<string, Record<string, string>> | Record<string, string>[];

export type ErroresCampo = Record<string, string | string[] | ErroresPorIndice>;

export interface ErrorApi {
  error?: string;
  errors?: ErroresCampo;
}
