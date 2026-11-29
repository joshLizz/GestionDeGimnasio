<?php

declare(strict_types=1);

namespace App\controllers;

use App\Models\User;
use Illuminate\Database\Capsule\Manager as Capsule;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

final class Auth
{
    private const TABLA_PERFIL = [
        1 => 'administradores',
        2 => 'entrenadores',
        3 => 'socios',
    ];

    public function __construct(private ContainerInterface $container) {}

    public function credentials(Request $request, Response $response): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        $this->container->get('eloquent');
        $user = User::query()->where('username', $username)->where('activo', true)->first();

        if ($user === null || !password_verify($password, (string) $user->password)) {
            return $this->json($response, ['error' => 'Credenciales inválidas.'], 401);
        }

        return $this->json($response, $this->datosSesion($user), 200);
    }

    public function updateTokenRef(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $this->container->get('eloquent');
        $user = User::find($args['id']);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $user->tkRef = trim((string) ($data['tkRef'] ?? ''));
        $user->save();
        return $this->json($response, ['msj' => 'Token refresco modificado'], 200);
    }

    public function verifyToken(Request $request, Response $response, array $args): Response {
        $body = json_decode((string) $request->getBody(), true);
        $tkRef = is_array($body) ? ($body['tkRef'] ?? null) : null;

        $this->container->get('eloquent');

        $user = null;
        if (is_string($tkRef) && $tkRef !== '') {
            $user = User::query()
                ->where('id', $args['id'])
                ->where('tkRef', $tkRef)
                ->where('activo', true)
                ->first();
        }

        return $this->json($response, $user !== null ? $this->datosSesion($user) : [], $user !== null ? 200 : 401);
    }

    public function sesion(Request $request, Response $response, array $args): Response {
        $body = json_decode((string) $request->getBody(), true);
        $sid = is_array($body) && is_string($body['sid'] ?? null) ? $body['sid'] : '';

        $this->container->get('eloquent');
        $user = User::find($args['id'] ?? null);

        // El sid es la huella del token de refresco vigente; si se cerró sesión, se rotó o se borró, ya no coincide
        $vigente = $user !== null
            && (bool) $user->activo
            && $sid !== ''
            && is_string($user->tkRef)
            && $user->tkRef !== ''
            && hash_equals(substr(hash('sha256', $user->tkRef), 0, 16), $sid);

        if (!$vigente) {
            return $this->json($response, ['error' => 'Sesión no vigente.'], 401);
        }

        return $this->json($response, [
            'id' => (int) $user->id,
            'rol_id' => (int) $user->rol_id,
        ], 200);
    }

    public function changePassword(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $actual = (string) ($data['actual'] ?? '');
        $nueva = (string) ($data['nueva'] ?? '');

        if ($actual === '' || $nueva === '') {
            return $this->json($response, ['error' => 'Debe indicar la contraseña actual y la nueva.'], 422);
        }

        $this->container->get('eloquent');
        $user = User::find($args['id']);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        if (!password_verify($actual, (string) $user->password)) {
            return $this->json($response, ['error' => 'La contraseña actual es incorrecta.'], 422);
        }

        // Se borra el token de refresco para obligar a iniciar sesión otra vez con la nueva contraseña
        $user->password = password_hash($nueva, PASSWORD_DEFAULT);
        $user->tkRef = null;
        $user->save();

        return $this->json($response, ['msj' => 'Contraseña actualizada correctamente'], 200);
    }

    private function datosSesion(User $user): array {
        $rol = (int) $user->rol_id;
        $perfil = isset(self::TABLA_PERFIL[$rol])
            ? Capsule::table(self::TABLA_PERFIL[$rol])->where('usuario_id', $user->id)->first(['id', 'nombre_completo'])
            : null;

        return [
            'id' => (int) $user->id,
            'username' => $user->username,
            'rol_id' => $rol,
            'perfil_id' => $perfil !== null ? (int) $perfil->id : null,
            'nombre' => $perfil->nombre_completo ?? $user->username,
        ];
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')->withStatus($status);
    }
}
