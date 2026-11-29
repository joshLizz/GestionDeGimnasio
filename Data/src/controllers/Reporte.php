<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Reporte {
    private const DIAS = [1 => 'Lunes', 2 => 'Martes', 3 => 'Miércoles', 4 => 'Jueves', 5 => 'Viernes', 6 => 'Sábado', 7 => 'Domingo'];
    private const MAX_DIAS_RANGO = 366;

    public function __construct(private ContainerInterface $container) {}

    public function dashboard(Request $request, Response $response, array $args): Response {
        $this->actualizarVencidas();
        $db = $this->container->get('eloquent')->connection();

        $hoy = date('Y-m-d');
        $inicioMes = date('Y-m-01');
        $finMes = date('Y-m-t');
        $limiteVencimiento = date('Y-m-d', strtotime('+7 days'));

        $sociosActivos = $db->selectOne(
            "SELECT COUNT(DISTINCT socio_id) AS total FROM membresias
             WHERE estado = 'Activa' AND ? BETWEEN fecha_inicio AND fecha_fin",
            [$hoy]
        );
        $totalSocios = $db->selectOne('SELECT COUNT(*) AS total FROM socios');
        $ingresosMes = $db->selectOne(
            'SELECT COALESCE(SUM(monto), 0) AS total, COUNT(*) AS pagos FROM pagos
             WHERE fecha_pago BETWEEN ? AND ?',
            [$inicioMes . ' 00:00:00', $finMes . ' 23:59:59']
        );
        $asistenciasHoy = $db->selectOne(
            'SELECT COUNT(*) AS total FROM asistencias WHERE fecha_hora_entrada BETWEEN ? AND ?',
            [$hoy . ' 00:00:00', $hoy . ' 23:59:59']
        );
        $reservasHoy = $db->selectOne(
            "SELECT COUNT(*) AS total FROM reservas WHERE fecha_clase = ? AND estado <> 'Cancelada'",
            [$hoy]
        );
        $porVencer = $db->select(
            "SELECT m.id AS membresia_id, m.socio_id, s.nombre_completo AS nombre_socio, s.telefono,
                    p.nombre AS nombre_plan, m.fecha_fin, DATEDIFF(m.fecha_fin, ?) AS dias_restantes
             FROM membresias m
             JOIN socios s ON s.id = m.socio_id
             JOIN planes p ON p.id = m.plan_id
             WHERE m.estado = 'Activa' AND m.fecha_fin BETWEEN ? AND ?
             ORDER BY m.fecha_fin, s.nombre_completo",
            [$hoy, $hoy, $limiteVencimiento]
        );

        return $this->json($response, [
            'data' => [
                'fecha' => $hoy,
                'socios_activos' => (int) $sociosActivos->total,
                'total_socios' => (int) $totalSocios->total,
                'ingresos_mes' => (float) $ingresosMes->total,
                'pagos_mes' => (int) $ingresosMes->pagos,
                'asistencias_hoy' => (int) $asistenciasHoy->total,
                'reservas_hoy' => (int) $reservasHoy->total,
                'membresias_por_vencer' => count($porVencer),
                'detalle_por_vencer' => array_map(static fn ($fila) => [
                    'membresia_id' => (int) $fila->membresia_id,
                    'socio_id' => (int) $fila->socio_id,
                    'nombre_socio' => $fila->nombre_socio,
                    'telefono' => $fila->telefono,
                    'nombre_plan' => $fila->nombre_plan,
                    'fecha_fin' => $fila->fecha_fin,
                    'dias_restantes' => (int) $fila->dias_restantes
                ], $porVencer)
            ]
        ], 200);
    }

    public function ingresos(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $rango = $this->rango($params);
        if (isset($rango['errors'])) {
            return $this->json($response, ['errors' => $rango['errors']], 422);
        }
        [$desde, $hasta] = $rango;

        $planId = null;
        if (isset($params['plan_id']) && $params['plan_id'] !== '') {
            $planId = filter_var($params['plan_id'], FILTER_VALIDATE_INT);
            if ($planId === false || $planId < 1) {
                return $this->json($response, ['errors' => ['plan_id' => 'Debe ser un entero positivo.']], 422);
            }
        }

        $db = $this->container->get('eloquent')->connection();
        $where = 'pg.fecha_pago BETWEEN ? AND ?';
        $bindings = [$desde . ' 00:00:00', $hasta . ' 23:59:59'];
        if ($planId !== null) {
            $where .= ' AND m.plan_id = ?';
            $bindings[] = $planId;
        }
        $from = "FROM pagos pg JOIN membresias m ON m.id = pg.membresia_id JOIN planes p ON p.id = m.plan_id WHERE $where";

        $totales = $db->selectOne("SELECT COALESCE(SUM(pg.monto), 0) AS total, COUNT(*) AS pagos $from", $bindings);
        $porMes = $db->select(
            "SELECT DATE_FORMAT(pg.fecha_pago, '%Y-%m') AS mes, SUM(pg.monto) AS total, COUNT(*) AS pagos
             $from GROUP BY mes ORDER BY mes",
            $bindings
        );
        $porPlan = $db->select(
            "SELECT p.id AS plan_id, p.nombre AS nombre_plan, SUM(pg.monto) AS total, COUNT(*) AS pagos
             $from GROUP BY p.id, p.nombre ORDER BY total DESC",
            $bindings
        );
        $porMetodo = $db->select(
            "SELECT pg.metodo, SUM(pg.monto) AS total, COUNT(*) AS pagos
             $from GROUP BY pg.metodo ORDER BY total DESC",
            $bindings
        );

        $montos = static fn (array $filas, array $campos) => array_map(static function ($fila) use ($campos) {
            $salida = [];
            foreach ($campos as $campo) {
                $salida[$campo] = $fila->$campo;
            }
            $salida['total'] = (float) $fila->total;
            $salida['pagos'] = (int) $fila->pagos;
            return $salida;
        }, $filas);

        return $this->json($response, [
            'data' => [
                'desde' => $desde,
                'hasta' => $hasta,
                'plan_id' => $planId,
                'total' => (float) $totales->total,
                'pagos' => (int) $totales->pagos,
                'por_mes' => $montos($porMes, ['mes']),
                'por_plan' => array_map(static function ($fila) {
                    $fila['plan_id'] = (int) $fila['plan_id'];
                    return $fila;
                }, $montos($porPlan, ['plan_id', 'nombre_plan'])),
                'por_metodo' => $montos($porMetodo, ['metodo'])
            ]
        ], 200);
    }

    public function membresias(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $corte = trim((string) ($params['fecha_corte'] ?? ''));
        if ($corte === '') {
            $corte = date('Y-m-d');
        } elseif (!$this->fechaValida($corte)) {
            return $this->json($response, ['errors' => ['fecha_corte' => 'Debe tener el formato AAAA-MM-DD.']], 422);
        }

        $this->actualizarVencidas();
        $db = $this->container->get('eloquent')->connection();

        // El estado se reconstruye a la fecha de corte; una cancelada se mantiene cancelada sin importar la fecha
        $conteo = $db->selectOne(
            "SELECT
                SUM(estado <> 'Cancelada' AND ? BETWEEN fecha_inicio AND fecha_fin) AS activas,
                SUM(estado <> 'Cancelada' AND fecha_fin < ?) AS vencidas,
                SUM(estado = 'Cancelada' AND fecha_inicio <= ?) AS canceladas,
                SUM(estado <> 'Cancelada' AND fecha_inicio > ?) AS programadas
             FROM membresias",
            [$corte, $corte, $corte, $corte]
        );
        $porPlan = $db->select(
            "SELECT p.id AS plan_id, p.nombre AS nombre_plan, COUNT(*) AS activas
             FROM membresias m JOIN planes p ON p.id = m.plan_id
             WHERE m.estado <> 'Cancelada' AND ? BETWEEN m.fecha_inicio AND m.fecha_fin
             GROUP BY p.id, p.nombre ORDER BY activas DESC",
            [$corte]
        );
        $porVencer = $db->select(
            "SELECT m.id AS membresia_id, m.socio_id, s.nombre_completo AS nombre_socio, s.telefono,
                    p.nombre AS nombre_plan, m.fecha_fin, DATEDIFF(m.fecha_fin, ?) AS dias_restantes
             FROM membresias m
             JOIN socios s ON s.id = m.socio_id
             JOIN planes p ON p.id = m.plan_id
             WHERE m.estado <> 'Cancelada' AND m.fecha_inicio <= ? AND m.fecha_fin BETWEEN ? AND DATE_ADD(?, INTERVAL 7 DAY)
             ORDER BY m.fecha_fin, s.nombre_completo",
            [$corte, $corte, $corte, $corte]
        );

        return $this->json($response, [
            'data' => [
                'fecha_corte' => $corte,
                'activas' => (int) $conteo->activas,
                'vencidas' => (int) $conteo->vencidas,
                'canceladas' => (int) $conteo->canceladas,
                'programadas' => (int) $conteo->programadas,
                'por_plan' => array_map(static fn ($fila) => [
                    'plan_id' => (int) $fila->plan_id,
                    'nombre_plan' => $fila->nombre_plan,
                    'activas' => (int) $fila->activas
                ], $porPlan),
                'por_vencer' => array_map(static fn ($fila) => [
                    'membresia_id' => (int) $fila->membresia_id,
                    'socio_id' => (int) $fila->socio_id,
                    'nombre_socio' => $fila->nombre_socio,
                    'telefono' => $fila->telefono,
                    'nombre_plan' => $fila->nombre_plan,
                    'fecha_fin' => $fila->fecha_fin,
                    'dias_restantes' => (int) $fila->dias_restantes
                ], $porVencer)
            ]
        ], 200);
    }

    public function asistencia(Request $request, Response $response, array $args): Response {
        $rango = $this->rango($request->getQueryParams());
        if (isset($rango['errors'])) {
            return $this->json($response, ['errors' => $rango['errors']], 422);
        }
        [$desde, $hasta] = $rango;

        $db = $this->container->get('eloquent')->connection();
        $bindings = [$desde . ' 00:00:00', $hasta . ' 23:59:59'];
        $where = 'WHERE fecha_hora_entrada BETWEEN ? AND ?';

        $totales = $db->selectOne("SELECT COUNT(*) AS total, COUNT(DISTINCT socio_id) AS socios FROM asistencias $where", $bindings);
        $porDia = $db->select(
            "SELECT DATE(fecha_hora_entrada) AS fecha, COUNT(*) AS total FROM asistencias $where GROUP BY fecha ORDER BY fecha",
            $bindings
        );
        $porHora = $db->select(
            "SELECT HOUR(fecha_hora_entrada) AS hora, COUNT(*) AS total FROM asistencias $where GROUP BY hora ORDER BY hora",
            $bindings
        );
        // WEEKDAY devuelve 0 para lunes; se suma 1 para usar la misma numeración que clases.dia_semana
        $porDiaSemana = $db->select(
            "SELECT WEEKDAY(fecha_hora_entrada) + 1 AS dia_semana, COUNT(*) AS total FROM asistencias $where GROUP BY dia_semana ORDER BY dia_semana",
            $bindings
        );

        $totalesSemana = array_fill_keys(array_keys(self::DIAS), 0);
        foreach ($porDiaSemana as $fila) {
            $totalesSemana[(int) $fila->dia_semana] = (int) $fila->total;
        }

        $dias = count($porDia);
        return $this->json($response, [
            'data' => [
                'desde' => $desde,
                'hasta' => $hasta,
                'total' => (int) $totales->total,
                'socios_distintos' => (int) $totales->socios,
                'promedio_diario' => $dias > 0 ? round((int) $totales->total / $dias, 1) : 0,
                'por_dia' => array_map(static fn ($fila) => [
                    'fecha' => $fila->fecha,
                    'total' => (int) $fila->total
                ], $porDia),
                'por_hora' => array_map(static fn ($fila) => [
                    'hora' => (int) $fila->hora,
                    'franja' => sprintf('%02d:00 - %02d:59', (int) $fila->hora, (int) $fila->hora),
                    'total' => (int) $fila->total
                ], $porHora),
                'por_dia_semana' => array_map(static fn ($dia, $total) => [
                    'dia_semana' => $dia,
                    'nombre_dia' => self::DIAS[$dia],
                    'total' => $total
                ], array_keys($totalesSemana), array_values($totalesSemana))
            ]
        ], 200);
    }

    public function ocupacion(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $rango = $this->rango($params);
        if (isset($rango['errors'])) {
            return $this->json($response, ['errors' => $rango['errors']], 422);
        }
        [$desde, $hasta] = $rango;

        $errors = [];
        $filtros = [];
        foreach (['disciplina_id', 'entrenador_id'] as $campo) {
            if (isset($params[$campo]) && $params[$campo] !== '') {
                $valor = filter_var($params[$campo], FILTER_VALIDATE_INT);
                if ($valor === false || $valor < 1) {
                    $errors[$campo] = 'Debe ser un entero positivo.';
                } else {
                    $filtros[$campo] = $valor;
                }
            }
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $db = $this->container->get('eloquent')->connection();
        $where = 'WHERE 1 = 1';
        $bindings = [$desde, $hasta];
        foreach ($filtros as $campo => $valor) {
            $where .= " AND c.$campo = ?";
            $bindings[] = $valor;
        }

        $clases = $db->select(
            "SELECT c.id AS clase_id, d.nombre AS nombre_disciplina, e.nombre_completo AS nombre_entrenador,
                    c.dia_semana, c.hora_inicio, c.hora_fin, c.sala, c.cupo_maximo, c.activa,
                    COALESCE(SUM(r.estado <> 'Cancelada'), 0) AS reservas,
                    COALESCE(SUM(r.estado = 'Asistió'), 0) AS asistieron,
                    COALESCE(SUM(r.estado = 'Cancelada'), 0) AS canceladas
             FROM clases c
             JOIN disciplinas d ON d.id = c.disciplina_id
             JOIN entrenadores e ON e.id = c.entrenador_id
             LEFT JOIN reservas r ON r.clase_id = c.id AND r.fecha_clase BETWEEN ? AND ?
             $where
             GROUP BY c.id, d.nombre, e.nombre_completo, c.dia_semana, c.hora_inicio, c.hora_fin, c.sala, c.cupo_maximo, c.activa
             ORDER BY c.dia_semana, c.hora_inicio",
            $bindings
        );

        $sesionesPorDia = $this->sesionesPorDia($desde, $hasta);
        $totalReservas = 0;
        $totalCapacidad = 0;

        $detalle = array_map(function ($fila) use ($sesionesPorDia, &$totalReservas, &$totalCapacidad) {
            $sesiones = $sesionesPorDia[(int) $fila->dia_semana];
            $capacidad = (int) $fila->cupo_maximo * $sesiones;
            $reservas = (int) $fila->reservas;
            $totalReservas += $reservas;
            $totalCapacidad += $capacidad;

            return [
                'clase_id' => (int) $fila->clase_id,
                'nombre_disciplina' => $fila->nombre_disciplina,
                'nombre_entrenador' => $fila->nombre_entrenador,
                'dia_semana' => (int) $fila->dia_semana,
                'nombre_dia' => self::DIAS[(int) $fila->dia_semana],
                'hora_inicio' => $fila->hora_inicio,
                'hora_fin' => $fila->hora_fin,
                'sala' => $fila->sala,
                'activa' => (bool) $fila->activa,
                'cupo_maximo' => (int) $fila->cupo_maximo,
                'sesiones' => $sesiones,
                'capacidad_total' => $capacidad,
                'reservas' => $reservas,
                'asistieron' => (int) $fila->asistieron,
                'canceladas' => (int) $fila->canceladas,
                'ocupacion' => $capacidad > 0 ? round($reservas * 100 / $capacidad, 1) : 0
            ];
        }, $clases);

        return $this->json($response, [
            'data' => [
                'desde' => $desde,
                'hasta' => $hasta,
                'reservas' => $totalReservas,
                'capacidad_total' => $totalCapacidad,
                'ocupacion_general' => $totalCapacidad > 0 ? round($totalReservas * 100 / $totalCapacidad, 1) : 0,
                'clases' => $detalle
            ]
        ], 200);
    }

    private function rango(array $params): array {
        $desde = trim((string) ($params['desde'] ?? ''));
        $hasta = trim((string) ($params['hasta'] ?? ''));
        $hasta = $hasta === '' ? date('Y-m-d') : $hasta;
        $desde = $desde === '' ? date('Y-m-d', strtotime($hasta . ' -90 days') ?: time()) : $desde;

        $errors = [];
        if (!$this->fechaValida($desde)) {
            $errors['desde'] = 'Debe tener el formato AAAA-MM-DD.';
        }
        if (!$this->fechaValida($hasta)) {
            $errors['hasta'] = 'Debe tener el formato AAAA-MM-DD.';
        }
        if ($errors === []) {
            $dias = (int) (new \DateTimeImmutable($desde))->diff(new \DateTimeImmutable($hasta))->format('%r%a');
            if ($dias < 0) {
                $errors['hasta'] = 'Debe ser igual o posterior a la fecha desde.';
            } elseif ($dias > self::MAX_DIAS_RANGO) {
                $errors['desde'] = 'El rango no puede superar ' . self::MAX_DIAS_RANGO . ' días.';
            }
        }

        return $errors === [] ? [$desde, $hasta] : ['errors' => $errors];
    }

    private function sesionesPorDia(string $desde, string $hasta): array {
        $conteo = array_fill_keys(array_keys(self::DIAS), 0);
        $fecha = new \DateTimeImmutable($desde);
        $fin = new \DateTimeImmutable($hasta);
        while ($fecha <= $fin) {
            $conteo[(int) $fecha->format('N')]++;
            $fecha = $fecha->modify('+1 day');
        }
        return $conteo;
    }

    private function actualizarVencidas(): void {
        $eloquent = $this->container->get('eloquent');
        $eloquent->connection()->statement('CALL sp_actualizar_membresias_vencidas(@resultado)');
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
