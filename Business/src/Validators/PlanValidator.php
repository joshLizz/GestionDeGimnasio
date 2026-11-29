<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class PlanValidator {
    private function reglas(): array {
        return [
            'nombre' => [
                'regla' => v::stringType()->notBlank()->length(v::between(3, 100)),
                'mensaje' => 'El nombre del plan es obligatorio y debe tener entre 3 y 100 caracteres.',
            ],
            'duracion_dias' => [
                'regla' => v::intVal()->between(1, 730),
                'mensaje' => 'La duración debe ser un número entero de días entre 1 y 730.',
            ],
            'precio' => [
                'regla' => v::number()->greaterThan(0)->lessThan(10000000),
                'mensaje' => 'El precio debe ser un número mayor que 0 y menor que 10 000 000.',
            ],
            'activo' => [
                'regla' => v::boolType(),
                'mensaje' => 'El campo activo debe ser verdadero o falso.',
            ],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];

        foreach ($this->reglas() as $campo => $config) {
            $presente = array_key_exists($campo, $data);
            if (!$presente && ($parcial || $campo === 'activo')) {
                continue;
            }
            if ($config['regla']->validate($data[$campo] ?? null)->hasFailed()) {
                $errores[$campo] = $config['mensaje'];
            }
        }

        if ($parcial && $data === []) {
            $errores['body'] = 'Debe enviar al menos un campo para actualizar.';
        }

        return $errores;
    }
}
