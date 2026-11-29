<?php
declare(strict_types=1);

namespace App\controllers;

use App\Middleware\RoleMiddleware;
use App\Services\DataService;
use App\Validators\PasswordValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Auth extends Tokens
{
    public function __construct(ContainerInterface $container) {
        parent::__construct($container);
    }

    public function login(Request $request, Response $response): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $username = is_string($data['username'] ?? null) ? trim($data['username']) : '';
        $password = is_string($data['password'] ?? null) ? $data['password'] : '';

        if ($username === '' || $password === '') {
            return $this->json($response, [
                'error' => 'El usuario y la contraseña son obligatorios.',
            ], 422);
        }

        try {
            $service = $this->container->get(DataService::class);
            $upstream = $service->post('auth/credentials', json_encode([
                'username' => $username,
                'password' => $password,
            ], JSON_THROW_ON_ERROR));

            $credentials = json_decode((string) $upstream->getBody(), true);
            if ($upstream->getStatusCode() !== 200 || !is_array($credentials)) {
                return $this->json($response, ['error' => 'Credenciales inválidas.'], 401);
            }

            $tokens = $this->generateTokens($credentials);
            $this->saveRefreshToken((string) $credentials['id'], $tokens['tkRef']);

            return $this->json($response, $tokens, 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function logout(Request $request, Response $response): Response {
        $sesion = RoleMiddleware::sesion($request);

        try {
            $this->saveRefreshToken((string) $sesion['sub'], '');
            return $this->json($response, ['message' => 'Sesión cerrada correctamente.'], 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function refreshSession(Request $request, Response $response, array $args): Response {
        $body = $request->getParsedBody();
        $tkRef = is_array($body) ? ($body['tkRef'] ?? null) : null;

        if (!is_string($tkRef) || $tkRef === '') {
            return $this->json($response, ['error' => 'El token de refresco es obligatorio.'], 422);
        }

        try {
            $data = $this->verifyToken((string) $args['id'], $tkRef);
            if ($data === null) {
                return $this->json($response, ['error' => 'Token de refresco inválido.'], 401);
            }

            $tokens = $this->generateTokens($data);
            $this->saveRefreshToken((string) $data['id'], $tokens['tkRef']);

            return $this->json($response, $tokens, 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function me(Request $request, Response $response): Response {
        $sesion = RoleMiddleware::sesion($request);
        return $this->json($response, [
            'data' => [
                'id' => (int) $sesion['sub'],
                'username' => $sesion['username'] ?? null,
                'rol_id' => (int) ($sesion['rol_id'] ?? 0),
                'perfil_id' => isset($sesion['perfil_id']) ? (int) $sesion['perfil_id'] : null,
                'expira' => date('Y-m-d H:i:s', (int) ($sesion['exp'] ?? 0)),
            ],
        ], 200);
    }

    public function changePassword(Request $request, Response $response): Response {
        $sesion = RoleMiddleware::sesion($request);
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $errors = (new PasswordValidator())->validateChange($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $service = $this->container->get(DataService::class);
            $upstream = $service->patch('auth/password/' . rawurlencode((string) $sesion['sub']), json_encode([
                'actual' => $data['actual'],
                'nueva' => $data['nueva'],
            ], JSON_THROW_ON_ERROR));

            $payload = json_decode((string) $upstream->getBody(), true);
            return $this->json($response, is_array($payload) ? $payload : [], $upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')->withStatus($status);
    }
}
