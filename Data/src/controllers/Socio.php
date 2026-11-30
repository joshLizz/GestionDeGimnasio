<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\SocioModel;
use App\Models\User;
use Illuminate\Database\QueryException;

class Socio {
    private const MEMBRESIA_VIGENTE = "EXISTS (SELECT 1 FROM membresias m WHERE m.socio_id = socios.id
        AND m.estado = 'Activa' AND CURDATE() BETWEEN m.fecha_inicio AND m.fecha_fin)";

    private const FOTO_MAX_BYTES = 2097152;

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        if (isset($args['id'])) {
            $socio = $this->consultaBase(true)->where('socios.id', $args['id'])->first();
            if ($socio === null) {
                return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $socio], 200);
        }

        $socios = $this->consultaBase(false)
            ->orderBy('socios.nombre_completo')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $socios], 200);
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
        $cedula = trim((string) ($params['cedula'] ?? ''));
        $membresia = trim((string) ($params['membresia'] ?? ''));

        $query = $this->consultaBase(false);

        if ($name !== '') {
            $query->where('socios.nombre_completo', 'like', "%$name%");
        }
        if ($cedula !== '') {
            $query->where('socios.cedula', 'like', "%$cedula%");
        }
        if ($membresia === 'Activa') {
            $query->whereRaw(self::MEMBRESIA_VIGENTE);
        } elseif ($membresia === 'Inactiva') {
            $query->whereRaw('NOT ' . self::MEMBRESIA_VIGENTE);
        }

        $total = (clone $query)->count('socios.id');

        $socios = $query->orderBy('socios.nombre_completo')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $socios,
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

        $errors = [];
        $cedula = trim((string) ($data['cedula'] ?? ''));
        $fullName = trim((string) ($data['nombre_completo'] ?? ''));
        $birthDate = trim((string) ($data['fecha_nacimiento'] ?? ''));
        $phone = isset($data['telefono']) ? trim((string) $data['telefono']) : null;
        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        if ($cedula === '' || mb_strlen($cedula) > 20) {
            $errors['cedula'] = 'Es obligatoria y debe tener máximo 20 caracteres.';
        }
        if ($fullName === '' || mb_strlen($fullName) > 150) {
            $errors['nombre_completo'] = 'Es obligatorio y debe tener máximo 150 caracteres.';
        }
        if (!$this->fechaValida($birthDate)) {
            $errors['fecha_nacimiento'] = 'Debe ser una fecha válida (AAAA-MM-DD) y no futura.';
        }
        if ($username === '' || mb_strlen($username) > 50) {
            $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
        }
        if (mb_strlen($password) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }
        if ($phone === '') {
            $phone = null;
        } elseif ($phone !== null && mb_strlen($phone) > 20) {
            $errors['telefono'] = 'Debe tener máximo 20 caracteres.';
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $eloquent = $this->container->get('eloquent');
            $socio = $eloquent->connection()->transaction(
                static function () use ($eloquent, $cedula, $fullName, $birthDate, $phone, $username, $password): SocioModel {
                    $roleId = $eloquent->table('roles')->where('nombre', 'Socio')->value('id');
                    if ($roleId === null) {
                        throw new \RuntimeException('El rol Socio no está configurado.');
                    }

                    $user = User::create([
                        'username' => $username,
                        'password' => password_hash($password, PASSWORD_DEFAULT),
                        'rol_id' => $roleId,
                        'activo' => true,
                    ]);

                    return SocioModel::create([
                        'usuario_id' => $user->id,
                        'cedula' => $cedula,
                        'nombre_completo' => $fullName,
                        'fecha_nacimiento' => $birthDate,
                        'telefono' => $phone,
                        'fecha_registro' => date('Y-m-d'),
                    ]);
                }
            );
        } catch (QueryException $exception) {
            $duplicado = $this->mensajeDuplicado($exception);
            if ($duplicado !== null) {
                return $this->json($response, ['error' => $duplicado], 409);
            }
            throw $exception;
        }

        $socio = $this->consultaBase(false)->where('socios.id', $socio->id)->first();
        return $this->json($response, ['message' => 'Socio creado correctamente.', 'data' => $socio], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $socio = SocioModel::find($args['id'] ?? null);
        if ($socio === null) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $errors = [];

        if (array_key_exists('cedula', $data)) {
            $cedula = trim((string) $data['cedula']);
            if ($cedula === '' || mb_strlen($cedula) > 20) {
                $errors['cedula'] = 'Es obligatoria y debe tener máximo 20 caracteres.';
            } else {
                $socio->cedula = $cedula;
            }
        }
        if (array_key_exists('nombre_completo', $data)) {
            $fullName = trim((string) $data['nombre_completo']);
            if ($fullName === '' || mb_strlen($fullName) > 150) {
                $errors['nombre_completo'] = 'Es obligatorio y debe tener máximo 150 caracteres.';
            } else {
                $socio->nombre_completo = $fullName;
            }
        }
        if (array_key_exists('fecha_nacimiento', $data)) {
            $birthDate = trim((string) $data['fecha_nacimiento']);
            if (!$this->fechaValida($birthDate)) {
                $errors['fecha_nacimiento'] = 'Debe ser una fecha válida (AAAA-MM-DD) y no futura.';
            } else {
                $socio->fecha_nacimiento = $birthDate;
            }
        }
        if (array_key_exists('telefono', $data)) {
            $phone = trim((string) $data['telefono']);
            if (mb_strlen($phone) > 20) {
                $errors['telefono'] = 'Debe tener máximo 20 caracteres.';
            } else {
                $socio->telefono = $phone === '' ? null : $phone;
            }
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $socio->save();
        } catch (QueryException $exception) {
            $duplicado = $this->mensajeDuplicado($exception);
            if ($duplicado !== null) {
                return $this->json($response, ['error' => $duplicado], 409);
            }
            throw $exception;
        }

        $socio = $this->consultaBase(false)->where('socios.id', $socio->id)->first();
        return $this->json($response, ['message' => 'Datos del socio actualizados correctamente.', 'data' => $socio], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $socio = SocioModel::find($args['id'] ?? null);
        if ($socio === null) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        // Un socio con historial no se borra para no perder pagos ni asistencias de los reportes
        foreach (['membresias', 'reservas', 'asistencias', 'rutinas'] as $tabla) {
            if ($eloquent->table($tabla)->where('socio_id', $socio->id)->exists()) {
                return $this->json($response, [
                    'error' => 'No se puede eliminar el socio porque tiene historial de ' . $tabla . '. Desactive su usuario en su lugar.'
                ], 409);
            }
        }

        $eloquent->connection()->transaction(static function () use ($socio): void {
            $usuarioId = $socio->usuario_id;
            $socio->delete();
            User::query()->where('id', $usuarioId)->delete();
        });

        return $this->json($response, ['message' => 'El socio ha sido eliminado exitosamente.'], 200);
    }

    public function membresiaActual(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        if (!SocioModel::query()->where('id', $args['id'] ?? null)->exists()) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $membresia = $eloquent->table('membresias')
            ->join('planes', 'membresias.plan_id', '=', 'planes.id')
            ->where('membresias.socio_id', $args['id'])
            ->where('membresias.estado', 'Activa')
            ->whereRaw('CURDATE() BETWEEN membresias.fecha_inicio AND membresias.fecha_fin')
            ->select([
                'membresias.id',
                'membresias.plan_id',
                'planes.nombre as plan',
                'membresias.fecha_inicio',
                'membresias.fecha_fin',
                'membresias.estado'
            ])
            ->selectRaw('DATEDIFF(membresias.fecha_fin, CURDATE()) AS dias_restantes')
            ->first();

        return $this->json($response, ['data' => $membresia], 200);
    }

    public function updateFoto(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $socio = SocioModel::find($args['id'] ?? null);
        if ($socio === null) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $foto = is_array($data) ? (string) ($data['foto'] ?? '') : '';

        // Se guarda como data URL en base64 para no depender del disco del servidor
        if (!preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#', $foto, $partes)) {
            return $this->json($response, ['errors' => ['foto' => 'Debe ser una imagen PNG, JPEG o WEBP en base64.']], 422);
        }
        $bytes = base64_decode($partes[2], true);
        if ($bytes === false || strlen($bytes) > self::FOTO_MAX_BYTES) {
            return $this->json($response, ['errors' => ['foto' => 'La imagen no es válida o supera los 2 MB.']], 422);
        }

        $socio->foto = $foto;
        $socio->save();

        return $this->json($response, ['message' => 'Foto actualizada correctamente.'], 200);
    }

    private function consultaBase(bool $conFoto) {
        $columnas = [
            'socios.id',
            'socios.usuario_id',
            'usuarios.username',
            'usuarios.activo',
            'socios.cedula',
            'socios.nombre_completo',
            'socios.fecha_nacimiento',
            'socios.telefono',
            'socios.fecha_registro'
        ];
        if ($conFoto) {
            $columnas[] = 'socios.foto';
        }

        return SocioModel::query()
            ->select($columnas)
            ->selectRaw("CASE WHEN " . self::MEMBRESIA_VIGENTE . " THEN 'Activa' ELSE 'Inactiva' END AS membresia_estado")
            ->join('usuarios', 'socios.usuario_id', '=', 'usuarios.id');
    }

    private function fechaValida(string $fecha): bool {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        return $parsed !== false
            && $parsed->format('Y-m-d') === $fecha
            && $parsed <= new \DateTimeImmutable('today');
    }

    private function mensajeDuplicado(QueryException $exception): ?string {
        if ((int) ($exception->errorInfo[1] ?? 0) !== 1062) {
            return null;
        }
        $message = (string) ($exception->errorInfo[2] ?? '');
        return str_contains($message, 'username')
            ? 'El nombre de usuario ya está registrado.'
            : 'La cédula ya está registrada.';
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
