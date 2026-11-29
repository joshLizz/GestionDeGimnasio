<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\ReservaValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Reservas extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        if (!isset($args['id'])) {
            return $this->proxy($response, fn (DataService $d) => $d->get('reservas'));
        }

        $path = 'reservas/' . rawurlencode($args['id']);
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $reserva = $this->consultar($path);
            if ($reserva === null) {
                return $this->json($response, ['error' => 'Reserva no encontrada.'], 404);
            }
            if ($this->esOtroSocio($request, $reserva['socio_id'])) {
                return $this->prohibido();
            }
        }
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'reservas/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('reservas/socio/' . rawurlencode($args['id'])));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        // Desde la app el socio reserva para sí mismo; el id sale del token y no del cuerpo
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $data['socio_id'] = RoleMiddleware::perfilId($request);
        }

        $errors = (new ReservaValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $payload = [
            'socio_id' => (int) $data['socio_id'],
            'clase_id' => (int) $data['clase_id'],
            'fecha_clase' => $data['fecha_clase'],
        ];
        return $this->proxy($response, fn (DataService $d) => $d->post('reservas', json_encode($payload, JSON_THROW_ON_ERROR)));
    }

    public function cancel(Request $request, Response $response, array $args): Response {
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $reserva = $this->consultar('reservas/' . rawurlencode($args['id']));
            if ($reserva === null) {
                return $this->json($response, ['error' => 'Reserva no encontrada.'], 404);
            }
            if ($this->esOtroSocio($request, $reserva['socio_id'])) {
                return $this->prohibido();
            }
        }
        return $this->proxy($response, fn (DataService $d) => $d->patch('reservas/cancel/' . rawurlencode($args['id'])));
    }
}
