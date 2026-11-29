<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class MembresiaValidator {
    public const METODOS = ['Efectivo', 'Tarjeta', 'Sinpe'];

    public function validate(array $data): array {
        $errores = [];

        foreach (['socio_id' => 'El socio', 'plan_id' => 'El plan'] as $campo => $nombre) {
            if (v::intVal()->positive()->validate($data[$campo] ?? null)->hasFailed()) {
                $errores[$campo] = $nombre . ' es obligatorio y debe ser un id válido.';
            }
        }

        $errores += $this->validateMetodo($data);
        return $errores;
    }

    public function validateMetodo(array $data): array {
        if (v::in(self::METODOS)->validate($data['metodo'] ?? null)->hasFailed()) {
            return ['metodo' => 'El método de pago debe ser Efectivo, Tarjeta o Sinpe.'];
        }
        return [];
    }
}
