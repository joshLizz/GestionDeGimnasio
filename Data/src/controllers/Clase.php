<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\ClaseModel;

class Clase {
    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $clase = $this->consultaBase()->where('clases.id', $args['id'])->first();
            if ($clase === null) {
                return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $clase], 200);
        }

        $params = $request->getQueryParams();
        $query = $this->consultaBase();
        if (($params['activas'] ?? '') === '1') {
            $query->where('clases.activa', true);
        }

        $clases = $query->orderBy('clases.dia_semana')->orderBy('clases.hora_inicio')->get()->toArray();
        return $this->json($response, ['data' => $clases], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $disciplina = trim((string) ($params['disciplina'] ?? ''));
        $entrenador = trim((string) ($params['entrenador'] ?? ''));
        $dia = filter_var($params['dia_semana'] ?? null, FILTER_VALIDATE_INT);
        $activa = $params['activa'] ?? '';

        $query = $this->consultaBase();
        if ($disciplina !== '') {
            $query->where('disciplinas.nombre', 'like', "%$disciplina%");
        }
        if ($entrenador !== '') {
            $query->where('entrenadores.nombre_completo', 'like', "%$entrenador%");
        }
        if ($dia !== false && $dia !== null) {
            $query->where('clases.dia_semana', $dia);
        }
        if ($activa === '1' || $activa === '0') {
            $query->where('clases.activa', $activa === '1');
        }

        $total = (clone $query)->count('clases.id');

        $clases = $query->orderBy('clases.dia_semana')
            ->orderBy('clases.hora_inicio')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $clases,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function readReservas(Request $request, Response $response, array $args): Response {
        $claseId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($claseId === false || $claseId < 1) {
            return $this->json($response, ['error' => 'clase_id debe ser un entero positivo.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        if (!ClaseModel::query()->where('id', $claseId)->exists()) {
            return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
        }

        $reservas = $eloquent->connection()->select('CALL sp_obtener_reservas_clase(?)', [$claseId]);

        $fecha = trim((string) ($request->getQueryParams()['fecha'] ?? ''));
        if ($fecha !== '') {
            $reservas = array_values(array_filter($reservas, static fn($r) => $r->fecha_clase === $fecha));
        }

        return $this->json($response, ['data' => $reservas], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        [$valores, $errors] = $this->validar($data, null);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $conflicto = $this->conflictoHorario($valores, null);
        if ($conflicto !== null) {
            return $this->json($response, ['error' => $conflicto], 409);
        }

        $clase = ClaseModel::create($valores + ['activa' => true]);
        $clase = $this->consultaBase()->where('clases.id', $clase->id)->first();
        return $this->json($response, ['message' => 'Clase creada correctamente.', 'data' => $clase], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $clase = ClaseModel::find($args['id'] ?? null);
        if ($clase === null) {
            return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        [$valores, $errors] = $this->validar($data, $clase);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $clase->fill($valores);
        $bloqueo = $this->afectaReservasPendientes($clase);
        if ($bloqueo !== null) {
            return $this->json($response, ['error' => $bloqueo], 409);
        }
        if ($clase->activa) {
            $conflicto = $this->conflictoHorario($clase->only(['dia_semana', 'hora_inicio', 'hora_fin', 'sala', 'entrenador_id']), (int) $clase->id);
            if ($conflicto !== null) {
                return $this->json($response, ['error' => $conflicto], 409);
            }
        }
        $clase->save();

        $clase = $this->consultaBase()->where('clases.id', $clase->id)->first();
        return $this->json($response, ['message' => 'Clase actualizada correctamente.', 'data' => $clase], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $clase = ClaseModel::find($args['id'] ?? null);
        if ($clase === null) {
            return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
        }

        if ($eloquent->table('reservas')->where('clase_id', $clase->id)->exists()) {
            return $this->json($response, [
                'error' => 'No se puede eliminar la clase porque tiene reservas registradas. Desactívela en su lugar.'
            ], 409);
        }

        $clase->delete();
        return $this->json($response, ['message' => 'La clase ha sido eliminada exitosamente.'], 200);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return ClaseModel::query()
            ->select([
                'clases.id',
                'clases.disciplina_id',
                'disciplinas.nombre as nombre_disciplina',
                'clases.entrenador_id',
                'entrenadores.nombre_completo as nombre_entrenador',
                'clases.dia_semana',
                'clases.hora_inicio',
                'clases.hora_fin',
                'clases.cupo_maximo',
                'clases.sala',
                'clases.activa'
            ])
            ->join('disciplinas', 'clases.disciplina_id', '=', 'disciplinas.id')
            ->join('entrenadores', 'clases.entrenador_id', '=', 'entrenadores.id');
    }

    // Mover o desactivar una clase dejaría reservas en un horario que ya no existe; primero hay que cancelarlas
    private function afectaReservasPendientes(ClaseModel $clase): ?string {
        $cambiaHorario = $clase->isDirty(['dia_semana', 'hora_inicio', 'hora_fin']);
        $seDesactiva = $clase->isDirty('activa') && !$clase->activa;
        $bajaCupo = $clase->isDirty('cupo_maximo') && $clase->cupo_maximo < (int) $clase->getOriginal('cupo_maximo');
        if (!$cambiaHorario && !$seDesactiva && !$bajaCupo) {
            return null;
        }

        $eloquent = $this->container->get('eloquent');
        $pendientes = $eloquent->table('reservas')
            ->where('clase_id', $clase->id)
            ->where('estado', 'Reservada')
            ->where('fecha_clase', '>=', date('Y-m-d'));

        if ($cambiaHorario || $seDesactiva) {
            $total = (clone $pendientes)->count();
            if ($total > 0) {
                return "La clase tiene $total reservas pendientes. Cancélelas antes de cambiar el horario o desactivarla.";
            }
            return null;
        }

        $mayorOcupacion = (int) (clone $pendientes)
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('fecha_clase')
            ->orderByDesc('total')
            ->value('total');
        if ($mayorOcupacion > $clase->cupo_maximo) {
            return "No se puede bajar el cupo a {$clase->cupo_maximo}: hay una fecha con $mayorOcupacion reservas pendientes.";
        }
        return null;
    }

    // Una clase choca si es el mismo día, los horarios se traslapan y comparte sala o entrenador
    private function conflictoHorario(array $valores, ?int $excluirId): ?string {
        $query = ClaseModel::query()
            ->where('activa', true)
            ->where('dia_semana', $valores['dia_semana'])
            ->where('hora_inicio', '<', $valores['hora_fin'])
            ->where('hora_fin', '>', $valores['hora_inicio']);
        if ($excluirId !== null) {
            $query->where('id', '<>', $excluirId);
        }

        if ((clone $query)->where('entrenador_id', $valores['entrenador_id'])->exists()) {
            return 'El entrenador ya tiene otra clase en ese horario.';
        }
        if (($valores['sala'] ?? null) !== null && (clone $query)->where('sala', $valores['sala'])->exists()) {
            return 'La sala ya está ocupada en ese horario.';
        }
        return null;
    }

    private function validar(array $data, ?ClaseModel $actual): array {
        $eloquent = $this->container->get('eloquent');
        $obligatorio = $actual === null;
        $valores = [];
        $errors = [];

        if ($obligatorio || array_key_exists('disciplina_id', $data)) {
            $id = filter_var($data['disciplina_id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id === null || !$eloquent->table('disciplinas')->where('id', $id)->exists()) {
                $errors['disciplina_id'] = 'La disciplina no existe.';
            } else {
                $valores['disciplina_id'] = $id;
            }
        }
        if ($obligatorio || array_key_exists('entrenador_id', $data)) {
            $id = filter_var($data['entrenador_id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id === null || !$eloquent->table('entrenadores')->where('id', $id)->exists()) {
                $errors['entrenador_id'] = 'El entrenador no existe.';
            } else {
                $valores['entrenador_id'] = $id;
            }
        }
        if ($obligatorio || array_key_exists('dia_semana', $data)) {
            $dia = filter_var($data['dia_semana'] ?? null, FILTER_VALIDATE_INT);
            if ($dia === false || $dia === null || $dia < 1 || $dia > 7) {
                $errors['dia_semana'] = 'Debe ser un número de 1 (lunes) a 7 (domingo).';
            } else {
                $valores['dia_semana'] = $dia;
            }
        }
        foreach (['hora_inicio', 'hora_fin'] as $campo) {
            if ($obligatorio || array_key_exists($campo, $data)) {
                $hora = $this->normalizarHora((string) ($data[$campo] ?? ''));
                if ($hora === null) {
                    $errors[$campo] = 'Debe tener el formato HH:MM.';
                } else {
                    $valores[$campo] = $hora;
                }
            }
        }
        if ($obligatorio || array_key_exists('cupo_maximo', $data)) {
            $cupo = filter_var($data['cupo_maximo'] ?? null, FILTER_VALIDATE_INT);
            if ($cupo === false || $cupo === null || $cupo < 1 || $cupo > 100) {
                $errors['cupo_maximo'] = 'Debe ser un entero entre 1 y 100.';
            } else {
                $valores['cupo_maximo'] = $cupo;
            }
        }
        if (array_key_exists('sala', $data)) {
            $sala = trim((string) $data['sala']);
            if (mb_strlen($sala) > 50) {
                $errors['sala'] = 'Debe tener máximo 50 caracteres.';
            } else {
                $valores['sala'] = $sala === '' ? null : $sala;
            }
        }
        if (array_key_exists('activa', $data)) {
            $activa = filter_var($data['activa'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($activa === null) {
                $errors['activa'] = 'Debe ser verdadero o falso.';
            } else {
                $valores['activa'] = $activa;
            }
        }

        $inicio = $valores['hora_inicio'] ?? $actual?->hora_inicio;
        $fin = $valores['hora_fin'] ?? $actual?->hora_fin;
        if (!isset($errors['hora_inicio']) && !isset($errors['hora_fin']) && $inicio !== null && $fin !== null && $fin <= $inicio) {
            $errors['hora_fin'] = 'Debe ser posterior a la hora de inicio.';
        }

        return [$valores, $errors];
    }

    private function normalizarHora(string $hora): ?string {
        if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/', trim($hora), $m)) {
            return null;
        }
        return sprintf('%s:%s:%s', $m[1], $m[2], $m[4] ?? '00');
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
