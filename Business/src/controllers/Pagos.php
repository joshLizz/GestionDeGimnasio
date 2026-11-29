<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Pagos extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'pagos/' . rawurlencode($args['id']) : 'pagos';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'pagos/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function readMembresia(Request $request, Response $response, array $args): Response {
        if (RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)) {
            $membresia = $this->consultar('membresias/' . rawurlencode($args['id']));
            if ($membresia === null) {
                return $this->json($response, ['error' => 'Membresía no encontrada.'], 404);
            }
            if ($this->esOtroSocio($request, $membresia['socio_id'])) {
                return $this->prohibido();
            }
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('pagos/membresia/' . rawurlencode($args['id'])));
    }
}
