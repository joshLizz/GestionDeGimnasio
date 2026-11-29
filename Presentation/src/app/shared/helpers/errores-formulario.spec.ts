import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ValidationError, form } from '@angular/forms/signals';
import { erroresDelServidor } from './errores-formulario';

const modelo = () => ({
  nombre: '',
  ejercicios: [
    { ejercicio_id: 1, series: 3 },
    { ejercicio_id: 1, series: 3 },
  ],
});

const crearFormulario = () => TestBed.runInInjectionContext(() => form(signal(modelo())));

const respuesta = (status: number, error: object) => new HttpErrorResponse({ status, error });

describe('erroresDelServidor', () => {
  it('pone cada error 422 en su campo', () => {
    const f = crearFormulario();
    const errores = erroresDelServidor(
      respuesta(422, { errors: { nombre: 'Ya existe.' } }),
      f,
    ) as ValidationError.WithOptionalFieldTree[];
    expect(errores).toHaveLength(1);
    expect(errores[0].fieldTree).toBe(f.nombre);
  });

  it('ubica los errores de rutinas por índice, en objeto o en lista', () => {
    const f = crearFormulario();
    const comoObjeto = erroresDelServidor(
      respuesta(422, { errors: { ejercicios: { '1': { ejercicio_id: 'Repetido.' } } } }),
      f,
    ) as ValidationError.WithOptionalFieldTree[];
    expect(comoObjeto[0].fieldTree).toBe(f.ejercicios[1].ejercicio_id);

    const comoLista = erroresDelServidor(
      respuesta(422, { errors: { ejercicios: [{ series: 'De 1 a 10.' }] } }),
      f,
    ) as ValidationError.WithOptionalFieldTree[];
    expect(comoLista[0].message).toBe('De 1 a 10.');
    expect(comoLista[0].fieldTree).toBe(f.ejercicios[0].series);
  });

  it('una lista de textos queda en el campo padre', () => {
    const f = crearFormulario();
    const errores = erroresDelServidor(
      respuesta(422, { errors: { ejercicios: ['La rutina debe incluir al menos un ejercicio.'] } }),
      f,
    ) as ValidationError.WithOptionalFieldTree[];
    expect(errores[0].fieldTree).toBe(f.ejercicios);
  });

  it('no devuelve errores de conexión para permitir reintentar', () => {
    expect(erroresDelServidor(respuesta(0, {}), crearFormulario())).toBeUndefined();
    expect(erroresDelServidor(respuesta(502, {}), crearFormulario())).toBeUndefined();
  });

  it('un 409 queda como error general con el texto del backend', () => {
    const resultado = erroresDelServidor(
      respuesta(409, { error: 'El socio ya tiene una rutina.' }),
      crearFormulario(),
    ) as ValidationError.WithOptionalFieldTree;
    expect(resultado.message).toBe('El socio ya tiene una rutina.');
    expect(resultado.fieldTree).toBeUndefined();
  });
});
