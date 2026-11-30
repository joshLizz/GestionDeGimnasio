<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\RutinaModel;
use App\Models\RutinaEjercicioModel;
use Illuminate\Database\QueryException;

class Rutina {
    private const ESTADOS = ['Activa', 'Finalizada'];

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $rutina = $this->detalle((int) $args['id']);
            if ($rutina === null) {
                return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $rutina], 200);
        }

        $rutinas = $this->consultaBase()->orderByDesc('rutinas.fecha_inicio')->get()->toArray();
        return $this->json($response, ['data' => $rutinas], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $socio = trim((string) ($params['socio'] ?? ''));
        $entrenadorId = filter_var($params['entrenador_id'] ?? null, FILTER_VALIDATE_INT);
        $estado = trim((string) ($params['estado'] ?? ''));

        $query = $this->consultaBase();
        if ($socio !== '') {
            $query->where(function ($q) use ($socio) {
                $q->where('socios.nombre_completo', 'like', "%$socio%")
                  ->orWhere('socios.cedula', 'like', "%$socio%");
            });
        }
        if ($entrenadorId !== false && $entrenadorId !== null) {
            $query->where('rutinas.entrenador_id', $entrenadorId);
        }
        if (in_array($estado, self::ESTADOS, true)) {
            $query->where('rutinas.estado', $estado);
        }

        $total = (clone $query)->count('rutinas.id');

        $rutinas = $query->orderByDesc('rutinas.fecha_inicio')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $rutinas,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        $socioId = $this->socioExistente($args['id'] ?? null);
        if ($socioId === null) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $rutinas = $this->consultaBase()
            ->where('rutinas.socio_id', $socioId)
            ->orderByDesc('rutinas.fecha_inicio')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $rutinas], 200);
    }

    public function readActiva(Request $request, Response $response, array $args): Response {
        $socioId = $this->socioExistente($args['id'] ?? null);
        if ($socioId === null) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $id = RutinaModel::query()
            ->where('socio_id', $socioId)
            ->where('estado', 'Activa')
            ->orderByDesc('id')
            ->value('id');

        return $this->json($response, ['data' => $id !== null ? $this->detalle((int) $id) : null], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $eloquent = $this->container->get('eloquent');

        [$valores, $errors] = $this->validarEncabezado($data, true);
        if (isset($valores['fecha_inicio'], $valores['fecha_fin']) && $valores['fecha_fin'] < $valores['fecha_inicio']) {
            $errors['fecha_fin'] = 'No puede ser anterior a la fecha de inicio.';
        }
        $ejercicios = [];
        if (array_key_exists('ejercicios', $data)) {
            [$ejercicios, $erroresEjercicios] = $this->validarEjercicios($data['ejercicios']);
            if ($erroresEjercicios !== []) {
                $errors['ejercicios'] = $erroresEjercicios;
            }
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $anteriores = array_map('intval', RutinaModel::query()
            ->where('socio_id', $valores['socio_id'])
            ->where('estado', 'Activa')
            ->pluck('id')
            ->all());

        try {
            $eloquent->connection()->statement('CALL sp_asignar_rutina(?, ?, ?, ?, ?, ?, @resultado)', [
                $valores['socio_id'],
                $valores['entrenador_id'],
                $valores['nombre'],
                $valores['objetivo'] ?? null,
                $valores['fecha_inicio'],
                $valores['fecha_fin'] ?? null,
            ]);
            $result = $eloquent->connection()->selectOne('SELECT @resultado AS resultado');
            $message = (string) ($result->resultado ?? '');
        } catch (QueryException $exception) {
            return $this->json($response, ['error' => 'No fue posible asignar la rutina.'], 422);
        }

        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], str_contains($message, 'no existe') ? 404 : 409);
        }

        $rutinaId = (int) RutinaModel::query()
            ->where('socio_id', $valores['socio_id'])
            ->where('estado', 'Activa')
            ->orderByDesc('id')
            ->value('id');

        // El procedimiento ya confirmó la rutina y finalizó la anterior; si los ejercicios fallan se revierten ambos cambios
        try {
            $eloquent->connection()->transaction(function () use ($rutinaId, $ejercicios): void {
                $this->guardarEjercicios($rutinaId, $ejercicios);
            });
        } catch (QueryException $exception) {
            RutinaModel::query()->where('id', $rutinaId)->delete();
            if ($anteriores !== []) {
                RutinaModel::query()->whereIn('id', $anteriores)->update(['estado' => 'Activa']);
            }
            return $this->json($response, ['error' => 'No fue posible guardar los ejercicios de la rutina.'], 422);
        }

        return $this->json($response, ['message' => $message, 'data' => $this->detalle($rutinaId)], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $rutina = RutinaModel::find($args['id'] ?? null);
        if ($rutina === null) {
            return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        unset($data['socio_id']);

        [$valores, $errors] = $this->validarEncabezado($data, false);
        $inicio = $valores['fecha_inicio'] ?? (string) $rutina->fecha_inicio;
        $fin = array_key_exists('fecha_fin', $valores) ? $valores['fecha_fin'] : $rutina->fecha_fin;
        if (!isset($errors['fecha_fin']) && $fin !== null && $fin < $inicio) {
            $errors['fecha_fin'] = 'No puede ser anterior a la fecha de inicio.';
        }

        $ejercicios = null;
        if (array_key_exists('ejercicios', $data)) {
            [$ejercicios, $erroresEjercicios] = $this->validarEjercicios($data['ejercicios']);
            if ($erroresEjercicios !== []) {
                $errors['ejercicios'] = $erroresEjercicios;
            }
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        // Si llegan ejercicios se reemplaza el plan completo para que el formulario envíe siempre la rutina entera
        $eloquent->connection()->transaction(function () use ($rutina, $valores, $ejercicios): void {
            $rutina->fill($valores);
            $rutina->save();
            if ($ejercicios !== null) {
                RutinaEjercicioModel::query()->where('rutina_id', $rutina->id)->delete();
                $this->guardarEjercicios((int) $rutina->id, $ejercicios);
            }
        });

        return $this->json($response, ['message' => 'Rutina actualizada correctamente.', 'data' => $this->detalle((int) $rutina->id)], 200);
    }

    public function finalizar(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $rutina = RutinaModel::find($args['id'] ?? null);
        if ($rutina === null) {
            return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
        }
        if ($rutina->estado !== 'Activa') {
            return $this->json($response, ['error' => 'La rutina ya está finalizada.'], 409);
        }

        $hoy = date('Y-m-d');
        $rutina->estado = 'Finalizada';
        if ($rutina->fecha_fin === null || $rutina->fecha_fin > $hoy) {
            $rutina->fecha_fin = max($hoy, (string) $rutina->fecha_inicio);
        }
        $rutina->save();

        return $this->json($response, ['message' => 'Rutina finalizada correctamente.', 'data' => $this->detalle((int) $rutina->id)], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $rutina = RutinaModel::find($args['id'] ?? null);
        if ($rutina === null) {
            return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
        }

        $rutina->delete();
        return $this->json($response, ['message' => 'La rutina ha sido eliminada exitosamente.'], 200);
    }

    private function detalle(int $id): ?array {
        $rutina = $this->consultaBase()->where('rutinas.id', $id)->first();
        if ($rutina === null) {
            return null;
        }

        $ejercicios = RutinaEjercicioModel::query()
            ->select([
                'rutina_ejercicios.id',
                'rutina_ejercicios.ejercicio_id',
                'ejercicios.nombre as nombre_ejercicio',
                'ejercicios.grupo_muscular',
                'rutina_ejercicios.dia_semana',
                'rutina_ejercicios.series',
                'rutina_ejercicios.repeticiones',
                'rutina_ejercicios.peso_kg',
                'rutina_ejercicios.orden',
                'rutina_ejercicios.notas'
            ])
            ->join('ejercicios', 'rutina_ejercicios.ejercicio_id', '=', 'ejercicios.id')
            ->where('rutina_ejercicios.rutina_id', $id)
            ->orderBy('rutina_ejercicios.dia_semana')
            ->orderBy('rutina_ejercicios.orden')
            ->get()
            ->toArray();

        return $rutina->toArray() + ['ejercicios' => $ejercicios];
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return RutinaModel::query()
            ->select([
                'rutinas.id',
                'rutinas.socio_id',
                'socios.cedula',
                'socios.nombre_completo as nombre_socio',
                'rutinas.entrenador_id',
                'entrenadores.nombre_completo as nombre_entrenador',
                'rutinas.nombre',
                'rutinas.objetivo',
                'rutinas.fecha_inicio',
                'rutinas.fecha_fin',
                'rutinas.estado'
            ])
            ->selectRaw('(SELECT COUNT(*) FROM rutina_ejercicios re WHERE re.rutina_id = rutinas.id) AS total_ejercicios')
            ->join('socios', 'rutinas.socio_id', '=', 'socios.id')
            ->join('entrenadores', 'rutinas.entrenador_id', '=', 'entrenadores.id');
    }

    private function guardarEjercicios(int $rutinaId, array $ejercicios): void {
        foreach ($ejercicios as $ejercicio) {
            RutinaEjercicioModel::create($ejercicio + ['rutina_id' => $rutinaId]);
        }
    }

    private function validarEncabezado(array $data, bool $obligatorio): array {
        $eloquent = $this->container->get('eloquent');
        $valores = [];
        $errors = [];

        if ($obligatorio) {
            $socioId = filter_var($data['socio_id'] ?? null, FILTER_VALIDATE_INT);
            if ($socioId === false || $socioId === null || $socioId < 1) {
                $errors['socio_id'] = 'Debe ser un entero positivo.';
            } else {
                $valores['socio_id'] = $socioId;
            }
        }
        if ($obligatorio || array_key_exists('entrenador_id', $data)) {
            $entrenadorId = filter_var($data['entrenador_id'] ?? null, FILTER_VALIDATE_INT);
            if ($entrenadorId === false || $entrenadorId === null || $entrenadorId < 1) {
                $errors['entrenador_id'] = 'Debe ser un entero positivo.';
            } elseif (!$obligatorio && !$eloquent->table('entrenadores')->where('id', $entrenadorId)->exists()) {
                $errors['entrenador_id'] = 'El entrenador no existe.';
            } else {
                $valores['entrenador_id'] = $entrenadorId;
            }
        }
        if ($obligatorio || array_key_exists('nombre', $data)) {
            $nombre = trim((string) ($data['nombre'] ?? ''));
            if ($nombre === '' || mb_strlen($nombre) > 100) {
                $errors['nombre'] = 'Es obligatorio y debe tener máximo 100 caracteres.';
            } else {
                $valores['nombre'] = $nombre;
            }
        }
        if (array_key_exists('objetivo', $data)) {
            $objetivo = trim((string) $data['objetivo']);
            if (mb_strlen($objetivo) > 150) {
                $errors['objetivo'] = 'Debe tener máximo 150 caracteres.';
            } else {
                $valores['objetivo'] = $objetivo === '' ? null : $objetivo;
            }
        }
        if ($obligatorio || array_key_exists('fecha_inicio', $data)) {
            $inicio = trim((string) ($data['fecha_inicio'] ?? date('Y-m-d')));
            if (!$this->fechaValida($inicio)) {
                $errors['fecha_inicio'] = 'Debe tener el formato AAAA-MM-DD.';
            } else {
                $valores['fecha_inicio'] = $inicio;
            }
        }
        if (array_key_exists('fecha_fin', $data)) {
            $fin = trim((string) $data['fecha_fin']);
            if ($fin === '') {
                $valores['fecha_fin'] = null;
            } elseif (!$this->fechaValida($fin)) {
                $errors['fecha_fin'] = 'Debe tener el formato AAAA-MM-DD.';
            } else {
                $valores['fecha_fin'] = $fin;
            }
        }

        return [$valores, $errors];
    }

    private function validarEjercicios(mixed $lista): array {
        if (!is_array($lista) || !array_is_list($lista)) {
            return [[], ['Debe ser una lista de ejercicios.']];
        }

        $eloquent = $this->container->get('eloquent');
        $existentes = array_map('intval', $eloquent->table('ejercicios')->pluck('id')->all());
        $limpios = [];
        $errors = [];

        foreach ($lista as $i => $item) {
            $item = is_array($item) ? $item : [];
            $fila = [];
            $ejercicioId = filter_var($item['ejercicio_id'] ?? null, FILTER_VALIDATE_INT);
            $dia = filter_var($item['dia_semana'] ?? null, FILTER_VALIDATE_INT);
            $series = filter_var($item['series'] ?? null, FILTER_VALIDATE_INT);
            $repeticiones = filter_var($item['repeticiones'] ?? null, FILTER_VALIDATE_INT);
            $peso = $item['peso_kg'] ?? null;
            $notas = trim((string) ($item['notas'] ?? ''));

            if ($ejercicioId === false || !in_array($ejercicioId, $existentes, true)) {
                $fila['ejercicio_id'] = 'El ejercicio no existe.';
            }
            if ($dia === false || $dia === null || $dia < 1 || $dia > 7) {
                $fila['dia_semana'] = 'Debe ser un número de 1 a 7.';
            }
            if ($series === false || $series === null || $series < 1 || $series > 20) {
                $fila['series'] = 'Debe ser un entero entre 1 y 20.';
            }
            if ($repeticiones === false || $repeticiones === null || $repeticiones < 1 || $repeticiones > 200) {
                $fila['repeticiones'] = 'Debe ser un entero entre 1 y 200.';
            }
            if ($peso !== null && $peso !== '') {
                $peso = filter_var($peso, FILTER_VALIDATE_FLOAT);
                if ($peso === false || $peso < 0 || $peso > 500) {
                    $fila['peso_kg'] = 'Debe ser un número entre 0 y 500.';
                }
            } else {
                $peso = null;
            }
            if (mb_strlen($notas) > 255) {
                $fila['notas'] = 'Debe tener máximo 255 caracteres.';
            }

            if ($fila !== []) {
                $errors[$i] = $fila;
                continue;
            }

            $limpios[] = [
                'ejercicio_id' => $ejercicioId,
                'dia_semana' => $dia,
                'series' => $series,
                'repeticiones' => $repeticiones,
                'peso_kg' => $peso,
                'orden' => filter_var($item['orden'] ?? null, FILTER_VALIDATE_INT) ?: $i + 1,
                'notas' => $notas === '' ? null : $notas,
            ];
        }

        return [$limpios, $errors];
    }

    private function socioExistente(mixed $id): ?int {
        $socioId = filter_var($id, FILTER_VALIDATE_INT);
        if ($socioId === false || $socioId < 1) {
            return null;
        }
        $eloquent = $this->container->get('eloquent');
        return $eloquent->table('socios')->where('id', $socioId)->exists() ? $socioId : null;
    }

    private function fechaValida(string $fecha): bool {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        return $parsed !== false && $parsed->format('Y-m-d') === $fecha;
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
