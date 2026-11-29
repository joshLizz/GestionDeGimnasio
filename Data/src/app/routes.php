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
        $endpoint->post('/sesion/{id}', Auth::class . ':sesion');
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

    $api->group('/clases', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Clase::class . ':filter');
        $endpoint->get('/{id}/reservas', Clase::class . ':readReservas');
        $endpoint->get('[/{id}]', Clase::class . ':read');
        $endpoint->post('', Clase::class . ':create');
        $endpoint->put('/{id}', Clase::class . ':update');
        $endpoint->delete('/{id}', Clase::class . ':delete');
    });

    $api->group('/reservas', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Reserva::class . ':filter');
        $endpoint->get('/socio/{id}', Reserva::class . ':readSocio');
        $endpoint->get('[/{id}]', Reserva::class . ':read');
        $endpoint->post('', Reserva::class . ':create');
        $endpoint->patch('/cancel/{id}', Reserva::class . ':cancel');
    });

    $api->group('/asistencias', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Asistencia::class . ':filter');
        $endpoint->get('/socio/{id}', Asistencia::class . ':readSocio');
        $endpoint->get('[/{id}]', Asistencia::class . ':read');
        $endpoint->post('/checkin', Asistencia::class . ':checkin');
    });

    $api->group('/rutinas', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Rutina::class . ':filter');
        $endpoint->get('/socio/{id}/activa', Rutina::class . ':readActiva');
        $endpoint->get('/socio/{id}', Rutina::class . ':readSocio');
        $endpoint->get('[/{id}]', Rutina::class . ':read');
        $endpoint->post('', Rutina::class . ':create');
        $endpoint->put('/{id}', Rutina::class . ':update');
        $endpoint->patch('/finalizar/{id}', Rutina::class . ':finalizar');
        $endpoint->delete('/{id}', Rutina::class . ':delete');
    });

    $api->group('/usuarios', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Usuario::class . ':filter');
        $endpoint->get('[/{id}]', Usuario::class . ':read');
        $endpoint->post('', Usuario::class . ':create');
        $endpoint->patch('/estado/{id}', Usuario::class . ':updateEstado');
        $endpoint->patch('/reset-password/{id}', Usuario::class . ':resetPassword');
    });

    $api->group('/reportes', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/dashboard', Reporte::class . ':dashboard');
        $endpoint->get('/ingresos', Reporte::class . ':ingresos');
        $endpoint->get('/membresias', Reporte::class . ':membresias');
        $endpoint->get('/asistencia', Reporte::class . ':asistencia');
        $endpoint->get('/ocupacion', Reporte::class . ':ocupacion');
    });

    $api->get('/disciplinas[/{id}]', Catalogo::class . ':readDisciplinas');
    $api->get('/ejercicios[/{id}]', Catalogo::class . ':readEjercicios');
});
