import { aISO, diaSemanaDe, edadEnAnios, fechasParaReservar, horaCorta, sumarDias } from './fechas';

describe('fechas', () => {
  afterEach(() => vi.useRealTimers());

  it('usa la fecha local y no la de UTC (después de las 6 p. m. en Costa Rica)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29, 23, 30));
    expect(aISO(new Date())).toBe('2026-11-29');
  });

  it('numera los días como el backend: 1 = lunes, 7 = domingo', () => {
    expect(diaSemanaDe('2026-11-30')).toBe(1);
    expect(diaSemanaDe('2026-11-29')).toBe(7);
  });

  it('suma días cruzando de mes', () => {
    expect(sumarDias('2026-11-29', 3)).toBe('2026-12-02');
  });

  it('ofrece para reservar solo los mismos días de la semana dentro de 14 días', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29, 10, 0));
    expect(fechasParaReservar(1)).toEqual(['2026-11-30', '2026-12-07']);
    expect(fechasParaReservar(7)).toEqual(['2026-11-29', '2026-12-06', '2026-12-13']);
  });

  it('calcula la edad según si ya cumplió años', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29));
    expect(edadEnAnios('2000-11-29')).toBe(26);
    expect(edadEnAnios('2000-11-30')).toBe(25);
  });

  it('recorta los segundos de la hora', () => {
    expect(horaCorta('06:30:00')).toBe('06:30');
  });
});
