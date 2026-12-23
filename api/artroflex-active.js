'use strict';

/**
 * Vercel Serverless Function: envia leads Artroflex Active para a plataforma dr.cash (API v1/order)
 * e redireciona para a página de obrigado.
 * Oferta: 33257 | Stream code: 9zf0k
 */

const STREAM_CODE = (process.env.ARTROFLEX_ACTIVE_STREAM_CODE || '9zf0k').trim();
const OFFER_ID = (process.env.ARTROFLEX_ACTIVE_OFFER_ID || '33257').trim();
const DRCASH_ENDPOINT = 'https://order.drcash.sh/v1/order';
const DRCASH_FALLBACK_ENDPOINT = 'https://affiliate-api.drcash.pro/v1/order';
const SUCCESS_PAGE = '/artroflex-active/successartroflex-active.html';
const FALLBACK_TOKEN = 'MMQWNGFJYTCTZWU1MC00MDZMLTKZZDKTODY4ZGEWNGM3NGNM';

function getToken() {
  return (process.env.DRCASH_TOKEN || FALLBACK_TOKEN).trim();
}

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim() !== '') {
    return cfIp.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim() !== '') {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim() !== '') {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || '';
}

function getSafeReferer(req) {
  const referer = req.headers.referer || '';
  if (!referer || referer.includes('/api/artroflex-active')) {
    return '/artroflex-active';
  }
  return referer;
}

function pickParam(body, primary, fallback) {
  const primaryVal = typeof body[primary] === 'string' ? body[primary].trim() : '';
  if (primaryVal) return primaryVal;
  const fallbackVal = typeof body[fallback] === 'string' ? body[fallback].trim() : '';
  return fallbackVal;
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (trimmed.startsWith('{')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return {};
      }
    }
    return Object.fromEntries(new URLSearchParams(trimmed));
  }
  return {};
}

function redirect(res, location) {
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.end();
}

async function postJson(url, payload, token) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });

    const text = await response.text();
    return { httpCode: response.status, body: text };
  } catch {
    return { httpCode: 0, body: '' };
  }
}

async function sendLeadToDrCash(payload, token) {
  const endpoints = [DRCASH_ENDPOINT, DRCASH_FALLBACK_ENDPOINT];

  for (const endpoint of endpoints) {
    const response = await postJson(endpoint, payload, token);
    if (response.httpCode >= 200 && response.httpCode < 300 && response.body !== '') {
      try {
        const decoded = JSON.parse(response.body);
        if (decoded && !decoded.error && decoded.message !== 'error') {
          return {
            ok: true,
            uuid: String(decoded.uuid || decoded.id || ''),
          };
        }
      } catch {
        // Ignora resposta JSON inválida e tenta o próximo endpoint
      }
    }
  }

  return { ok: false, uuid: '' };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      `<h3>Health check — dr.cash (Artroflex Active)</h3>` +
        `Offer ID: ${OFFER_ID}<br>` +
        `Stream code: ${STREAM_CODE}<br>` +
        `Endpoint: ${DRCASH_ENDPOINT}<br>` +
        `Runtime: Node.js ${process.version}<br>`
    );
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, POST');
    res.end('Method Not Allowed');
    return;
  }

  const body = parseBody(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const streamCode =
    (typeof body.stream_code === 'string' ? body.stream_code.trim() : '') || STREAM_CODE;
  const token = getToken();

  const referer = getSafeReferer(req);
  const separator = referer.includes('?') ? '&' : '?';

  if (!token) {
    redirect(res, `${referer}${separator}error=token`);
    return;
  }

  if (!streamCode || streamCode === 'TODO_STREAM_CODE') {
    redirect(res, `${referer}${separator}error=offer`);
    return;
  }

  const phoneDigits = phone.replace(/\D+/g, '');
  if (phoneDigits.length < 8) {
    redirect(res, `${referer}${separator}error=phone`);
    return;
  }

  if (name.length < 2) {
    redirect(res, `${referer}${separator}error=name`);
    return;
  }

  const payload = {
    stream_code: streamCode,
    client: {
      phone,
      name,
      ip: getClientIp(req),
    },
    sub1: pickParam(body, 'sub1', 'utm_source'),
    sub2: pickParam(body, 'sub2', 'utm_medium'),
    sub3: pickParam(body, 'sub3', 'utm_campaign'),
    sub4: pickParam(body, 'sub4', 'utm_content'),
    sub5: pickParam(body, 'sub5', 'utm_term'),
  };

  let orderUuid = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await sendLeadToDrCash(payload, token);
    if (result.ok) {
      orderUuid = result.uuid;
      break;
    }
    if (attempt < 2) {
      await sleep(2000);
    }
  }

  const queryParams = new URLSearchParams();
  if (name) queryParams.set('name', name);
  if (orderUuid) queryParams.set('order', orderUuid);

  const queryString = queryParams.toString();
  redirect(res, queryString ? `${SUCCESS_PAGE}?${queryString}` : SUCCESS_PAGE);
};
