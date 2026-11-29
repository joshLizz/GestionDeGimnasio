<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class ReservaValidator {
    public const DIAS_ANTICIPACION = 14;

    public function validate(array $data, ?\DateTimeImmutable $hoy = null): array {
        $errores = [];
        $hoy ??= new \DateTimeImmutable('today');

        foreach (['socio_id' => 'El socio', 'clase_id' => 'La clase'] as $campo => $nombre) {
            if (v::intVal()->positive()->validate($data[$campo] ?? null)->hasFailed()) {
                $errores[$campo] = $nombre . ' es obligatorio y debe ser un id válido.';
            }
        }

        $fecha = $data['fecha_clase'] ?? null;
        if (v::stringType()->notBlank()->date('Y-m-d')->validate($fecha)->hasFailed()) {
            $errores['fecha_clase'] = 'La fecha de la clase es obligatoria y debe tener el formato AAAA-MM-DD.';
            return $errores;
        }

        // Las reservas se abren con dos semanas de anticipación para que los cupos no se acaparen
        $fechaClase = new \DateTimeImmutable($fecha);
        if ($fechaClase < $hoy) {
            $errores['fecha_clase'] = 'No se puede reservar una fecha pasada.';
        } elseif ($fechaClase > $hoy->modify('+' . self::DIAS_ANTICIPACION . ' days')) {
            $errores['fecha_clase'] = 'Solo se puede reservar con un máximo de ' . self::DIAS_ANTICIPACION . ' días de anticipación.';
        }

        return $errores;
    }
}
