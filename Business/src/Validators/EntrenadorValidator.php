<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class EntrenadorValidator {
    private function reglas(): array {
        return [
            'nombre_completo' => [Reglas::nombreCompleto(), Reglas::MENSAJE_NOMBRE],
            'disciplina_id' => [Reglas::id(), 'La disciplina es obligatoria y debe ser un id válido.'],
            'certificacion' => [v::stringType()->length(v::between(3, 150)), 'La certificación debe tener entre 3 y 150 caracteres.'],
            'telefono' => [Reglas::telefono(), Reglas::MENSAJE_TELEFONO],
            'username' => [Reglas::username(), Reglas::MENSAJE_USERNAME],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];
        $opcionales = ['certificacion', 'telefono'];

        foreach ($this->reglas() as $campo => [$regla, $mensaje]) {
            $presente = array_key_exists($campo, $data);
            if (!$presente && ($parcial || in_array($campo, $opcionales, true))) {
                continue;
            }
            $valor = $data[$campo] ?? null;
            if (in_array($campo, $opcionales, true) && ($valor === null || $valor === '')) {
                continue;
            }
            if (Reglas::falla($regla, $valor)) {
                $errores[$campo] = $mensaje;
            }
        }

        if (!$parcial && !(new PasswordValidator())->esValida($data['password'] ?? null)) {
            $errores['password'] = PasswordValidator::MENSAJE;
        }

        return $errores;
    }
}
