<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class UsuarioValidator {
    public function validate(array $data): array {
        $errores = [];

        if (Reglas::falla(Reglas::username(), $data['username'] ?? null)) {
            $errores['username'] = Reglas::MENSAJE_USERNAME;
        }
        if (Reglas::falla(Reglas::nombreCompleto(), $data['nombre_completo'] ?? null)) {
            $errores['nombre_completo'] = Reglas::MENSAJE_NOMBRE;
        }
        if (!(new PasswordValidator())->esValida($data['password'] ?? null)) {
            $errores['password'] = PasswordValidator::MENSAJE;
        }

        return $errores;
    }

    public function validateEstado(array $data): array {
        if (Reglas::falla(v::boolType(), $data['activo'] ?? null)) {
            return ['activo' => 'El campo activo debe ser verdadero o falso.'];
        }
        return [];
    }

    public function validateReset(array $data): array {
        if (!(new PasswordValidator())->esValida($data['password'] ?? null)) {
            return ['password' => PasswordValidator::MENSAJE];
        }
        return [];
    }
}
