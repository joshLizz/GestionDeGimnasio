<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Services\DataService;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Psr7\Response;

final class SesionMiddleware implements MiddlewareInterface
{
    public function __construct(private ContainerInterface $container) {}

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface {
        $sesion = RoleMiddleware::sesion($request);
        if ($sesion === []) {
            return $handler->handle($request);
        }

        $sid = $sesion['sid'] ?? null;
        if (!is_string($sid) || $sid === '' || !isset($sesion['sub'])) {
            return $this->noVigente();
        }

        // Un JWT firmado sigue siendo válido hasta que expira, por eso se confirma en cada petición
        // que el usuario siga activo, con el mismo rol y sin haber cerrado sesión
        $service = $this->container->get(DataService::class);
        $upstream = $service->post('auth/sesion/' . rawurlencode((string) $sesion['sub']), json_encode(
            ['sid' => $sid], JSON_THROW_ON_ERROR));

        if ($upstream->getStatusCode() !== 200) {
            return $this->noVigente();
        }

        $actual = json_decode((string) $upstream->getBody(), true);
        if (!is_array($actual) || (int) ($actual['rol_id'] ?? 0) !== (int) ($sesion['rol_id'] ?? -1)) {
            return $this->noVigente();
        }

        return $handler->handle($request);
    }

    private function noVigente(): ResponseInterface {
        $response = new Response(401);
        $response->getBody()->write(json_encode(
            ['error' => 'La sesión ya no es válida. Inicie sesión de nuevo.'], JSON_UNESCAPED_UNICODE));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
    }
}
