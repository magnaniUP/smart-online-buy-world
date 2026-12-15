<?php
declare(strict_types=1);

/**
 * Integração de envio de leads para a plataforma dr.cash (API v1/order).
 * Oferta: 34045 | Stream code: kxgy1
 */

const TOKEN = 'MMQWNGFJYTCTZWU1MC00MDZMLTKZZDKTODY4ZGEWNGM3NGNM'; // Token da sua conta dr.cash
const STREAM_CODE = 'kxgy1';
const OFFER_ID = '34045';
const DRCASH_ENDPOINT = 'https://order.drcash.sh/v1/order';
const DRCASH_FALLBACK_ENDPOINT = 'https://affiliate-api.drcash.pro/v1/order';
const SUCCESS_PAGE = 'successhondrovix.html';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && !empty($_POST)) {
    $name = trim((string) ($_POST['name'] ?? ''));
    $phone = trim((string) ($_POST['phone'] ?? ''));
    $streamCode = trim((string) ($_POST['stream_code'] ?? STREAM_CODE));

    validateLeadInput($name, $phone, $streamCode);

    $payload = [
        'stream_code' => $streamCode !== '' ? $streamCode : STREAM_CODE,
        'client' => [
            'phone' => $phone,
            'name' => $name,
            'ip' => getIp(),
        ],
        'sub1' => pickParam('sub1', 'utm_source'),
        'sub2' => pickParam('sub2', 'utm_medium'),
        'sub3' => pickParam('sub3', 'utm_campaign'),
        'sub4' => pickParam('sub4', 'utm_content'),
        'sub5' => pickParam('sub5', 'utm_term'),
    ];

    $orderUuid = '';
    $attempts = 3;

    while ($attempts--) {
        $result = sendLeadToDrCash($payload);
        if ($result['ok']) {
            $orderUuid = (string) ($result['uuid'] ?? '');
            break;
        }
        if ($attempts > 0) {
            sleep(2);
        }
    }

    $queryParams = array_filter([
        'name' => $name,
        'order' => $orderUuid !== '' ? $orderUuid : null,
    ], static fn ($value) => $value !== null && $value !== '');

    $redirect = SUCCESS_PAGE . ($queryParams !== [] ? '?' . http_build_query($queryParams) : '');
    header('Location: ' . $redirect, true, 302);
    exit;
}

healthCheck();

/**
 * Lê um parâmetro do POST com fallback para outro nome de campo (ex.: sub1 / utm_source).
 */
function pickParam(string $primary, string $fallback): string
{
    if (!empty($_POST[$primary])) {
        return trim((string) $_POST[$primary]);
    }
    if (!empty($_POST[$fallback])) {
        return trim((string) $_POST[$fallback]);
    }
    return '';
}

/**
 * Valida os dados obrigatórios do lead e redireciona em caso de erro.
 */
function validateLeadInput(string $name, string $phone, string $streamCode): void
{
    $referer = getSafeReferer();
    $separator = str_contains($referer, '?') ? '&' : '?';

    if (TOKEN === '') {
        header('Location: ' . $referer . $separator . 'error=token', true, 302);
        exit;
    }

    if ($streamCode === '') {
        header('Location: ' . $referer . $separator . 'error=offer', true, 302);
        exit;
    }

    $phoneDigits = preg_replace('/\D+/', '', $phone) ?? '';
    if (strlen($phoneDigits) < 8) {
        header('Location: ' . $referer . $separator . 'error=phone', true, 302);
        exit;
    }

    if (mb_strlen($name) < 2) {
        header('Location: ' . $referer . $separator . 'error=name', true, 302);
        exit;
    }
}

/**
 * Retorna um referer seguro para redirecionamento de erro.
 */
function getSafeReferer(): string
{
    $referer = $_SERVER['HTTP_REFERER'] ?? '';
    if ($referer === '' || str_contains($referer, 'Hondrovix.php')) {
        return '../index.html';
    }
    return $referer;
}

/**
 * Envia o payload JSON para a API dr.cash tentando endpoint principal e fallback.
 *
 * @return array{ok: bool, uuid?: string, http_code?: int, raw?: string}
 */
function sendLeadToDrCash(array $payload): array
{
    $endpoints = [DRCASH_ENDPOINT, DRCASH_FALLBACK_ENDPOINT];
    $jsonBody = json_encode($payload, JSON_UNESCAPED_UNICODE);

    if ($jsonBody === false) {
        return ['ok' => false];
    }

    foreach ($endpoints as $endpoint) {
        $response = postJson($endpoint, $jsonBody, TOKEN);
        if ($response['http_code'] >= 200 && $response['http_code'] < 300 && $response['body'] !== '') {
            $decoded = json_decode($response['body'], true);
            if (is_array($decoded) && (!isset($decoded['error']) && ($decoded['message'] ?? '') !== 'error')) {
                return [
                    'ok' => true,
                    'uuid' => (string) ($decoded['uuid'] ?? $decoded['id'] ?? ''),
                    'http_code' => $response['http_code'],
                    'raw' => $response['body'],
                ];
            }
        }
    }

    return ['ok' => false];
}

/**
 * Executa requisição HTTP POST JSON via cURL (ou stream fallback).
 *
 * @return array{http_code: int, body: string}
 */
function postJson(string $url, string $jsonBody, string $token): array
{
    $headers = [
        'Content-Type: application/json',
        'Accept: application/json',
        'Authorization: Bearer ' . $token,
    ];

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $jsonBody,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => $headers,
        ]);

        $body = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        return [
            'http_code' => $httpCode,
            'body' => is_string($body) ? $body : '',
        ];
    }

    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers) . "\r\n",
            'content' => $jsonBody,
            'timeout' => 20,
            'ignore_errors' => true,
        ],
    ]);

    $body = @file_get_contents($url, false, $context);
    $httpCode = 0;
    if (isset($http_response_header[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $http_response_header[0], $matches)) {
        $httpCode = (int) $matches[1];
    }

    return [
        'http_code' => $httpCode,
        'body' => is_string($body) ? $body : '',
    ];
}

/**
 * Verificação rápida de configuração ao acessar via GET.
 */
function healthCheck(): void
{
    checkUserAgent();

    echo '<h3>Health check — dr.cash</h3>';
    echo 'Offer ID: ' . htmlspecialchars(OFFER_ID, ENT_QUOTES, 'UTF-8') . '<br>';
    echo 'Stream code: ' . htmlspecialchars(STREAM_CODE, ENT_QUOTES, 'UTF-8') . '<br>';
    echo 'Endpoint: ' . htmlspecialchars(DRCASH_ENDPOINT, ENT_QUOTES, 'UTF-8') . '<br>';
    echo 'cURL: ' . (function_exists('curl_init') ? 'Disponível' : 'Indisponível (usando fallback)') . '<br>';
}

function checkUserAgent(): void
{
    if (
        empty($_SERVER['HTTP_USER_AGENT'])
        || !preg_match('#Windows|Mac|Linux|Android|iPad|iPhone#i', $_SERVER['HTTP_USER_AGENT'])
    ) {
        exit;
    }
}

function getIp(): string
{
    if (!empty($_SERVER['HTTP_CLIENT_IP'])) {
        return trim((string) $_SERVER['HTTP_CLIENT_IP']);
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $arIp = explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']);
        return trim($arIp[0]);
    }
    if (!empty($_SERVER['REMOTE_ADDR'])) {
        return trim((string) $_SERVER['REMOTE_ADDR']);
    }
    return '';
}
