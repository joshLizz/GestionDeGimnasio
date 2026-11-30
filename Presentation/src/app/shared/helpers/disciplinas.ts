// Un color fijo por disciplina para reconocerla de un vistazo en los horarios.
// Ninguno coincide con los colores de estado (vigente, por vencer, error); si hay más de ocho, se repiten.
const COLORES = [
  '#7592ff',
  '#2ed3b7',
  '#f670c7',
  '#fd853a',
  '#a48afb',
  '#36bffa',
  '#a6ef67',
  '#fd6f8e',
];

export function colorDisciplina(disciplinaId: number): string {
  return COLORES[(Math.max(disciplinaId, 1) - 1) % COLORES.length];
}
