<?php
$container->set('config', function () {
    return (object) [
        'api_data' => rtrim($_ENV['API_DATA'], '/'),
        'key' => $_ENV['KEY'],
        'timeout' => (float) ($_ENV['API_TIMEOUT'] ?? 5.0),
        'jwt_ttl' => (int) ($_ENV['JWT_TTL'] ?? 3600),
        'internal_key' => (string) ($_ENV['INTERNAL_KEY'] ?? ''),
    ];
});
$container->set(\App\Services\DataService::class, function ($container) {
    return new \App\Services\DataService($container->get('config'));
});
