<?php
use Psr\Container\ContainerInterface;

// DB_PORT y DB_SSL solo hacen falta con una base en la nube; en docker compose quedan en sus valores por defecto
$container->set('config_bd', function(){
return(object) [
  'host' => $_ENV['DB_HOST'],
  'port' => (int) ($_ENV['DB_PORT'] ?? 3306),
  'username' => $_ENV['DB_USER'],
  'password' => $_ENV['DB_PASSW'],
  'database' => $_ENV['DB_NAME'],
  'charset' => 'utf8mb4',
  'ssl' => filter_var($_ENV['DB_SSL'] ?? false, FILTER_VALIDATE_BOOLEAN),
  'ssl_ca' => (string) ($_ENV['DB_SSL_CA'] ?? ''),
  'ssl_verificar' => filter_var($_ENV['DB_SSL_VERIFY'] ?? true, FILTER_VALIDATE_BOOLEAN),
];
});

$container->set('opciones_ssl', function(ContainerInterface $c): array {
  $conf = $c->get('config_bd');
  if (!$conf->ssl) {
    return [];
  }

  // Sin certificado propio se usan las autoridades del sistema; con el ca.pem del proveedor se valida su servidor
  $certificado = $conf->ssl_ca !== '' ? $conf->ssl_ca : '/etc/ssl/certs/ca-certificates.crt';
  if (!is_readable($certificado)) {
    throw new RuntimeException('No se encontró el certificado de la base de datos en ' . $certificado);
  }

  return [
    Pdo\Mysql::ATTR_SSL_CA => $certificado,
    Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT => $conf->ssl_verificar,
  ];
});
