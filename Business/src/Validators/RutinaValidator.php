<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class RutinaValidator {
    public const DURACION_MAXIMA_DIAS = 180;
    public const MAX_EJERCICIOS = 40;

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];

        $reglas = [
            'socio_id' => [Reglas::id(), 'El socio es obligatorio y debe ser un id válido.'],
            'entrenador_id' => [Reglas::id(), 'El entrenador es obligatorio y debe ser un id válido.'],
            'nombre' => [v::stringType()->notBlank()->length(v::between(3, 100)), 'El nombre de la rutina debe tener entre 3 y 100 caracteres.'],
            'objetivo' => [v::stringType()->length(v::between(3, 150)), 'El objetivo debe tener entre 3 y 150 caracteres.'],
            'fecha_inicio' => [Reglas::fecha(), 'La fecha de inicio es obligatoria y debe tener el formato AAAA-MM-DD.'],
            'fecha_fin' => [Reglas::fecha(), 'La fecha de fin debe tener el formato AAAA-MM-DD.'],
        ];
        $opcionales = ['objetivo', 'fecha_fin'];

        foreach ($reglas as $campo => [$regla, $mensaje]) {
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

        if (!isset($errores['fecha_inicio']) && !isset($errores['fecha_fin'])
            && !empty($data['fecha_inicio']) && !empty($data['fecha_fin'])) {
            $mensaje = $this->validarVigencia((string) $data['fecha_inicio'], (string) $data['fecha_fin']);
            if ($mensaje !== null) {
                $errores['fecha_fin'] = $mensaje;
            }
        }

        if (array_key_exists('ejercicios', $data)) {
            $erroresEjercicios = $this->validateEjercicios($data['ejercicios']);
            if ($erroresEjercicios !== []) {
                $errores['ejercicios'] = $erroresEjercicios;
            }
        } elseif (!$parcial) {
            $errores['ejercicios'] = ['La rutina debe incluir al menos un ejercicio.'];
        }

        if ($parcial && $data === []) {
            $errores['body'] = 'Debe enviar al menos un campo para actualizar.';
        }

        return $errores;
    }

    public function validateEjercicios(mixed $lista): array {
        if (!is_array($lista) || !array_is_list($lista) || $lista === []) {
            return ['Debe ser una lista con al menos un ejercicio.'];
        }
        if (count($lista) > self::MAX_EJERCICIOS) {
            return ['La rutina no puede tener más de ' . self::MAX_EJERCICIOS . ' ejercicios.'];
        }

        $reglas = [
            'ejercicio_id' => [Reglas::id(), 'Debe ser un id de ejercicio válido.'],
            'dia_semana' => [v::intVal()->between(1, 7), 'Debe ser un número de 1 (lunes) a 7 (domingo).'],
            'series' => [v::intVal()->between(1, 10), 'Debe ser un entero entre 1 y 10.'],
            'repeticiones' => [v::intVal()->between(1, 100), 'Debe ser un entero entre 1 y 100.'],
        ];

        $errores = [];
        $vistos = [];
        foreach ($lista as $i => $item) {
            $item = is_array($item) ? $item : [];
            $fila = [];
            foreach ($reglas as $campo => [$regla, $mensaje]) {
                if (Reglas::falla($regla, $item[$campo] ?? null)) {
                    $fila[$campo] = $mensaje;
                }
            }
            $peso = $item['peso_kg'] ?? null;
            if ($peso !== null && $peso !== '' && Reglas::falla(v::number()->between(0, 500), $peso)) {
                $fila['peso_kg'] = 'Debe ser un número entre 0 y 500.';
            }
            $notas = $item['notas'] ?? null;
            if ($notas !== null && Reglas::falla(v::stringType()->length(v::between(0, 255)), $notas)) {
                $fila['notas'] = 'Debe tener máximo 255 caracteres.';
            }

            // Un mismo ejercicio no se repite en el mismo día; si se quiere más volumen se suben las series
            if (!isset($fila['ejercicio_id']) && !isset($fila['dia_semana'])) {
                $clave = (int) $item['ejercicio_id'] . '-' . (int) $item['dia_semana'];
                if (isset($vistos[$clave])) {
                    $fila['ejercicio_id'] = 'El ejercicio ya está asignado ese mismo día.';
                }
                $vistos[$clave] = true;
            }

            if ($fila !== []) {
                $errores[$i] = $fila;
            }
        }

        return $errores;
    }

    private function validarVigencia(string $inicio, string $fin): ?string {
        $dias = (int) (new \DateTimeImmutable($inicio))->diff(new \DateTimeImmutable($fin))->format('%r%a');
        if ($dias < 0) {
            return 'La fecha de fin no puede ser anterior a la de inicio.';
        }
        if ($dias > self::DURACION_MAXIMA_DIAS) {
            return 'Una rutina no puede durar más de ' . self::DURACION_MAXIMA_DIAS . ' días; asigne una nueva al terminar.';
        }
        return null;
    }
}
