<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\RutinaValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Rutinas extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        if (!isset($args['id'])) {
            return $this->proxy($response, fn (DataService $d) => $d->get('rutinas'));
        }

        $path = 'rutinas/' . rawurlencode($args['id']);
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $rutina = $this->consultar($path);
            if ($rutina === null) {
                return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
            }
            if ($this->esOtroSocio($request, $rutina['socio_id'])) {
                return $this->prohibido();
            }
        }
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'rutinas/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('rutinas/socio/' . rawurlencode($args['id'])));
    }

    public function readActiva(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('rutinas/socio/' . rawurlencode($args['id']) . '/activa'));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        // Un entrenador siempre asigna la rutina a su nombre
        if (RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)) {
            $data['entrenador_id'] = RoleMiddleware::perfilId($request);
        }

        $errors = (new RutinaValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post('rutinas', json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function update(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $path = 'rutinas/' . rawurlencode($args['id']);
        $actual = $this->consultar($path);
        if ($actual === null) {
            return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
        }
        if ($this->esOtroEntrenador($request, $actual)) {
            return RoleMiddleware::prohibido('Solo puede modificar las rutinas que usted asignó.');
        }

        unset($data['socio_id']);
        if (RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)) {
            unset($data['entrenador_id']);
        }

        $validator = new RutinaValidator();
        $errors = $validator->validate($data, true);
        if ($errors === []) {
            $fechas = [
                'fecha_inicio' => $data['fecha_inicio'] ?? $actual['fecha_inicio'],
                'fecha_fin' => array_key_exists('fecha_fin', $data) ? $data['fecha_fin'] : $actual['fecha_fin'],
            ];
            $errors = $validator->validate($fechas, true);
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->put($path, json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function finalizar(Request $request, Response $response, array $args): Response {
        $bloqueo = $this->validarDueno($request, $response, $args['id']);
        if ($bloqueo !== null) {
            return $bloqueo;
        }
        return $this->proxy($response, fn (DataService $d) => $d->patch('rutinas/finalizar/' . rawurlencode($args['id'])));
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $bloqueo = $this->validarDueno($request, $response, $args['id']);
        if ($bloqueo !== null) {
            return $bloqueo;
        }
        return $this->proxy($response, fn (DataService $d) => $d->delete('rutinas/' . rawurlencode($args['id'])));
    }

    private function validarDueno(Request $request, Response $response, string $id): ?Response {
        if (!RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)) {
            return null;
        }
        $rutina = $this->consultar('rutinas/' . rawurlencode($id));
        if ($rutina === null) {
            return $this->json($response, ['error' => 'Rutina no encontrada.'], 404);
        }
        if ($this->esOtroEntrenador($request, $rutina)) {
            return RoleMiddleware::prohibido('Solo puede modificar las rutinas que usted asignó.');
        }
        return null;
    }

    private function esOtroEntrenador(Request $request, array $rutina): bool {
        return RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)
            && (int) ($rutina['entrenador_id'] ?? 0) !== RoleMiddleware::perfilId($request);
    }
}
