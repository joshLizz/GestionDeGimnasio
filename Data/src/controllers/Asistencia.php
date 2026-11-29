<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\AsistenciaModel;
use Illuminate\Database\QueryException;

class Asistencia {
    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $asistencia = $this->consultaBase()->where('asistencias.id', $args['id'])->first();
            if ($asistencia === null) {
                return $this->json($response, ['error' => 'Asistencia no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $asistencia], 200);
        }

        $asistencias = $this->consultaBase()
            ->orderByDesc('asistencias.fecha_hora_entrada')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $asistencias], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $fecha = trim((string) ($params['fecha'] ?? ''));
        $desde = trim((string) ($params['desde'] ?? ''));
        $hasta = trim((string) ($params['hasta'] ?? ''));
        $socio = trim((string) ($params['socio'] ?? ''));

        $errors = [];
        foreach (['fecha' => $fecha, 'desde' => $desde, 'hasta' => $hasta] as $campo => $valor) {
            if ($valor !== '' && !$this->fechaValida($valor)) {
                $errors[$campo] = 'Debe tener el formato AAAA-MM-DD.';
            }
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $query = $this->consultaBase();
        if ($fecha !== '') {
            $query->whereBetween('asistencias.fecha_hora_entrada', [$fecha . ' 00:00:00', $fecha . ' 23:59:59']);
        }
        if ($desde !== '') {
            $query->where('asistencias.fecha_hora_entrada', '>=', $desde . ' 00:00:00');
        }
        if ($hasta !== '') {
            $query->where('asistencias.fecha_hora_entrada', '<=', $hasta . ' 23:59:59');
        }
        if ($socio !== '') {
            $query->where(function ($q) use ($socio) {
                $q->where('socios.nombre_completo', 'like', "%$socio%")
                  ->orWhere('socios.cedula', 'like', "%$socio%");
            });
        }

        $total = (clone $query)->count('asistencias.id');

        $asistencias = $query->orderByDesc('asistencias.fecha_hora_entrada')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $asistencias,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        $socioId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($socioId === false || $socioId < 1) {
            return $this->json($response, ['error' => 'socio_id debe ser un entero positivo.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        if (!$eloquent->table('socios')->where('id', $socioId)->exists()) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $asistencias = $this->consultaBase()
            ->where('asistencias.socio_id', $socioId)
            ->orderByDesc('asistencias.fecha_hora_entrada')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $asistencias], 200);
    }

    public function checkin(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $eloquent = $this->container->get('eloquent');

        // En recepción se marca la entrada con la cédula; la app móvil envía directamente el socio_id
        $cedula = trim((string) ($data['cedula'] ?? ''));
        if ($cedula !== '') {
            $socioId = $eloquent->table('socios')->where('cedula', $cedula)->value('id');
            if ($socioId === null) {
                return $this->json($response, ['error' => 'No existe un socio con esa cédula.'], 404);
            }
        } else {
            $socioId = filter_var($data['socio_id'] ?? null, FILTER_VALIDATE_INT);
            if ($socioId === false || $socioId === null || $socioId < 1) {
                return $this->json($response, ['errors' => ['socio_id' => 'Debe indicar la cédula o el socio_id.']], 422);
            }
        }

        try {
            $eloquent->connection()->statement('CALL sp_registrar_asistencia(?, @resultado)', [$socioId]);
            $result = $eloquent->connection()->selectOne('SELECT @resultado AS resultado');
            $message = (string) ($result->resultado ?? '');
        } catch (QueryException $exception) {
            return $this->json($response, ['error' => 'No fue posible registrar la asistencia.'], 422);
        }

        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], str_contains($message, 'no existe') ? 404 : 409);
        }

        $asistencia = $this->consultaBase()
            ->where('asistencias.socio_id', $socioId)
            ->orderByDesc('asistencias.id')
            ->first();

        return $this->json($response, ['message' => $message, 'data' => $asistencia], 201);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return AsistenciaModel::query()
            ->select([
                'asistencias.id',
                'asistencias.socio_id',
                'socios.cedula',
                'socios.nombre_completo as nombre_socio',
                'asistencias.fecha_hora_entrada'
            ])
            ->join('socios', 'asistencias.socio_id', '=', 'socios.id');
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
