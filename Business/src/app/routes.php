<?php
namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Routing\RouteCollectorProxy;

$app->get('/', function (Request $request, Response $response) {
    $response->getBody()->write("API de negocio - Gestion de Gimnasio");
    return $response;
});

$app->group('/api', function(RouteCollectorProxy $api) {
    $api->group('/auth', function(RouteCollectorProxy $endpoint) {
        $endpoint->post('/login', Auth::class . ':login');
        $endpoint->post('/refresh-session/{id}', Auth::class . ':refreshSession');
        $endpoint->get('/me', Auth::class . ':me');
        $endpoint->delete('/logout', Auth::class . ':logout');
        $endpoint->patch('/password', Auth::class . ':changePassword');
    });
});
