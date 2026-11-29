<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\ClaseModel;
use App\Models\ReservaModel;
use Illuminate\Database\QueryException;

class Reserva {
    private const ESTADOS = ['Reservada', 'Asistió', 'Cancelada'];
    private const HORAS_CANCELACION = 1;

    public function __construct(private ContainerInterface $container) {}

    public function read(Request $request, Response $response, array $args): Response {
        if (isset($args['id'])) {
            $reserva = $this->consultaBase()->where('reservas.id', $args['id'])->first();
            if ($reserva === null) {
                return $this->json($response, ['error' => 'Reserva no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $reserva], 200);
        }

        $reservas = $this->consultaBase()
            ->orderByDesc('reservas.fecha_clase')
            ->orderBy('clases.hora_inicio')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $reservas], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'Parámetros de paginación inválidos.'], 400);
        }

        $params = $request->getQueryParams();
        $fecha = trim((string) ($params['fecha'] ?? ''));
        $claseId = filter_var($params['clase_id'] ?? null, FILTER_VALIDATE_INT);
        $socio = trim((string) ($params['socio'] ?? ''));
        $estado = trim((string) ($params['estado'] ?? ''));

        if ($fecha !== '' && !$this->fechaValida($fecha)) {
            return $this->json($response, ['errors' => ['fecha' => 'Debe tener el formato AAAA-MM-DD.']], 422);
        }

        $query = $this->consultaBase();
        if ($fecha !== '') {
            $query->where('reservas.fecha_clase', $fecha);
        }
        if ($claseId !== false && $claseId !== null) {
            $query->where('reservas.clase_id', $claseId);
        }
        if ($socio !== '') {
            $query->where(function ($q) use ($socio) {
                $q->where('socios.nombre_completo', 'like', "%$socio%")
                  ->orWhere('socios.cedula', 'like', "%$socio%");
            });
        }
        if (in_array($estado, self::ESTADOS, true)) {
            $query->where('reservas.estado', $estado);
        }

        $total = (clone $query)->count('reservas.id');

        $reservas = $query->orderByDesc('reservas.fecha_clase')
            ->orderBy('clases.hora_inicio')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $reservas,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total
            ]
        ], 200);
    }

    public function readSocio(Request $request, Response $response, array $args): Response {
        $socioId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($socioId === false || $socioId < 1) {
            return $this->json($response, ['error' => 'socio_id debe ser un entero positivo.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        if (!$eloquent->table('socios')->where('id', $socioId)->exists()) {
            return $this->json($response, ['error' => 'Socio no encontrado.'], 404);
        }

        $reservas = $eloquent->connection()->select('CALL sp_obtener_reservas_socio(?)', [$socioId]);
        return $this->json($response, ['data' => $reservas], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $socioId = filter_var($data['socio_id'] ?? null, FILTER_VALIDATE_INT);
        $claseId = filter_var($data['clase_id'] ?? null, FILTER_VALIDATE_INT);
        $fecha = trim((string) ($data['fecha_clase'] ?? ''));

        $errors = [];
        if ($socioId === false || $socioId === null || $socioId < 1) {
            $errors['socio_id'] = 'Debe ser un entero positivo.';
        }
        if ($claseId === false || $claseId === null || $claseId < 1) {
            $errors['clase_id'] = 'Debe ser un entero positivo.';
        }
        if (!$this->fechaValida($fecha)) {
            $errors['fecha_clase'] = 'Debe tener el formato AAAA-MM-DD.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $eloquent = $this->container->get('eloquent');
        try {
            $eloquent->connection()->statement('CALL sp_reservar_clase(?, ?, ?, @resultado)', [$socioId, $claseId, $fecha]);
            $result = $eloquent->connection()->selectOne('SELECT @resultado AS resultado');
            $message = (string) ($result->resultado ?? '');
        } catch (QueryException $exception) {
            return $this->json($response, ['error' => 'No fue posible registrar la reserva.'], 422);
        }

        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], str_contains($message, 'no existe') ? 404 : 409);
        }

        $reserva = $this->consultaBase()
            ->where('reservas.socio_id', $socioId)
            ->where('reservas.clase_id', $claseId)
            ->where('reservas.fecha_clase', $fecha)
            ->first();

        return $this->json($response, ['message' => $message, 'data' => $reserva], 201);
    }

    public function cancel(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $reserva = ReservaModel::find($args['id'] ?? null);
        if ($reserva === null) {
            return $this->json($response, ['error' => 'Reserva no encontrada.'], 404);
        }
        if ($reserva->estado !== 'Reservada') {
            return $this->json($response, ['error' => 'Solo se pueden cancelar reservas pendientes.'], 409);
        }
        $hoy = date('Y-m-d');
        if ($reserva->fecha_clase < $hoy) {
            return $this->json($response, ['error' => 'No se puede cancelar una reserva de una fecha pasada.'], 409);
        }

        // El cupo liberado debe poder aprovecharlo otro socio, por eso no se cancela a última hora
        if ($reserva->fecha_clase === $hoy) {
            $horaInicio = (string) ClaseModel::query()->where('id', $reserva->clase_id)->value('hora_inicio');
            $limite = (new \DateTimeImmutable($hoy . ' ' . $horaInicio))->modify('-' . self::HORAS_CANCELACION . ' hour');
            if (new \DateTimeImmutable() > $limite) {
                return $this->json($response, [
                    'error' => 'Solo se puede cancelar hasta ' . self::HORAS_CANCELACION . ' hora antes del inicio de la clase.'
                ], 409);
            }
        }

        $reserva->estado = 'Cancelada';
        $reserva->save();

        $reserva = $this->consultaBase()->where('reservas.id', $reserva->id)->first();
        return $this->json($response, ['message' => 'Reserva cancelada correctamente.', 'data' => $reserva], 200);
    }

    private function consultaBase() {
        $this->container->get('eloquent');
        return ReservaModel::query()
            ->select([
                'reservas.id',
                'reservas.socio_id',
                'socios.cedula',
                'socios.nombre_completo as nombre_socio',
                'reservas.clase_id',
                'disciplinas.nombre as nombre_disciplina',
                'entrenadores.nombre_completo as nombre_entrenador',
                'clases.hora_inicio',
                'clases.hora_fin',
                'clases.sala',
                'reservas.fecha_clase',
                'reservas.estado'
            ])
            ->join('socios', 'reservas.socio_id', '=', 'socios.id')
            ->join('clases', 'reservas.clase_id', '=', 'clases.id')
            ->join('disciplinas', 'clases.disciplina_id', '=', 'disciplinas.id')
            ->join('entrenadores', 'clases.entrenador_id', '=', 'entrenadores.id');
    }

    private function fechaValida(string $fecha): bool {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        return $parsed !== false && $parsed->format('Y-m-d') === $fecha;
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
