<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\User;
use Illuminate\Database\QueryException;

class Usuario {
    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $usuario = $this->consultaBase()->where('usuarios.id', $args['id'])->first();
            if ($usuario === null) {
                return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $usuario], 200);
        }

        $usuarios = $this->consultaBase()->orderBy('usuarios.rol_id')->orderBy('usuarios.username')->get()->toArray();
        return $this->json($response, ['data' => $usuarios], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $username = trim((string) ($params['username'] ?? ''));
        $nombre = trim((string) ($params['nombre'] ?? ''));
        $rolId = filter_var($params['rol_id'] ?? null, FILTER_VALIDATE_INT);
        $activo = $params['activo'] ?? '';

        $query = $this->consultaBase();
        if ($username !== '') {
            $query->where('usuarios.username', 'like', "%$username%");
        }
        if ($nombre !== '') {
            $query->whereRaw('COALESCE(administradores.nombre_completo, entrenadores.nombre_completo, socios.nombre_completo) LIKE ?', ["%$nombre%"]);
        }
        if ($rolId !== false && $rolId !== null) {
            $query->where('usuarios.rol_id', $rolId);
        }
        if ($activo === '1' || $activo === '0') {
            $query->where('usuarios.activo', $activo === '1');
        }

        $total = (clone $query)->count('usuarios.id');

        $usuarios = $query->orderBy('usuarios.rol_id')
            ->orderBy('usuarios.username')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $usuarios,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');
        $fullName = trim((string) ($data['nombre_completo'] ?? ''));

        $errors = [];
        if ($username === '' || mb_strlen($username) > 50) {
            $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
        }
        if (mb_strlen($password) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }
        if ($fullName === '' || mb_strlen($fullName) > 150) {
            $errors['nombre_completo'] = 'Es obligatorio y debe tener máximo 150 caracteres.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $eloquent = $this->container->get('eloquent');
        try {
            $user = $eloquent->connection()->transaction(
                static function () use ($eloquent, $username, $password, $fullName): User {
                    $roleId = $eloquent->table('roles')->where('nombre', 'Admin')->value('id');
                    if ($roleId === null) {
                        throw new \RuntimeException('El rol Admin no está configurado.');
                    }

                    $user = User::create([
                        'username' => $username,
                        'password' => password_hash($password, PASSWORD_DEFAULT),
                        'rol_id' => $roleId,
                        'activo' => true,
                    ]);
                    $eloquent->table('administradores')->insert([
                        'usuario_id' => $user->id,
                        'nombre_completo' => $fullName,
                    ]);
                    return $user;
                }
            );
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'El nombre de usuario ya está registrado.'], 409);
            }
            throw $exception;
        }

        $usuario = $this->consultaBase()->where('usuarios.id', $user->id)->first();
        return $this->json($response, ['message' => 'Usuario creado correctamente.', 'data' => $usuario], 201);
    }

    public function updateEstado(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $user = User::find($args['id'] ?? null);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $activo = is_array($data) && array_key_exists('activo', $data)
            ? filter_var($data['activo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
            : null;
        if ($activo === null) {
            return $this->json($response, ['errors' => ['activo' => 'Debe ser verdadero o falso.']], 422);
        }

        // El sistema nunca debe quedarse sin un administrador que pueda entrar
        if (!$activo && (int) $user->rol_id === 1) {
            $otrosAdmins = User::query()
                ->where('rol_id', 1)
                ->where('activo', true)
                ->where('id', '<>', $user->id)
                ->count();
            if ($otrosAdmins === 0) {
                return $this->json($response, ['error' => 'No se puede desactivar al único administrador activo.'], 409);
            }
        }

        $user->activo = $activo;
        if (!$activo) {
            $user->tkRef = null;
        }
        $user->save();

        $usuario = $this->consultaBase()->where('usuarios.id', $user->id)->first();
        return $this->json($response, [
            'message' => $activo ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.',
            'data' => $usuario
        ], 200);
    }

    public function resetPassword(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $user = User::find($args['id'] ?? null);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $password = is_array($data) ? (string) ($data['password'] ?? '') : '';
        if (mb_strlen($password) < 8) {
            return $this->json($response, ['errors' => ['password' => 'Debe tener al menos 8 caracteres.']], 422);
        }

        $user->password = password_hash($password, PASSWORD_DEFAULT);
        $user->tkRef = null;
        $user->save();

        return $this->json($response, ['message' => 'Contraseña restablecida correctamente.'], 200);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return User::query()
            ->select([
                'usuarios.id',
                'usuarios.username',
                'usuarios.rol_id',
                'roles.nombre as nombre_rol',
                'usuarios.activo'
            ])
            ->selectRaw('COALESCE(administradores.nombre_completo, entrenadores.nombre_completo, socios.nombre_completo) AS nombre_completo')
            ->selectRaw('COALESCE(administradores.id, entrenadores.id, socios.id) AS perfil_id')
            ->join('roles', 'usuarios.rol_id', '=', 'roles.id')
            ->leftJoin('administradores', 'administradores.usuario_id', '=', 'usuarios.id')
            ->leftJoin('entrenadores', 'entrenadores.usuario_id', '=', 'usuarios.id')
            ->leftJoin('socios', 'socios.usuario_id', '=', 'usuarios.id');
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
