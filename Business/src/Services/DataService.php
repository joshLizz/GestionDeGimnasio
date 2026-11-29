<?php
namespace App\Services;

use GuzzleHttp\Client;
use GuzzleHttp\ClientInterface;
use Psr\Http\Message\ResponseInterface;

final class DataService {
    private ClientInterface $client;

    public function __construct(object $config) {
        $this->client = new Client([
            'base_uri' => rtrim($config->api_data, '/') . '/',
            'timeout' => $config->timeout,
            'connect_timeout' => $config->timeout,
            'http_errors' => false,
            'headers' => [
                'Accept' => 'application/json',
            ],
        ]);
    }

    public function get(string $path, array $query = []): ResponseInterface {
        return $this->client->request('GET', ltrim($path, '/'), [
            'query' => $query,
        ]);
    }

    public function post(string $path, string $body = '{}'): ResponseInterface {
        return $this->send('POST', $path, $body);
    }

    public function put(string $path, string $body): ResponseInterface {
        return $this->send('PUT', $path, $body);
    }

    public function patch(string $path, string $body = '{}'): ResponseInterface {
        return $this->send('PATCH', $path, $body);
    }

    public function delete(string $path): ResponseInterface {
        return $this->client->request('DELETE', ltrim($path, '/'));
    }

    private function send(string $method, string $path, string $body): ResponseInterface {
        return $this->client->request($method, ltrim($path, '/'), [
            'body' => $body,
            'headers' => [
                'Content-Type' => 'application/json',
            ],
        ]);
    }
}
