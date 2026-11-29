<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class PasswordValidator {
    public const MENSAJE = 'La contraseña debe tener entre 8 y 64 caracteres e incluir mayúscula, minúscula y número.';

    public function esValida(mixed $password): bool {
        return !v::stringType()
            ->notBlank()
            ->length(v::between(8, 64))
            ->regex('/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])\S{8,64}$/')
            ->validate($password)
            ->hasFailed();
    }

    public function validateChange(array $data): array {
        $errores = [];
        $actual = $data['actual'] ?? null;
        $nueva = $data['nueva'] ?? null;

        if (!is_string($actual) || $actual === '') {
            $errores['actual'] = 'La contraseña actual es obligatoria.';
        }
        if (!$this->esValida($nueva)) {
            $errores['nueva'] = self::MENSAJE;
        } elseif ($nueva === $actual) {
            $errores['nueva'] = 'La nueva contraseña debe ser distinta de la actual.';
        }

        return $errores;
    }
}
