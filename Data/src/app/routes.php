<?php
namespace App\controllers;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

use Slim\Routing\RouteCollectorProxy;

$app->get('/', function (Request $request, Response $response, array $args) {
    $response->getBody()->write("API de datos - Gestion de Gimnasio");
    return $response;
});

$app->group('/api', function(RouteCollectorProxy $api) {
    $api->group('/auth', function(RouteCollectorProxy $endpoint) {
        $endpoint->post('/credentials', Auth::class . ':credentials');
        $endpoint->put('/tkref/{id}', Auth::class . ':updateTokenRef');
        $endpoint->post('/verify_token/{id}', Auth::class . ':verifyToken');
        $endpoint->patch('/password/{id}', Auth::class . ':changePassword');
    });

    $api->group('/socios', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Socio::class . ':filter');
        $endpoint->get('/{id}/membresia-actual', Socio::class . ':membresiaActual');
        $endpoint->get('[/{id}]', Socio::class . ':read');
        $endpoint->post('', Socio::class . ':create');
        $endpoint->put('/{id}', Socio::class . ':update');
        $endpoint->patch('/foto/{id}', Socio::class . ':updateFoto');
        $endpoint->delete('/{id}', Socio::class . ':delete');
    });
});
