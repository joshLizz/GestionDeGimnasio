import {
  SchemaPath,
  maxLength,
  minLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { edadEnAnios, hoyISO } from './fechas';

// Mismas expresiones y mensajes que Business/src/Validators, para que el usuario vea el error
// antes de enviar y el texto coincida con el que daría la API.
export const REGLAS = {
  cedula: {
    regex: /^(?:[1-9]-\d{4}-\d{4}|\d{11,12})$/,
    mensaje: 'La cédula debe tener el formato 0-0000-0000 o ser un DIMEX de 11 o 12 dígitos.',
  },
  nombreCompleto: {
    regex: /^\p{L}{2,}(?: \p{L}{2,}){1,4}$/u,
    mensaje:
      'El nombre completo debe tener entre 5 y 150 caracteres, solo letras y al menos nombre y apellido.',
  },
  telefono: {
    regex: /^[2-8]\d{3}-\d{4}$/,
    mensaje: 'El teléfono debe tener el formato 0000-0000.',
  },
  username: {
    regex: /^[a-z0-9._]{4,30}$/,
    mensaje:
      'El usuario debe tener entre 4 y 30 caracteres: minúsculas, números, punto o guion bajo.',
  },
  password: {
    regex: /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])\S{8,64}$/,
    mensaje:
      'La contraseña debe tener entre 8 y 64 caracteres e incluir mayúscula, minúscula y número.',
  },
  hora: {
    regex: /^(?:[01]\d|2[0-3]):[0-5]\d$/,
    mensaje: 'Use el formato HH:MM.',
  },
} as const;

type Regla = { regex: RegExp; mensaje: string };

// Valida con una expresión del backend; un campo vacío no se marca (para eso está required).
export function coincideCon(campo: SchemaPath<string>, regla: Regla): void {
  pattern(campo, regla.regex, { message: regla.mensaje });
}

export function reglaCedula(campo: SchemaPath<string>): void {
  required(campo, { message: 'La cédula es obligatoria.' });
  coincideCon(campo, REGLAS.cedula);
}

export function reglaNombreCompleto(campo: SchemaPath<string>): void {
  required(campo, { message: 'El nombre completo es obligatorio.' });
  minLength(campo, 5, { message: REGLAS.nombreCompleto.mensaje });
  maxLength(campo, 150, { message: REGLAS.nombreCompleto.mensaje });
  coincideCon(campo, REGLAS.nombreCompleto);
}

export function reglaTelefono(campo: SchemaPath<string>): void {
  coincideCon(campo, REGLAS.telefono);
}

export function reglaUsername(campo: SchemaPath<string>): void {
  required(campo, { message: 'El usuario es obligatorio.' });
  coincideCon(campo, REGLAS.username);
}

export function reglaPassword(campo: SchemaPath<string>): void {
  required(campo, { message: 'La contraseña es obligatoria.' });
  coincideCon(campo, REGLAS.password);
}

export function reglaFechaNacimiento(campo: SchemaPath<string>): void {
  required(campo, { message: 'La fecha de nacimiento es obligatoria.' });
  validate(campo, ({ value }) => {
    const fecha = value();
    if (!fecha) {
      return undefined;
    }
    if (fecha > hoyISO()) {
      return { kind: 'fechaFutura', message: 'La fecha de nacimiento no puede ser futura.' };
    }
    const edad = edadEnAnios(fecha);
    return edad < 14 || edad > 100
      ? { kind: 'edad', message: 'El socio debe tener entre 14 y 100 años.' }
      : undefined;
  });
}
