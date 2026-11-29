<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\CheckinValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Asistencias extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'asistencias/' . rawurlencode($args['id']) : 'asistencias';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'asistencias/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('asistencias/socio/' . rawurlencode($args['id'])));
    }

    public function checkin(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        // En recepción se marca con la cédula; el socio desde la app solo puede marcar su propia entrada
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $data = ['socio_id' => RoleMiddleware::perfilId($request)];
        }

        $errors = (new CheckinValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $payload = isset($data['cedula']) && $data['cedula'] !== ''
            ? ['cedula' => $data['cedula']]
            : ['socio_id' => (int) $data['socio_id']];
        return $this->proxy($response, fn (DataService $d) => $d->post('asistencias/checkin', json_encode($payload, JSON_THROW_ON_ERROR)));
    }
}
