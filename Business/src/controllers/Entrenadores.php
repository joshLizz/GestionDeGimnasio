<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\EntrenadorValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Entrenadores extends Controlador
{
    private const CAMPOS_EDITABLES_ENTRENADOR = ['telefono', 'certificacion'];

    public function read(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'entrenadores/' . rawurlencode($args['id']) : 'entrenadores';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'entrenadores/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new EntrenadorValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post('entrenadores', json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function update(Request $request, Response $response, array $args): Response {
        $esEntrenador = RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR);
        if ($esEntrenador && RoleMiddleware::perfilId($request) !== (int) $args['id']) {
            return $this->prohibido();
        }

        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        // El entrenador actualiza sus datos de contacto; disciplina y nombre los cambia administración
        $data = $esEntrenador
            ? array_intersect_key($data, array_flip(self::CAMPOS_EDITABLES_ENTRENADOR))
            : array_diff_key($data, ['username' => true, 'password' => true]);

        if ($data === []) {
            return $this->json($response, ['errors' => ['body' => 'No envió ningún campo que pueda modificar.']], 422);
        }

        $errors = (new EntrenadorValidator())->validate($data, true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->put('entrenadores/' . rawurlencode($args['id']), json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function delete(Request $request, Response $response, array $args): Response {
        return $this->proxy($response, fn (DataService $d) => $d->delete('entrenadores/' . rawurlencode($args['id'])));
    }
}
