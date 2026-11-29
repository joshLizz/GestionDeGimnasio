<?php
namespace App\controllers;

use App\Middleware\RoleMiddleware;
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

    $admin = new RoleMiddleware(RoleMiddleware::ADMIN);
    $personal = new RoleMiddleware(RoleMiddleware::ADMIN, RoleMiddleware::ENTRENADOR);
    $todos = new RoleMiddleware(RoleMiddleware::ADMIN, RoleMiddleware::ENTRENADOR, RoleMiddleware::SOCIO);
    $adminSocio = new RoleMiddleware(RoleMiddleware::ADMIN, RoleMiddleware::SOCIO);

    $api->group('/socios', function(RouteCollectorProxy $endpoint) use ($admin, $personal, $todos, $adminSocio) {
        $endpoint->get('/filter/{offset}/{limit}', Socios::class . ':filter')->add($personal);
        $endpoint->get('/{id}/membresia-actual', Socios::class . ':membresiaActual')->add($todos);
        $endpoint->get('[/{id}]', Socios::class . ':read')->add($todos);
        $endpoint->post('', Socios::class . ':create')->add($admin);
        $endpoint->put('/{id}', Socios::class . ':update')->add($adminSocio);
        $endpoint->patch('/foto/{id}', Socios::class . ':updateFoto')->add($adminSocio);
        $endpoint->delete('/{id}', Socios::class . ':delete')->add($admin);
    });

    $api->group('/planes', function(RouteCollectorProxy $endpoint) use ($admin, $todos) {
        $endpoint->get('[/{id}]', Planes::class . ':read')->add($todos);
        $endpoint->post('', Planes::class . ':create')->add($admin);
        $endpoint->put('/{id}', Planes::class . ':update')->add($admin);
        $endpoint->delete('/{id}', Planes::class . ':delete')->add($admin);
    });

    $api->group('/membresias', function(RouteCollectorProxy $endpoint) use ($admin, $adminSocio) {
        $endpoint->get('/filter/{offset}/{limit}', Membresias::class . ':filter')->add($admin);
        $endpoint->get('/socio/{id}', Membresias::class . ':readSocio')->add($adminSocio);
        $endpoint->get('[/{id}]', Membresias::class . ':read')->add($admin);
        $endpoint->post('', Membresias::class . ':create')->add($admin);
        $endpoint->post('/renovar/{id}', Membresias::class . ':renovar')->add($admin);
        $endpoint->patch('/cancel/{id}', Membresias::class . ':cancel')->add($admin);
    });

    $api->group('/clases', function(RouteCollectorProxy $endpoint) use ($admin, $personal, $todos) {
        $endpoint->get('/filter/{offset}/{limit}', Clases::class . ':filter')->add($todos);
        $endpoint->get('/{id}/reservas', Clases::class . ':readReservas')->add($personal);
        $endpoint->get('[/{id}]', Clases::class . ':read')->add($todos);
        $endpoint->post('', Clases::class . ':create')->add($admin);
        $endpoint->put('/{id}', Clases::class . ':update')->add($admin);
        $endpoint->delete('/{id}', Clases::class . ':delete')->add($admin);
    });

    $api->group('/reservas', function(RouteCollectorProxy $endpoint) use ($admin, $personal, $adminSocio) {
        $endpoint->get('/filter/{offset}/{limit}', Reservas::class . ':filter')->add($personal);
        $endpoint->get('/socio/{id}', Reservas::class . ':readSocio')->add($adminSocio);
        $endpoint->get('', Reservas::class . ':read')->add($admin);
        $endpoint->get('/{id}', Reservas::class . ':read')->add($adminSocio);
        $endpoint->post('', Reservas::class . ':create')->add($adminSocio);
        $endpoint->patch('/cancel/{id}', Reservas::class . ':cancel')->add($adminSocio);
    });

    $api->group('/asistencias', function(RouteCollectorProxy $endpoint) use ($admin, $personal, $adminSocio) {
        $endpoint->get('/filter/{offset}/{limit}', Asistencias::class . ':filter')->add($personal);
        $endpoint->get('/socio/{id}', Asistencias::class . ':readSocio')->add($adminSocio);
        $endpoint->get('[/{id}]', Asistencias::class . ':read')->add($admin);
        $endpoint->post('/checkin', Asistencias::class . ':checkin')->add($adminSocio);
    });

    $api->group('/rutinas', function(RouteCollectorProxy $endpoint) use ($personal, $todos) {
        $endpoint->get('/filter/{offset}/{limit}', Rutinas::class . ':filter')->add($personal);
        $endpoint->get('/socio/{id}/activa', Rutinas::class . ':readActiva')->add($todos);
        $endpoint->get('/socio/{id}', Rutinas::class . ':readSocio')->add($todos);
        $endpoint->get('', Rutinas::class . ':read')->add($personal);
        $endpoint->get('/{id}', Rutinas::class . ':read')->add($todos);
        $endpoint->post('', Rutinas::class . ':create')->add($personal);
        $endpoint->put('/{id}', Rutinas::class . ':update')->add($personal);
        $endpoint->patch('/finalizar/{id}', Rutinas::class . ':finalizar')->add($personal);
        $endpoint->delete('/{id}', Rutinas::class . ':delete')->add($personal);
    });

    $api->group('/entrenadores', function(RouteCollectorProxy $endpoint) use ($admin, $personal, $todos) {
        $endpoint->get('/filter/{offset}/{limit}', Entrenadores::class . ':filter')->add($todos);
        $endpoint->get('[/{id}]', Entrenadores::class . ':read')->add($todos);
        $endpoint->post('', Entrenadores::class . ':create')->add($admin);
        $endpoint->put('/{id}', Entrenadores::class . ':update')->add($personal);
        $endpoint->delete('/{id}', Entrenadores::class . ':delete')->add($admin);
    });

    $api->group('/pagos', function(RouteCollectorProxy $endpoint) use ($admin, $adminSocio) {
        $endpoint->get('/filter/{offset}/{limit}', Pagos::class . ':filter')->add($admin);
        $endpoint->get('/membresia/{id}', Pagos::class . ':readMembresia')->add($adminSocio);
        $endpoint->get('[/{id}]', Pagos::class . ':read')->add($admin);
    });

    $api->group('/usuarios', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Usuarios::class . ':filter');
        $endpoint->get('[/{id}]', Usuarios::class . ':read');
        $endpoint->post('', Usuarios::class . ':create');
        $endpoint->patch('/estado/{id}', Usuarios::class . ':updateEstado');
        $endpoint->patch('/reset-password/{id}', Usuarios::class . ':resetPassword');
    })->add($admin);

    $api->group('/reportes', function(RouteCollectorProxy $endpoint) use ($admin, $personal) {
        $endpoint->get('/dashboard', Reportes::class . ':dashboard')->add($admin);
        $endpoint->get('/ingresos', Reportes::class . ':ingresos')->add($admin);
        $endpoint->get('/membresias', Reportes::class . ':membresias')->add($admin);
        $endpoint->get('/asistencia', Reportes::class . ':asistencia')->add($admin);
        $endpoint->get('/ocupacion', Reportes::class . ':ocupacion')->add($personal);
    });

    $api->get('/disciplinas[/{id}]', Catalogos::class . ':readDisciplinas')->add($todos);
    $api->get('/ejercicios[/{id}]', Catalogos::class . ':readEjercicios')->add($todos);
});
