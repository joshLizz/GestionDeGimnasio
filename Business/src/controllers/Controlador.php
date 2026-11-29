<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

abstract class Controlador
{
    public function __construct(protected ContainerInterface $container) {}

    protected function datos(): DataService {
        return $this->container->get(DataService::class);
    }

    protected function proxy(Response $response, callable $llamada): Response {
        try {
            return $this->reenviar($response, $llamada($this->datos()));
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    protected function reenviar(Response $response, ResponseInterface $upstream): Response {
        $response->getBody()->write((string) $upstream->getBody());
        return $response
            ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
            ->withStatus($upstream->getStatusCode());
    }

    protected function cuerpo(Request $request): ?array {
        $data = $request->getParsedBody();
        return is_array($data) ? $data : null;
    }

    protected function cuerpoInvalido(Response $response): Response {
        return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 400);
    }

    protected function consultar(string $path, array $query = []): ?array {
        $upstream = $this->datos()->get($path, $query);
        if ($upstream->getStatusCode() !== 200) {
            return null;
        }
        $data = json_decode((string) $upstream->getBody(), true);
        return is_array($data) ? ($data['data'] ?? null) : null;
    }

    // Un socio solo puede consultar o modificar su propia información
    protected function esOtroSocio(Request $request, int|string $socioId): bool {
        return RoleMiddleware::esRol($request, RoleMiddleware::SOCIO)
            && RoleMiddleware::perfilId($request) !== (int) $socioId;
    }

    protected function prohibido(): Response {
        return RoleMiddleware::prohibido('Solo puede acceder a su propia información.');
    }

    protected function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')->withStatus($status);
    }
}
