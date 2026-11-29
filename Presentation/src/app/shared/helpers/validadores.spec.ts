import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { sumarDias, hoyISO } from './fechas';
import { REGLAS, reglaFechaNacimiento, reglaPassword } from './validadores';

describe('REGLAS (iguales al backend)', () => {
  const casos: [keyof typeof REGLAS, string[], string[]][] = [
    [
      'cedula',
      ['1-2345-6789', '12345678901', '123456789012'],
      ['0-1234-5678', '1-234-5678', '123456789'],
    ],
    ['nombreCompleto', ['Ana Rojas', 'José Pérez Núñez'], ['Ana', 'Ana R', 'Ana 123']],
    ['telefono', ['8888-1234', '2222-0000'], ['1888-1234', '88881234', '9888-1234']],
    ['username', ['cmora', 'l.vargas_2'], ['abc', 'CMora', 'c mora']],
    [
      'password',
      ['Gimnasio2026', 'Abcdefg1'],
      ['gimnasio2026', 'GIMNASIO2026', 'Gimnasio', 'Gim 2026A', 'Ab1'],
    ],
    ['hora', ['05:00', '22:00', '13:45'], ['5:00', '24:00', '12:60']],
  ];

  for (const [regla, validos, invalidos] of casos) {
    it(`${regla}: acepta y rechaza lo mismo que la API`, () => {
      validos.forEach((valor) => expect(REGLAS[regla].regex.test(valor), valor).toBe(true));
      invalidos.forEach((valor) => expect(REGLAS[regla].regex.test(valor), valor).toBe(false));
    });
  }
});

describe('reglas de Signal Forms', () => {
  it('reglaPassword muestra el mensaje de la política del backend', () => {
    TestBed.runInInjectionContext(() => {
      const f = form(signal({ clave: 'debil' }), (c) => reglaPassword(c.clave));
      expect(f.clave().errors()[0]?.message).toBe(REGLAS.password.mensaje);
    });
  });

  it('reglaFechaNacimiento rechaza fechas futuras y edades fuera de 14 a 100 años', () => {
    TestBed.runInInjectionContext(() => {
      const datos = signal({ fecha: sumarDias(hoyISO(), 1) });
      const f = form(datos, (c) => reglaFechaNacimiento(c.fecha));
      expect(f.fecha().errors()[0]?.kind).toBe('fechaFutura');

      datos.set({ fecha: sumarDias(hoyISO(), -365 * 10) });
      expect(f.fecha().errors()[0]?.kind).toBe('edad');

      datos.set({ fecha: '2000-05-10' });
      expect(f.fecha().valid()).toBe(true);
    });
  });
});
