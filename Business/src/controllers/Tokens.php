<?php
namespace App\controllers;

use Firebase\JWT\JWT;
use App\Services\DataService;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface;

class Tokens {
    public function __construct(protected ContainerInterface $container) {}

    public function generateTokens(array $credentials): array {
        $now = time();
        $config = $this->container->get('config');

        $payloadRef = [
            'iss' => 'gimnasio-business',
            'iat' => $now,
            'sub' => (int) $credentials['id'],
            'jti' => bin2hex(random_bytes(8)),
        ];
        $tkRef = JWT::encode($payloadRef, $config->key, 'HS256');

        // perfil_id es el id del socio o del entrenador; el middleware de roles lo usa para limitar el acceso a datos propios.
        // sid ata el token de acceso al token de refresco guardado, así al cerrar sesión o desactivar el usuario deja de servir
        $payload = [
            'iss' => 'gimnasio-business',
            'iat' => $now,
            'exp' => $now + $config->jwt_ttl,
            'sub' => (int) $credentials['id'],
            'username' => $credentials['username'],
            'rol_id' => (int) $credentials['rol_id'],
            'perfil_id' => isset($credentials['perfil_id']) ? (int) $credentials['perfil_id'] : null,
            'sid' => self::huella($tkRef),
        ];

        return [
            'token' => JWT::encode($payload, $config->key, 'HS256'),
            'tkRef' => $tkRef,
            'expira_en' => $config->jwt_ttl,
            'usuario' => [
                'id' => (int) $credentials['id'],
                'username' => $credentials['username'],
                'rol_id' => (int) $credentials['rol_id'],
                'perfil_id' => $payload['perfil_id'],
                'nombre' => $credentials['nombre'] ?? $credentials['username'],
            ],
        ];
    }

    public static function huella(string $tkRef): string {
        return substr(hash('sha256', $tkRef), 0, 16);
    }

    protected function saveRefreshToken(string $id, string $tkRef): ResponseInterface {
        $service = $this->container->get(DataService::class);
        return $service->put('auth/tkref/' . rawurlencode($id), json_encode(
            ['tkRef' => $tkRef], JSON_THROW_ON_ERROR));
    }

    protected function verifyToken(string $id, string $tkRef): ?array {
        $service = $this->container->get(DataService::class);
        $upstream = $service->post('auth/verify_token/' . rawurlencode($id), json_encode(
            ['tkRef' => $tkRef], JSON_THROW_ON_ERROR));

        if ($upstream->getStatusCode() !== 200) {
            return null;
        }
        $data = json_decode((string) $upstream->getBody(), true);
        return is_array($data) && $data !== [] ? $data : null;
    }
}
