<?php
declare(strict_types=1);

namespace App\Validators;

final class SocioValidator {
    private const EDAD_MINIMA = 14;
    private const EDAD_MAXIMA = 100;

    private function reglas(): array {
        return [
            'cedula' => [Reglas::cedula(), Reglas::MENSAJE_CEDULA],
            'nombre_completo' => [Reglas::nombreCompleto(), Reglas::MENSAJE_NOMBRE],
            'fecha_nacimiento' => [Reglas::fecha(), 'La fecha de nacimiento es obligatoria y debe tener el formato AAAA-MM-DD.'],
            'telefono' => [Reglas::telefono(), Reglas::MENSAJE_TELEFONO],
            'username' => [Reglas::username(), Reglas::MENSAJE_USERNAME],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];

        foreach ($this->reglas() as $campo => [$regla, $mensaje]) {
            if ($parcial && !array_key_exists($campo, $data)) {
                continue;
            }
            $valor = $data[$campo] ?? null;
            if ($campo === 'telefono' && ($valor === null || $valor === '')) {
                continue;
            }
            if (Reglas::falla($regla, $valor)) {
                $errores[$campo] = $mensaje;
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
