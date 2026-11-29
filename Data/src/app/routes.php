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

    $api->group('/entrenadores', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Entrenador::class . ':filter');
        $endpoint->get('[/{id}]', Entrenador::class . ':read');
        $endpoint->post('', Entrenador::class . ':create');
        $endpoint->put('/{id}', Entrenador::class . ':update');
        $endpoint->delete('/{id}', Entrenador::class . ':delete');
    });

    $api->group('/planes', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('[/{id}]', Plan::class . ':read');
        $endpoint->post('', Plan::class . ':create');
        $endpoint->put('/{id}', Plan::class . ':update');
        $endpoint->delete('/{id}', Plan::class . ':delete');
    });

    $api->group('/membresias', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Membresia::class . ':filter');
        $endpoint->get('/socio/{id}', Membresia::class . ':readSocio');
        $endpoint->get('[/{id}]', Membresia::class . ':read');
        $endpoint->post('', Membresia::class . ':create');
        $endpoint->post('/renovar/{id}', Membresia::class . ':renovar');
        $endpoint->patch('/cancel/{id}', Membresia::class . ':cancel');
    });

    $api->group('/pagos', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Pago::class . ':filter');
        $endpoint->get('/membresia/{id}', Pago::class . ':readMembresia');
        $endpoint->get('[/{id}]', Pago::class . ':read');
    });

    $api->get('/disciplinas[/{id}]', Catalogo::class . ':readDisciplinas');
    $api->get('/ejercicios[/{id}]', Catalogo::class . ':readEjercicios');
});
