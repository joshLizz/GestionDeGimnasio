<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class Reglas {
    public const MENSAJE_CEDULA = 'La cédula debe tener el formato 0-0000-0000 o ser un DIMEX de 11 o 12 dígitos.';
    public const MENSAJE_NOMBRE = 'El nombre completo debe tener entre 5 y 150 caracteres, solo letras y al menos nombre y apellido.';
    public const MENSAJE_TELEFONO = 'El teléfono debe tener el formato 0000-0000.';
    public const MENSAJE_USERNAME = 'El usuario debe tener entre 4 y 30 caracteres: minúsculas, números, punto o guion bajo.';

    public static function cedula() {
        return v::stringType()->notBlank()->regex('/^(?:[1-9]-\d{4}-\d{4}|\d{11,12})$/');
    }

    public static function nombreCompleto() {
        return v::stringType()
            ->notBlank()
            ->length(v::between(5, 150))
            ->regex('/^\p{L}{2,}(?: \p{L}{2,}){1,4}$/u');
    }

    public static function telefono() {
        return v::stringType()->regex('/^[2-8]\d{3}-\d{4}$/');
    }

    public static function username() {
        return v::stringType()->notBlank()->regex('/^[a-z0-9._]{4,30}$/');
    }

    public static function id() {
        return v::intVal()->positive();
    }

    public static function fecha() {
        return v::stringType()->notBlank()->date('Y-m-d');
    }

    public static function falla($regla, mixed $valor): bool {
        return $regla->validate($valor)->hasFailed();
    }
}
