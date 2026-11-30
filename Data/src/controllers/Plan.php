<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\PlanModel;
use Illuminate\Database\QueryException;

class Plan {
    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        if (isset($args['id'])) {
            $plan = PlanModel::find($args['id']);
            if ($plan === null) {
                return $this->json($response, ['error' => 'Plan no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $plan], 200);
        }

        $params = $request->getQueryParams();
        $query = PlanModel::query();
        if (($params['activos'] ?? '') === '1') {
            $query->where('activo', true);
        }

        $planes = $query->orderBy('duracion_dias')->get()->toArray();
        return $this->json($response, ['data' => $planes], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        [$valores, $errors] = $this->validar($data, true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $this->container->get('eloquent');
        try {
            $plan = PlanModel::create($valores + ['activo' => true]);
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'Ya existe un plan con ese nombre.'], 409);
            }
            throw $exception;
        }

        return $this->json($response, ['message' => 'Plan creado correctamente.', 'data' => PlanModel::find($plan->id)], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $plan = PlanModel::find($args['id'] ?? null);
        if ($plan === null) {
            return $this->json($response, ['error' => 'Plan no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        [$valores, $errors] = $this->validar($data, false);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $plan->fill($valores);
        try {
            $plan->save();
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'Ya existe un plan con ese nombre.'], 409);
            }
            throw $exception;
        }

        return $this->json($response, ['message' => 'Plan actualizado correctamente.', 'data' => PlanModel::find($plan->id)], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $plan = PlanModel::find($args['id'] ?? null);
        if ($plan === null) {
            return $this->json($response, ['error' => 'Plan no encontrado.'], 404);
        }

        if ($eloquent->table('membresias')->where('plan_id', $plan->id)->exists()) {
            return $this->json($response, [
                'error' => 'No se puede eliminar el plan porque tiene membresías registradas. Desactívelo en su lugar.'
            ], 409);
        }

        $plan->delete();
        return $this->json($response, ['message' => 'El plan ha sido eliminado exitosamente.'], 200);
    }

    private function validar(array $data, bool $obligatorio): array {
        $valores = [];
        $errors = [];

        if ($obligatorio || array_key_exists('nombre', $data)) {
            $nombre = trim((string) ($data['nombre'] ?? ''));
            if ($nombre === '' || mb_strlen($nombre) > 100) {
                $errors['nombre'] = 'Es obligatorio y debe tener máximo 100 caracteres.';
            } else {
                $valores['nombre'] = $nombre;
            }
        }
        if ($obligatorio || array_key_exists('duracion_dias', $data)) {
            $duracion = filter_var($data['duracion_dias'] ?? null, FILTER_VALIDATE_INT);
            if ($duracion === false || $duracion === null || $duracion < 1 || $duracion > 730) {
                $errors['duracion_dias'] = 'Debe ser un entero entre 1 y 730.';
            } else {
                $valores['duracion_dias'] = $duracion;
            }
        }
        if ($obligatorio || array_key_exists('precio', $data)) {
            $precio = filter_var($data['precio'] ?? null, FILTER_VALIDATE_FLOAT);
            if ($precio === false || $precio === null || $precio <= 0) {
                $errors['precio'] = 'Debe ser un monto mayor a cero.';
            } else {
                $valores['precio'] = round($precio, 2);
            }
        }
        if (array_key_exists('activo', $data)) {
            $activo = filter_var($data['activo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($activo === null) {
                $errors['activo'] = 'Debe ser verdadero o falso.';
            } else {
                $valores['activo'] = $activo;
            }
        }

        return [$valores, $errors];
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
