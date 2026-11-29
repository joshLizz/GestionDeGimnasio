<?php

declare(strict_types=1);

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Models\DisciplinaModel;
use App\Models\EjercicioModel;

class Catalogo {
    public function __construct(private ContainerInterface $container) {}

    public function readDisciplinas(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        if (isset($args['id'])) {
            $disciplina = DisciplinaModel::find($args['id']);
            if ($disciplina === null) {
                return $this->json($response, ['error' => 'Disciplina no encontrada.'], 404);
            }
            return $this->json($response, ['data' => $disciplina], 200);
        }

        $disciplinas = DisciplinaModel::query()->orderBy('nombre')->get()->toArray();
        return $this->json($response, ['data' => $disciplinas], 200);
    }

    public function readEjercicios(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');

        if (isset($args['id'])) {
            $ejercicio = EjercicioModel::find($args['id']);
            if ($ejercicio === null) {
                return $this->json($response, ['error' => 'Ejercicio no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $ejercicio], 200);
        }

        $params = $request->getQueryParams();
        $grupo = trim((string) ($params['grupo'] ?? ''));
        $nombre = trim((string) ($params['nombre'] ?? ''));

        $query = EjercicioModel::query();
        if ($grupo !== '') {
            $query->where('grupo_muscular', $grupo);
        }
        if ($nombre !== '') {
            $query->where('nombre', 'like', "%$nombre%");
        }

        $ejercicios = $query->orderBy('grupo_muscular')->orderBy('nombre')->get()->toArray();
        return $this->json($response, ['data' => $ejercicios], 200);
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
