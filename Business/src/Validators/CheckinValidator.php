<?php
declare(strict_types=1);

namespace App\Validators;

final class CheckinValidator {
    public function validate(array $data): array {
        $cedula = $data['cedula'] ?? null;

        if ($cedula !== null && $cedula !== '') {
            return Reglas::falla(Reglas::cedula(), $cedula) ? ['cedula' => Reglas::MENSAJE_CEDULA] : [];
        }

        if (Reglas::falla(Reglas::id(), $data['socio_id'] ?? null)) {
            return ['socio_id' => 'Debe indicar la cédula o el id del socio.'];
        }
        return [];
    }
}
