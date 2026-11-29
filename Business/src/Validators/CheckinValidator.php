<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class CheckinValidator {
    public function validate(array $data): array {
        $cedula = $data['cedula'] ?? null;
        $socioId = $data['socio_id'] ?? null;

        if ($cedula !== null && $cedula !== '') {
            if (v::stringType()->regex('/^(?:[1-9]-\d{4}-\d{4}|\d{11,12})$/')->validate($cedula)->hasFailed()) {
                return ['cedula' => 'La cédula debe tener el formato 0-0000-0000 o ser un DIMEX de 11 o 12 dígitos.'];
            }
            return [];
        }

        if (v::intVal()->positive()->validate($socioId)->hasFailed()) {
            return ['socio_id' => 'Debe indicar la cédula o el id del socio.'];
        }
        return [];
    }
}
