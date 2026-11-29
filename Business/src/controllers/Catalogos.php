<?php
declare(strict_types=1);

namespace App\controllers;

use App\Services\DataService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Catalogos extends Controlador
{
    public function readDisciplinas(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'disciplinas/' . rawurlencode($args['id']) : 'disciplinas';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function readEjercicios(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'ejercicios/' . rawurlencode($args['id']) : 'ejercicios';
        $query = array_intersect_key($request->getQueryParams(), ['grupo' => true, 'nombre' => true]);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $query));
    }
}
