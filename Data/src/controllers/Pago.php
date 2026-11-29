<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\PagoModel;

class Pago {
    private const METODOS = ['Efectivo', 'Tarjeta', 'Sinpe'];

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $pago = $this->consultaBase()->where('pagos.id', $args['id'])->first();
            if ($pago === null) {
                return $this->json($response, ['error' => 'Pago no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $pago], 200);
        }

        $pagos = $this->consultaBase()->orderByDesc('pagos.fecha_pago')->get()->toArray();
        return $this->json($response, ['data' => $pagos], 200);
    }

    public function readMembresia(Request $request, Response $response, array $args): Response {
        $membresiaId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($membresiaId === false || $membresiaId < 1) {
            return $this->json($response, ['error' => 'membresia_id debe ser un entero positivo.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        if (!$eloquent->table('membresias')->where('id', $membresiaId)->exists()) {
            return $this->json($response, ['error' => 'Membresía no encontrada.'], 404);
        }

        $pagos = $this->consultaBase()
            ->where('pagos.membresia_id', $membresiaId)
            ->orderByDesc('pagos.fecha_pago')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $pagos], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $desde = trim((string) ($params['desde'] ?? ''));
        $hasta = trim((string) ($params['hasta'] ?? ''));
        $metodo = trim((string) ($params['metodo'] ?? ''));
        $socio = trim((string) ($params['socio'] ?? ''));

        $errors = [];
        if ($desde !== '' && !$this->fechaValida($desde)) {
            $errors['desde'] = 'Debe tener el formato AAAA-MM-DD.';
        }
        if ($hasta !== '' && !$this->fechaValida($hasta)) {
            $errors['hasta'] = 'Debe tener el formato AAAA-MM-DD.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $query = $this->consultaBase();
        if ($desde !== '') {
            $query->where('pagos.fecha_pago', '>=', $desde . ' 00:00:00');
        }
        if ($hasta !== '') {
            $query->where('pagos.fecha_pago', '<=', $hasta . ' 23:59:59');
        }
        if (in_array($metodo, self::METODOS, true)) {
            $query->where('pagos.metodo', $metodo);
        }
        if ($socio !== '') {
            $query->where(function ($q) use ($socio) {
                $q->where('socios.nombre_completo', 'like', "%$socio%")
                  ->orWhere('socios.cedula', 'like', "%$socio%");
            });
        }

        $total = (clone $query)->count('pagos.id');
        $montoTotal = (float) (clone $query)->sum('pagos.monto');

        $pagos = $query->orderByDesc('pagos.fecha_pago')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $pagos,
            'monto_total' => $montoTotal,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return PagoModel::query()
            ->select([
                'pagos.id',
                'pagos.membresia_id',
                'pagos.monto',
                'pagos.fecha_pago',
                'pagos.metodo',
                'membresias.socio_id',
                'socios.cedula',
                'socios.nombre_completo as nombre_socio',
                'planes.nombre as nombre_plan'
            ])
            ->join('membresias', 'pagos.membresia_id', '=', 'membresias.id')
            ->join('socios', 'membresias.socio_id', '=', 'socios.id')
            ->join('planes', 'membresias.plan_id', '=', 'planes.id');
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
