<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\SocioValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Socios extends Controlador
{
    private const CAMPOS_EDITABLES_SOCIO = ['telefono'];

    public function read(Request $request, Response $response, array $args): Response {
        if (!isset($args['id'])) {
            if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
                return $this->prohibido();
            }
            return $this->proxy($response, fn (DataService $d) => $d->get('socios'));
        }

        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('socios/' . rawurlencode($args['id'])));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'socios/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function membresiaActual(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('socios/' . rawurlencode($args['id']) . '/membresia-actual'));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new SocioValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post('socios', json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function update(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }

        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        // El socio desde la app solo puede actualizar su teléfono; el resto lo cambia administración
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $data = array_intersect_key($data, array_flip(self::CAMPOS_EDITABLES_SOCIO));
        } else {
            unset($data['username'], $data['password']);
        }

        if ($data === []) {
            return $this->json($response, ['errors' => ['body' => 'No envió ningún campo que pueda modificar.']], 422);
        }

        $errors = (new SocioValidator())->validate($data, true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->put('socios/' . rawurlencode($args['id']), json_encode($data, JSON_THROW_ON_ERROR)));
    }

    public function updateFoto(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }

        $data = $this->cuerpo($request);
        if ($data === null || !is_string($data['foto'] ?? null) || $data['foto'] === '') {
            return $this->json($response, ['errors' => ['foto' => 'Debe enviar la foto como data URL en base64.']], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->patch(
            'socios/foto/' . rawurlencode($args['id']),
            json_encode(['foto' => $data['foto']], JSON_THROW_ON_ERROR)
        ));
    }

    public function delete(Request $request, Response $response, array $args): Response {
        return $this->proxy($response, fn (DataService $d) => $d->delete('socios/' . rawurlencode($args['id'])));
    }
}
