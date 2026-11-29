<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\UsuarioValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Usuarios extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'usuarios/' . rawurlencode($args['id']) : 'usuarios';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'usuarios/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new UsuarioValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $payload = array_intersect_key($data, ['username' => true, 'password' => true, 'nombre_completo' => true]);
        return $this->proxy($response, fn (DataService $d) => $d->post('usuarios', json_encode($payload, JSON_THROW_ON_ERROR)));
    }

    public function updateEstado(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new UsuarioValidator())->validateEstado($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        // Evita que un administrador se bloquee a sí mismo por error desde el panel
        if ($data['activo'] === false && (int) (RoleMiddleware::sesion($request)['sub'] ?? 0) === (int) $args['id']) {
            return $this->json($response, ['error' => 'No puede desactivar su propio usuario.'], 409);
        }

        return $this->proxy($response, fn (DataService $d) => $d->patch(
            'usuarios/estado/' . rawurlencode($args['id']),
            json_encode(['activo' => $data['activo']], JSON_THROW_ON_ERROR)
        ));
    }

    public function resetPassword(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new UsuarioValidator())->validateReset($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->patch(
            'usuarios/reset-password/' . rawurlencode($args['id']),
            json_encode(['password' => $data['password']], JSON_THROW_ON_ERROR)
        ));
    }
}
