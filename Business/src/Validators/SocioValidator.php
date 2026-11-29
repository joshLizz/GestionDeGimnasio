<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class SocioValidator {
    private const EDAD_MINIMA = 14;
    private const EDAD_MAXIMA = 100;

    private function reglas(): array {
        return [
            'cedula' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->regex('/^(?:[1-9]-\d{4}-\d{4}|\d{11,12})$/'),
                'mensaje' => 'La cédula debe tener el formato 0-0000-0000 o ser un DIMEX de 11 o 12 dígitos.',
            ],
            'nombre_completo' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->length(v::between(5, 150))
                    ->regex('/^\p{L}{2,}(?: \p{L}{2,}){1,4}$/u'),
                'mensaje' => 'El nombre completo debe tener entre 5 y 150 caracteres, solo letras y al menos nombre y apellido.',
            ],
            'fecha_nacimiento' => [
                'regla' => v::stringType()->notBlank()->date('Y-m-d'),
                'mensaje' => 'La fecha de nacimiento es obligatoria y debe tener el formato AAAA-MM-DD.',
            ],
            'telefono' => [
                'regla' => v::stringType()->regex('/^[2-8]\d{3}-\d{4}$/'),
                'mensaje' => 'El teléfono debe tener el formato 0000-0000.',
            ],
            'username' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->regex('/^[a-z0-9._]{4,30}$/'),
                'mensaje' => 'El usuario debe tener entre 4 y 30 caracteres: minúsculas, números, punto o guion bajo.',
            ],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];

        foreach ($this->reglas() as $campo => $config) {
            if ($parcial && !array_key_exists($campo, $data)) {
                continue;
            }
            $valor = $data[$campo] ?? null;
            if ($campo === 'telefono' && ($valor === null || $valor === '')) {
                continue;
            }
            if ($config['regla']->validate($valor)->hasFailed()) {
                $errores[$campo] = $config['mensaje'];
            }
        }

        if (!isset($errores['fecha_nacimiento']) && isset($data['fecha_nacimiento'])) {
            $mensaje = $this->validarEdad((string) $data['fecha_nacimiento']);
            if ($mensaje !== null) {
                $errores['fecha_nacimiento'] = $mensaje;
            }
        }

        if (!$parcial && !(new PasswordValidator())->esValida($data['password'] ?? null)) {
            $errores['password'] = PasswordValidator::MENSAJE;
        }

        return $errores;
    }

    // El gimnasio solo inscribe socios entre 14 y 100 años
    private function validarEdad(string $fecha): ?string {
        $nacimiento = \DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        if ($nacimiento === false) {
            return 'La fecha de nacimiento no es válida.';
        }
        $edad = $nacimiento->diff(new \DateTimeImmutable('today'));
        if ($edad->invert === 1) {
            return 'La fecha de nacimiento no puede ser futura.';
        }
        if ($edad->y < self::EDAD_MINIMA || $edad->y > self::EDAD_MAXIMA) {
            return 'El socio debe tener entre ' . self::EDAD_MINIMA . ' y ' . self::EDAD_MAXIMA . ' años.';
        }
        return null;
    }
}
