<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\PlanValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Planes extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $esAdmin = RoleMiddleware::esRol($request, RoleMiddleware::ADMIN);

        if (isset($args['id'])) {
            $path = 'planes/' . rawurlencode($args['id']);
            if (!$esAdmin) {
                $plan = $this->consultar($path);
                if ($plan === null || empty($plan['activo'])) {
                    return $this->json($response, ['error' => 'Plan no encontrado.'], 404);
                }
            }
            return $this->proxy($response, fn (DataService $d) => $d->get($path));
        }

        // Socios y entrenadores solo ven los planes que están a la venta
        $query = $esAdmin ? $request->getQueryParams() : ['activos' => 1];
        return $this->proxy($response, fn (DataService $d) => $d->get('planes', $query));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new PlanValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post('planes', json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function update(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new PlanValidator())->validate($data, true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->put('planes/' . rawurlencode($args['id']), json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function delete(Request $request, Response $response, array $args): Response {
        return $this->proxy($response, fn (DataService $d) => $d->delete('planes/' . rawurlencode($args['id'])));
    }
}
