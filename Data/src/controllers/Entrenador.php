<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\EntrenadorModel;
use App\Models\User;
use Illuminate\Database\QueryException;

class Entrenador {
    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        if (isset($args['id'])) {
            $entrenador = $this->consultaBase()->where('entrenadores.id', $args['id'])->first();
            if ($entrenador === null) {
                return $this->json($response, ['error' => 'Entrenador no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $entrenador], 200);
        }

        $entrenadores = $this->consultaBase()->orderBy('entrenadores.nombre_completo')->get()->toArray();
        return $this->json($response, ['data' => $entrenadores], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $name = trim((string) ($params['nombre'] ?? $params['nombre_completo'] ?? ''));
        $disciplina = trim((string) ($params['disciplina'] ?? ''));

        $query = $this->consultaBase();
        if ($name !== '') {
            $query->where('entrenadores.nombre_completo', 'like', "%$name%");
        }
        if ($disciplina !== '') {
            $query->where('disciplinas.nombre', 'like', "%$disciplina%");
        }

        $total = (clone $query)->count('entrenadores.id');

        $entrenadores = $query->orderBy('entrenadores.nombre_completo')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $entrenadores,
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

        [$valores, $errors] = $this->validar($data, true);
        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        if ($username === '' || mb_strlen($username) > 50) {
            $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
        }
        if (mb_strlen($password) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }

        $eloquent = $this->container->get('eloquent');
        if (!isset($errors['disciplina_id']) && !$eloquent->table('disciplinas')->where('id', $valores['disciplina_id'])->exists()) {
            $errors['disciplina_id'] = 'La disciplina no existe.';
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $entrenador = $eloquent->connection()->transaction(
                static function () use ($eloquent, $valores, $username, $password): EntrenadorModel {
                    $roleId = $eloquent->table('roles')->where('nombre', 'Entrenador')->value('id');
                    if ($roleId === null) {
                        throw new \RuntimeException('El rol Entrenador no está configurado.');
                    }

                    $user = User::create([
                        'username' => $username,
                        'password' => password_hash($password, PASSWORD_DEFAULT),
                        'rol_id' => $roleId,
                        'activo' => true,
                    ]);

                    return EntrenadorModel::create($valores + ['usuario_id' => $user->id]);
                }
            );
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'El nombre de usuario ya está registrado.'], 409);
            }
            throw $exception;
        }

        $entrenador = $this->consultaBase()->where('entrenadores.id', $entrenador->id)->first();
        return $this->json($response, ['message' => 'Entrenador creado correctamente.', 'data' => $entrenador], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $entrenador = EntrenadorModel::find($args['id'] ?? null);
        if ($entrenador === null) {
            return $this->json($response, ['error' => 'Entrenador no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        [$valores, $errors] = $this->validar($data, false);
        if (isset($valores['disciplina_id']) && !$eloquent->table('disciplinas')->where('id', $valores['disciplina_id'])->exists()) {
            $errors['disciplina_id'] = 'La disciplina no existe.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $entrenador->fill($valores);
        $entrenador->save();

        $entrenador = $this->consultaBase()->where('entrenadores.id', $entrenador->id)->first();
        return $this->json($response, ['message' => 'Entrenador actualizado correctamente.', 'data' => $entrenador], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $entrenador = EntrenadorModel::find($args['id'] ?? null);
        if ($entrenador === null) {
            return $this->json($response, ['error' => 'Entrenador no encontrado.'], 404);
        }

        foreach (['clases', 'rutinas'] as $tabla) {
            if ($eloquent->table($tabla)->where('entrenador_id', $entrenador->id)->exists()) {
                return $this->json($response, [
                    'error' => 'No se puede eliminar el entrenador porque tiene ' . $tabla . ' asignadas. Desactive su usuario en su lugar.'
                ], 409);
            }
        }

        $eloquent->connection()->transaction(static function () use ($entrenador): void {
            $usuarioId = $entrenador->usuario_id;
            $entrenador->delete();
            User::query()->where('id', $usuarioId)->delete();
        });

        return $this->json($response, ['message' => 'El entrenador ha sido eliminado exitosamente.'], 200);
    }

    private function consultaBase() {
        return EntrenadorModel::query()
            ->select([
                'entrenadores.id',
                'entrenadores.usuario_id',
                'usuarios.username',
                'usuarios.activo',
                'entrenadores.disciplina_id',
                'disciplinas.nombre as nombre_disciplina',
                'entrenadores.nombre_completo',
                'entrenadores.certificacion',
                'entrenadores.telefono'
            ])
            ->join('usuarios', 'entrenadores.usuario_id', '=', 'usuarios.id')
            ->join('disciplinas', 'entrenadores.disciplina_id', '=', 'disciplinas.id');
    }

    private function validar(array $data, bool $obligatorio): array {
        $valores = [];
        $errors = [];

        if ($obligatorio || array_key_exists('disciplina_id', $data)) {
            $disciplinaId = filter_var($data['disciplina_id'] ?? null, FILTER_VALIDATE_INT);
            if ($disciplinaId === false || $disciplinaId === null || $disciplinaId < 1) {
                $errors['disciplina_id'] = 'Debe ser un entero positivo.';
            } else {
                $valores['disciplina_id'] = $disciplinaId;
            }
        }
        if ($obligatorio || array_key_exists('nombre_completo', $data)) {
            $fullName = trim((string) ($data['nombre_completo'] ?? ''));
            if ($fullName === '' || mb_strlen($fullName) > 150) {
                $errors['nombre_completo'] = 'Es obligatorio y debe tener máximo 150 caracteres.';
            } else {
                $valores['nombre_completo'] = $fullName;
            }
        }
        if (array_key_exists('certificacion', $data)) {
            $certificacion = trim((string) $data['certificacion']);
            if (mb_strlen($certificacion) > 150) {
                $errors['certificacion'] = 'Debe tener máximo 150 caracteres.';
            } else {
                $valores['certificacion'] = $certificacion === '' ? null : $certificacion;
            }
        }
        if (array_key_exists('telefono', $data)) {
            $phone = trim((string) $data['telefono']);
            if (mb_strlen($phone) > 20) {
                $errors['telefono'] = 'Debe tener máximo 20 caracteres.';
            } else {
                $valores['telefono'] = $phone === '' ? null : $phone;
            }
        }

        return [$valores, $errors];
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
