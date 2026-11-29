<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\MembresiaModel;
use Illuminate\Database\QueryException;

class Membresia {
    private const METODOS = ['Efectivo', 'Tarjeta', 'Sinpe'];
    private const ESTADOS = ['Activa', 'Vencida', 'Cancelada'];

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        $this->actualizarVencidas();

        if (isset($args['id'])) {
            $membresia = $this->consultaBase()->where('membresias.id', $args['id'])->first();
            if ($membresia === null) {
                return $this->json($response, ['error' => 'Membresía no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $membresia], 200);
        }

        $membresias = $this->consultaBase()
            ->orderByDesc('membresias.fecha_inicio')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $membresias], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $this->actualizarVencidas();

        $params = $request->getQueryParams();
        $socio = trim((string) ($params['socio'] ?? ''));
        $estado = trim((string) ($params['estado'] ?? ''));
        $planId = filter_var($params['plan_id'] ?? null, FILTER_VALIDATE_INT);
        $venceEn = filter_var($params['vence_en'] ?? null, FILTER_VALIDATE_INT);

        $query = $this->consultaBase();
        if ($socio !== '') {
            $query->where(function ($q) use ($socio) {
                $q->where('socios.nombre_completo', 'like', "%$socio%")
                  ->orWhere('socios.cedula', 'like', "%$socio%");
            });
        }
        if (in_array($estado, self::ESTADOS, true)) {
            $query->where('membresias.estado', $estado);
        }
        if ($planId !== false && $planId !== null) {
            $query->where('membresias.plan_id', $planId);
        }
        if ($venceEn !== false && $venceEn !== null && $venceEn >= 0) {
            $query->where('membresias.estado', 'Activa')
                ->whereRaw('membresias.fecha_fin BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)', [$venceEn]);
        }

        $total = (clone $query)->count('membresias.id');

        $membresias = $query->orderByDesc('membresias.fecha_inicio')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $membresias,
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

        $this->actualizarVencidas();
        $membresias = $this->consultaBase()
            ->where('membresias.socio_id', $socioId)
            ->orderByDesc('membresias.fecha_inicio')
            ->get()
            ->toArray();

        return $this->json($response, ['data' => $membresias], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $socioId = filter_var($data['socio_id'] ?? null, FILTER_VALIDATE_INT);
        $planId = filter_var($data['plan_id'] ?? null, FILTER_VALIDATE_INT);
        $metodo = trim((string) ($data['metodo'] ?? ''));

        $errors = [];
        if ($socioId === false || $socioId === null || $socioId < 1) {
            $errors['socio_id'] = 'Debe ser un entero positivo.';
        }
        if ($planId === false || $planId === null || $planId < 1) {
            $errors['plan_id'] = 'Debe ser un entero positivo.';
        }
        if (!in_array($metodo, self::METODOS, true)) {
            $errors['metodo'] = 'Debe ser Efectivo, Tarjeta o Sinpe.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $message = $this->ejecutar('CALL sp_crear_membresia(?, ?, ?, @resultado)', [$socioId, $planId, $metodo]);
        if ($message === null) {
            return $this->json($response, ['error' => 'No fue posible registrar la membresía.'], 422);
        }
        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], $this->estadoError($message));
        }

        $membresia = $this->consultaBase()
            ->where('membresias.socio_id', $socioId)
            ->where('membresias.estado', 'Activa')
            ->orderByDesc('membresias.id')
            ->first();

        return $this->json($response, ['message' => $message, 'data' => $membresia], 201);
    }

    public function renovar(Request $request, Response $response, array $args): Response {
        $membresiaId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        $data = $request->getParsedBody();
        $metodo = is_array($data) ? trim((string) ($data['metodo'] ?? '')) : '';

        $errors = [];
        if ($membresiaId === false || $membresiaId === null || $membresiaId < 1) {
            $errors['id'] = 'Debe ser un entero positivo.';
        }
        if (!in_array($metodo, self::METODOS, true)) {
            $errors['metodo'] = 'Debe ser Efectivo, Tarjeta o Sinpe.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $message = $this->ejecutar('CALL sp_renovar_membresia(?, ?, @resultado)', [$membresiaId, $metodo]);
        if ($message === null) {
            return $this->json($response, ['error' => 'No fue posible renovar la membresía.'], 422);
        }
        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], $this->estadoError($message));
        }

        // Si la membresía estaba vencida el procedimiento abre una nueva, por eso se devuelve la activa del socio
        $socioId = MembresiaModel::query()->where('id', $membresiaId)->value('socio_id');
        $membresia = $this->consultaBase()
            ->where('membresias.socio_id', $socioId)
            ->where('membresias.estado', 'Activa')
            ->orderByDesc('membresias.id')
            ->first();
        return $this->json($response, ['message' => $message, 'data' => $membresia], 200);
    }

    public function cancel(Request $request, Response $response, array $args): Response {
        $this->actualizarVencidas();
        $membresia = MembresiaModel::find($args['id'] ?? null);
        if ($membresia === null) {
            return $this->json($response, ['error' => 'Membresía no encontrada.'], 404);
        }
        if ($membresia->estado !== 'Activa') {
            return $this->json($response, ['error' => 'Solo se pueden cancelar membresías activas.'], 409);
        }

        // La vigencia se corta hoy para que el socio deje de tener acceso desde este momento
        $hoy = date('Y-m-d');
        $membresia->estado = 'Cancelada';
        if ($membresia->fecha_fin > $hoy) {
            $membresia->fecha_fin = max($hoy, (string) $membresia->fecha_inicio);
        }
        $membresia->save();

        $membresia = $this->consultaBase()->where('membresias.id', $membresia->id)->first();
        return $this->json($response, ['message' => 'Membresía cancelada correctamente.', 'data' => $membresia], 200);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return MembresiaModel::query()
            ->select([
                'membresias.id',
                'membresias.socio_id',
                'socios.cedula',
                'socios.nombre_completo as nombre_socio',
                'membresias.plan_id',
                'planes.nombre as nombre_plan',
                'planes.precio',
                'membresias.fecha_inicio',
                'membresias.fecha_fin',
                'membresias.estado'
            ])
            ->selectRaw('(SELECT COALESCE(SUM(p.monto), 0) FROM pagos p WHERE p.membresia_id = membresias.id) AS total_pagado')
            ->selectRaw("CASE WHEN membresias.estado = 'Activa' THEN GREATEST(DATEDIFF(membresias.fecha_fin, CURDATE()), 0) ELSE 0 END AS dias_restantes")
            ->join('socios', 'membresias.socio_id', '=', 'socios.id')
            ->join('planes', 'membresias.plan_id', '=', 'planes.id');
    }

    private function actualizarVencidas(): void {
        $eloquent = $this->container->get('eloquent');
        $eloquent->connection()->statement('CALL sp_actualizar_membresias_vencidas(@resultado)');
    }

    private function ejecutar(string $sql, array $params): ?string {
        $eloquent = $this->container->get('eloquent');
        try {
            $eloquent->connection()->statement($sql, $params);
            $result = $eloquent->connection()->selectOne('SELECT @resultado AS resultado');
        } catch (QueryException $exception) {
            return null;
        }
        return (string) ($result->resultado ?? '');
    }

    private function estadoError(string $message): int {
        return str_contains($message, 'no existe') ? 404 : 409;
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
