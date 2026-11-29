<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class ClaseValidator {
    public const APERTURA = '05:00';
    public const CIERRE = '22:00';
    public const DURACION_MINIMA = 30;
    public const DURACION_MAXIMA = 180;

    private function reglas(): array {
        $hora = v::stringType()->regex('/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/');

        return [
            'disciplina_id' => [
                'regla' => v::intVal()->positive(),
                'mensaje' => 'La disciplina es obligatoria y debe ser un id válido.',
            ],
            'entrenador_id' => [
                'regla' => v::intVal()->positive(),
                'mensaje' => 'El entrenador es obligatorio y debe ser un id válido.',
            ],
            'dia_semana' => [
                'regla' => v::intVal()->between(1, 7),
                'mensaje' => 'El día debe ser un número de 1 (lunes) a 7 (domingo).',
            ],
            'hora_inicio' => [
                'regla' => $hora,
                'mensaje' => 'La hora de inicio debe tener el formato HH:MM.',
            ],
            'hora_fin' => [
                'regla' => $hora,
                'mensaje' => 'La hora de fin debe tener el formato HH:MM.',
            ],
            'cupo_maximo' => [
                'regla' => v::intVal()->between(1, 100),
                'mensaje' => 'El cupo debe ser un número entero entre 1 y 100.',
            ],
            'sala' => [
                'regla' => v::stringType()->length(v::between(2, 50)),
                'mensaje' => 'La sala debe tener entre 2 y 50 caracteres.',
            ],
            'activa' => [
                'regla' => v::boolType(),
                'mensaje' => 'El campo activa debe ser verdadero o falso.',
            ],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];
        $opcionales = ['sala', 'activa'];

        foreach ($this->reglas() as $campo => $config) {
            if (!array_key_exists($campo, $data) && ($parcial || in_array($campo, $opcionales, true))) {
                continue;
            }
            if ($campo === 'sala' && ($data[$campo] ?? null) === null) {
                continue;
            }
            if ($config['regla']->validate($data[$campo] ?? null)->hasFailed()) {
                $errores[$campo] = $config['mensaje'];
            }
        }

        if ($parcial && $data === []) {
            $errores['body'] = 'Debe enviar al menos un campo para actualizar.';
        }

        if (isset($data['hora_inicio'], $data['hora_fin'])
            && !isset($errores['hora_inicio']) && !isset($errores['hora_fin'])) {
            $mensaje = $this->validarHorario((string) $data['hora_inicio'], (string) $data['hora_fin']);
            if ($mensaje !== null) {
                $errores['hora_fin'] = $mensaje;
            }
        }

        return $errores;
    }

    // Las clases deben caber dentro del horario del gimnasio y durar entre 30 minutos y 3 horas
    private function validarHorario(string $inicio, string $fin): ?string {
        $minutos = static fn (string $hora): int => (int) substr($hora, 0, 2) * 60 + (int) substr($hora, 3, 2);
        $inicioMin = $minutos($inicio);
        $finMin = $minutos($fin);

        if ($finMin <= $inicioMin) {
            return 'La hora de fin debe ser posterior a la hora de inicio.';
        }
        if ($inicioMin < $minutos(self::APERTURA) || $finMin > $minutos(self::CIERRE)) {
            return 'La clase debe estar dentro del horario del gimnasio (' . self::APERTURA . ' a ' . self::CIERRE . ').';
        }
        $duracion = $finMin - $inicioMin;
        if ($duracion < self::DURACION_MINIMA || $duracion > self::DURACION_MAXIMA) {
            return 'La clase debe durar entre ' . self::DURACION_MINIMA . ' y ' . self::DURACION_MAXIMA . ' minutos.';
        }
        return null;
    }
}
