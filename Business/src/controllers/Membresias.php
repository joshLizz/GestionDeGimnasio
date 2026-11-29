<?php
declare(strict_types=1);

namespace App\controllers;

use App\Services\DataService;
use App\Validators\MembresiaValidator;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Membresias extends Controlador
{
    public function read(Request $request, Response $response, array $args): Response {
        $path = isset($args['id']) ? 'membresias/' . rawurlencode($args['id']) : 'membresias';
        return $this->proxy($response, fn (DataService $d) => $d->get($path));
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $path = 'membresias/filter/' . rawurlencode($args['offset']) . '/' . rawurlencode($args['limit']);
        return $this->proxy($response, fn (DataService $d) => $d->get($path, $request->getQueryParams()));
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        if ($this->esOtroSocio($request, $args['id'])) {
            return $this->prohibido();
        }
        return $this->proxy($response, fn (DataService $d) => $d->get('membresias/socio/' . rawurlencode($args['id'])));
    }

    public function create(Request $request, Response $response): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new MembresiaValidator())->validate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $payload = [
            'socio_id' => (int) $data['socio_id'],
            'plan_id' => (int) $data['plan_id'],
            'metodo' => $data['metodo'],
        ];
        return $this->proxy($response, fn (DataService $d) => $d->post('membresias', json_encode($payload, JSON_THROW_ON_ERROR)));
    }

    public function renovar(Request $request, Response $response, array $args): Response {
        $data = $this->cuerpo($request);
        if ($data === null) {
            return $this->cuerpoInvalido($response);
        }

        $errors = (new MembresiaValidator())->validateMetodo($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        return $this->proxy($response, fn (DataService $d) => $d->post(
            'membresias/renovar/' . rawurlencode($args['id']),
            json_encode(['metodo' => $data['metodo']], JSON_THROW_ON_ERROR)
        ));
    }

    public function cancel(Request $request, Response $response, array $args): Response {
        return $this->proxy($response, fn (DataService $d) => $d->patch('membresias/cancel/' . rawurlencode($args['id'])));
    }
}
