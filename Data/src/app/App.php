<?php
use Slim\Factory\AppFactory;
use DI\Container;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Exception\HttpException;

require __DIR__ . '/../../vendor/autoload.php';

date_default_timezone_set('America/Costa_Rica');

// Los errores se registran en el log del contenedor y nunca se envían en la respuesta
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// Un aviso de PHP, como convertir un arreglo en texto, se trata como error para no guardar datos corruptos
set_error_handler(static function (int $nivel, string $mensaje, string $archivo, int $linea): bool {
    if (!($nivel & (E_WARNING | E_NOTICE | E_USER_WARNING | E_USER_NOTICE))) {
        return false;
    }
    throw new \ErrorException($mensaje, 0, $nivel, $archivo, $linea);
});

$container = new Container();
$dotenv = Dotenv\Dotenv::createImmutable('/var/www/html');
$dotenv->load();

AppFactory::setContainer($container);

$app = AppFactory::create();
$app->addBodyParsingMiddleware();


require_once "routes.php";
require_once "config.php";
require_once "conexion.php";
require_once "eloquent.php";

// En la nube el servicio de datos queda con URL pública; con INTERNAL_KEY solo atiende a la capa de negocio.
// GET / queda libre porque la plataforma lo usa para saber si el servicio está vivo
$app->add(function (ServerRequestInterface $request, RequestHandlerInterface $handler) use ($app): ResponseInterface {
    $llave = (string) ($_ENV['INTERNAL_KEY'] ?? '');
    $esChequeo = $request->getMethod() === 'GET' && $request->getUri()->getPath() === '/';

    if ($llave === '' || $esChequeo || hash_equals($llave, $request->getHeaderLine('X-Internal-Key'))) {
        return $handler->handle($request);
    }

    $response = $app->getResponseFactory()->createResponse(403);
    $response->getBody()->write(json_encode(['error' => 'Acceso no autorizado al servicio de datos.'], JSON_UNESCAPED_UNICODE));
    return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
});

$errorMiddleware = $app->addErrorMiddleware(false, true, false);
$errorMiddleware->setDefaultErrorHandler(
    function (ServerRequestInterface $request, \Throwable $exception) use ($app) {
        $mensajes = [
            404 => 'Recurso no encontrado.',
            405 => 'Método no permitido para este recurso.',
        ];
        $status = $exception instanceof HttpException ? $exception->getCode() : 500;
        if ($status === 500) {
            error_log($exception::class . ': ' . $exception->getMessage() . ' en ' . $exception->getFile() . ':' . $exception->getLine());
        }

        $response = $app->getResponseFactory()->createResponse($status);
        $response->getBody()->write(json_encode([
            'error' => $mensajes[$status] ?? 'Ocurrió un error interno en el servicio de datos.',
        ], JSON_UNESCAPED_UNICODE));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
    }
);

$app->run();
