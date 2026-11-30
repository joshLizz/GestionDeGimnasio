import { DiaSemana } from '../models/clase.model';

// Todas las fechas se arman con la hora local. toISOString() usa UTC y en Costa Rica (UTC-6)
// después de las 6 p. m. devolvería la fecha del día siguiente.
const dosDigitos = (n: number) => String(n).padStart(2, '0');

export function aISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

export function hoyISO(): string {
  return aISO(new Date());
}

// Convierte 'AAAA-MM-DD' en un Date local a medianoche (new Date('AAAA-MM-DD') la interpretaría en UTC).
export function desdeISO(iso: string): Date {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

export function sumarDias(iso: string, dias: number): string {
  const fecha = desdeISO(iso);
  fecha.setDate(fecha.getDate() + dias);
  return aISO(fecha);
}

// 1 = lunes ... 7 = domingo, igual que el backend (getDay() da 0 = domingo).
export function diaSemanaDe(iso: string): DiaSemana {
  const dia = desdeISO(iso).getDay();
  return (dia === 0 ? 7 : dia) as DiaSemana;
}

// Fechas en que se puede reservar una clase: desde hoy hasta hoy + 14 días, el mismo día de la semana.
export function fechasParaReservar(dia: DiaSemana, dias = 14): string[] {
  const hoy = hoyISO();
  const fechas: string[] = [];
  for (let i = 0; i <= dias; i++) {
    const fecha = sumarDias(hoy, i);
    if (diaSemanaDe(fecha) === dia) {
      fechas.push(fecha);
    }
  }
  return fechas;
}

export function edadEnAnios(nacimientoISO: string): number {
  const nacimiento = desdeISO(nacimientoISO);
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const yaCumplio =
    hoy.getMonth() > nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() >= nacimiento.getDate());
  if (!yaCumplio) {
    edad--;
  }
  return edad;
}

// '06:30:00' queda como '06:30'
export function horaCorta(hora: string | null | undefined): string {
  return hora ? hora.slice(0, 5) : '';
}

// Combina 'AAAA-MM-DD' y 'HH:MM[:SS]' en una fecha local, por ejemplo para saber si falta más de 1 h.
export function fechaYHora(iso: string, hora: string): Date {
  const fecha = desdeISO(iso);
  const [h, m] = hora.split(':').map(Number);
  fecha.setHours(h, m, 0, 0);
  return fecha;
}

export function nombreArchivoConFecha(base: string, extension: string): string {
  return `${base}-${hoyISO()}.${extension}`;
}

// MySQL envía 'AAAA-MM-DD HH:MM:SS'; con la 'T' el DatePipe la interpreta siempre como hora local.
export function aFechaHora(valor: string | null | undefined): string | null {
  return valor ? valor.replace(' ', 'T') : null;
}

// Rango que usan los reportes por defecto: los últimos 90 días hasta hoy.
export function rangoPorDefecto(): { desde: string; hasta: string } {
  return { desde: sumarDias(hoyISO(), -89), hasta: hoyISO() };
}
