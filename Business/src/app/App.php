<?php

use Slim\Factory\AppFactory;
use App\Middleware\SesionMiddleware;
use DI\Container;
use GuzzleHttp\Exception\TransferException;
use JimTools\JwtAuth\Decoder\FirebaseDecoder;
use JimTools\JwtAuth\Exceptions\AuthorizationException;
use JimTools\JwtAuth\Middleware\JwtAuthentication;
use JimTools\JwtAuth\Options;
use JimTools\JwtAuth\Rules\RequestPathRule;
use JimTools\JwtAuth\Secret;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Exception\HttpException;

require __DIR__ . '/../../vendor/autoload.php';

date_default_timezone_set('America/Costa_Rica');

// Los errores se registran en el log del contenedor y nunca se envían en la respuesta
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// Un aviso de PHP rompería el JSON y forzaría un 200; se convierte en excepción para que responda el manejador de errores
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
$app->addRoutingMiddleware();

require __DIR__ . '/routes.php';
require __DIR__ . '/config.php';

// Se registra antes que el JWT para ejecutarse después de él, cuando el token ya fue decodificado
$app->add(new SesionMiddleware($container));

$app->add(new JwtAuthentication(
    new Options(isSecure: false),
    new FirebaseDecoder(new Secret($_ENV['KEY'], 'HS256')),
    [new RequestPathRule(['/api'], ['/api/auth/login', '/api/auth/refresh-session'])]
));

$jsonError = function (int $status, string $message) use ($app): ResponseInterface {
    $response = $app->getResponseFactory()->createResponse($status);
    $response->getBody()->write(json_encode(['error' => $message], JSON_UNESCAPED_UNICODE));
    return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
};

$errorMiddleware = $app->addErrorMiddleware(false, true, false);
$errorMiddleware->setErrorHandler(AuthorizationException::class,
    function ($request, AuthorizationException $exception) use ($jsonError) {
        return $jsonError(401, 'Token inválido o ausente.');
    }
);
$errorMiddleware->setErrorHandler(HttpException::class,
    function ($request, HttpException $exception) use ($jsonError) {
        $mensajes = [
            404 => 'Recurso no encontrado.',
            405 => 'Método no permitido para este recurso.',
        ];
        $status = $exception->getCode();
        return $jsonError($status, $mensajes[$status] ?? $exception->getMessage());
    },
    true
);
$errorMiddleware->setErrorHandler(TransferException::class,
    function ($request, TransferException $exception) use ($jsonError) {
        return $jsonError(502, 'El servicio de datos no está disponible.');
    },
    true
);
$errorMiddleware->setDefaultErrorHandler(
    function ($request, \Throwable $exception) use ($jsonError) {
        error_log($exception->getMessage());
        return $jsonError(500, 'Ocurrió un error interno en el servicio de negocio.');
    }
);

$app->add(function (ServerRequestInterface $request, RequestHandlerInterface $handler) use ($app): ResponseInterface {
    $origin = $request->getHeaderLine('Origin');
    // Web en ng serve y en el contenedor, más los esquemas que usa el WebView de Capacitor en Android
    $allowedOrigins = array_map('trim', explode(',',
        $_ENV['CORS_ALLOWED_ORIGINS']
            ?? 'http://localhost:4201,http://localhost:4200,http://localhost,https://localhost,capacitor://localhost'
    ));
    $isAllowed = $origin !== '' && in_array($origin, $allowedOrigins, true);

    if ($request->getMethod() === 'OPTIONS' && $isAllowed) {
        $response = $app->getResponseFactory()->createResponse(204);
    } else {
        $response = $handler->handle($request);
    }

    if (!$isAllowed) {
        return $response;
    }

    return $response
        ->withHeader('Access-Control-Allow-Origin', $origin)
        ->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
        ->withHeader('Access-Control-Allow-Headers', 'Accept, Authorization, Content-Type, Origin, X-Requested-With')
        ->withHeader('Vary', 'Origin');
});

$app->run();
