<?php
declare(strict_types=1);

namespace App\Middleware;

use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Psr7\Response;

final class RoleMiddleware implements MiddlewareInterface
{
    public const ADMIN = 1;
    public const ENTRENADOR = 2;
    public const SOCIO = 3;

    private array $roles;

    public function __construct(int ...$roles) {
        $this->roles = $roles;
    }

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface {
        $sesion = self::sesion($request);
        $rol = (int) ($sesion['rol_id'] ?? 0);

        if (!in_array($rol, $this->roles, true)) {
            return self::prohibido('No tiene permisos para realizar esta acción.');
        }

        return $handler->handle($request);
    }

    public static function sesion(ServerRequestInterface $request): array {
        $token = $request->getAttribute('token');
        if (is_object($token)) {
            $token = json_decode(json_encode($token), true);
        }
        return is_array($token) ? $token : [];
    }

    public static function esRol(ServerRequestInterface $request, int $rol): bool {
        return (int) (self::sesion($request)['rol_id'] ?? 0) === $rol;
    }

    public static function perfilId(ServerRequestInterface $request): ?int {
        $perfil = self::sesion($request)['perfil_id'] ?? null;
        return $perfil !== null ? (int) $perfil : null;
    }

    public static function prohibido(string $mensaje): ResponseInterface {
        $response = new Response(403);
        $response->getBody()->write(json_encode(['error' => $mensaje], JSON_UNESCAPED_UNICODE));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
    }
}
