<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\ClaseValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Clases extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $esAdmin = RoleMiddleware::esRol($request, RoleMiddleware::ADMIN);

        if (isset($args['id'])) {
            $path = 'clases/' . rawurlencode($args['id']);
            if (!$esAdmin) {
                $clase = $this->consultar($path);
                if ($clase === null || empty($clase['activa'])) {
                    return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
                }
            }
            return $this->proxy($response, fn (DataService $d) => $d->get($path));
        }

        $query = $esAdmin ? $request->getQueryParams() : ['activas' => 1];
        return $this->proxy($response, fn (DataService $d) => $d->get('clases', $query));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $query = $request->getQueryParams();
        if (!RoleMiddleware::esRol($request, RoleMiddleware::ADMIN)) {
            $query['activa'] = '1';
        }
        $path = 'clases/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $query));
    }

    public function readReservas(Request $request, Response $response, array $args): Response {
        $path = 'clases/' . rawurlencode($args['id']);

        // Un entrenador solo ve la lista de inscritos de las clases que imparte
        if (RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)) {
            $clase = $this->consultar($path);
            if ($clase === null) {
                return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
            }
            if ((int) ($clase['entrenador_id'] ?? 0) !== RoleMiddleware::perfilId($request)) {
                return RoleMiddleware::prohibido('Solo puede ver las reservas de sus propias clases.');
            }
        }

        $query = array_intersect_key($request->getQueryParams(), ['fecha' => true]);
        return $this->proxy($response, fn (DataService $d) => $d->get($path . '/reservas', $query));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new ClaseValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post('clases', json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function update(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $path = 'clases/' . rawurlencode($args['id']);
        $validator = new ClaseValidator();
        $errors = $validator->validate($data, true);

        // Si solo se cambia una de las horas se valida el horario completo con la hora que ya tiene la clase
        if ($errors === [] && (array_key_exists('hora_inicio', $data) xor array_key_exists('hora_fin', $data))) {
            $actual = $this->consultar($path);
            if ($actual === null) {
                return $this->json($response, ['error' => 'Clase no encontrada.'], 404);
            }
            $errors = $validator->validate($data + [
                'hora_inicio' => substr((string) $actual['hora_inicio'], 0, 5),
                'hora_fin' => substr((string) $actual['hora_fin'], 0, 5),
            ], true);
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->put($path, json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function delete(Request $request, Response $response, array $args): Response {
        return $this->proxy($response, fn (DataService $d) => $d->delete('clases/' . rawurlencode($args['id'])));
    }
}
