<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Reportes extends Controlador
{
    private const PARAMETROS = [
        'dashboard' => [],
        'ingresos' => ['desde', 'hasta', 'plan_id'],
        'membresias' => ['fecha_corte'],
        'asistencia' => ['desde', 'hasta'],
        'ocupacion' => ['desde', 'hasta', 'disciplina_id', 'entrenador_id'],
    ];

    public function dashboard(Request $request, Response $response): Response {
        return $this->reporte($request, $response, 'dashboard');
    }

    public function ingresos(Request $request, Response $response): Response {
        return $this->reporte($request, $response, 'ingresos');
    }

    public function membresias(Request $request, Response $response): Response {
        return $this->reporte($request, $response, 'membresias');
    }

    public function asistencia(Request $request, Response $response): Response {
        return $this->reporte($request, $response, 'asistencia');
    }

    public function ocupacion(Request $request, Response $response): Response {
        $query = $this->parametros($request, 'ocupacion');

        // El entrenador ve la ocupación únicamente de las clases que imparte
        if (RoleMiddleware::esRol($request, RoleMiddleware::ENTRENADOR)) {
            $query['entrenador_id'] = RoleMiddleware::perfilId($request);
        }

        return $this->proxy($response, fn (DataService $d) => $d->get('reportes/ocupacion', $query));
    }

    private function reporte(Request $request, Response $response, string $nombre): Response {
        $query = $this->parametros($request, $nombre);
        return $this->proxy($response, fn (DataService $d) => $d->get('reportes/' . $nombre, $query));
    }

    private function parametros(Request $request, string $nombre): array {
        return array_intersect_key($request->getQueryParams(), array_flip(self::PARAMETROS[$nombre]));
    }
}
