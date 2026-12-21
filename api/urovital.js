'use strict';

/**
 * Vercel Serverless Function: envia leads Urovital para a plataforma EZaff (https://api.ezaff.com/send)
 * e redireciona para a página de obrigado.
 */

const OFFER_ID = (process.env.UROVITAL_OFFER_ID || '2891').trim();
const PUBLISHER_ID = (process.env.EZAFF_PUBLISHER_ID || '2829').trim();
const FALLBACK_API_KEY = '1b358c2bb7';
const EZAFF_ENDPOINT = 'https://api.ezaff.com/send';
const SUCCESS_PAGE = '/urovital/successurovital.html';

function getApiKey() {
  return (process.env.EZAFF_API_KEY || FALLBACK_API_KEY).trim();
}

function onlyAz(value) {
  return String(value || '').replace(/[^\s\p{L}\p{N}_:,-.]+/gu, '').trim();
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
  if (!referer || referer.includes('/api/urovital')) {
    return '/urovital';
  }
  return referer;
}

function pickParam(body, ...keys) {
  for (const key of keys) {
    const val = typeof body[key] === 'string' ? body[key].trim() : '';
    if (val) return val;
  }
  return '';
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

async function postForm(url, payload) {
  try {
    const formData = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      formData.append(key, value ?? '');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: formData,
      signal: AbortSignal.timeout(15000),
    });

    const text = await response.text();
    return { httpCode: response.status, body: text };
  } catch {
    return { httpCode: 0, body: '' };
  }
}

async function sendLeadToEzaff(payload) {
  const response = await postForm(EZAFF_ENDPOINT, payload);
  if (response.httpCode >= 200 && response.httpCode < 300 && response.body !== '') {
    try {
      const decoded = JSON.parse(response.body);
      if (decoded && decoded.status === 'success') {
        return {
          ok: true,
          orderId: String(decoded.order_id || decoded.id || decoded.uuid || ''),
        };
      }
    } catch {
      // Ignora resposta JSON inválida
    }
  }

  return { ok: false, orderId: '' };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      `<h3>Health check — EZaff (Urovital)</h3>` +
        `Offer ID: ${OFFER_ID}<br>` +
        `Publisher ID: ${PUBLISHER_ID}<br>` +
        `Endpoint: ${EZAFF_ENDPOINT}<br>` +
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
  const apiKey = getApiKey();

  const referer = getSafeReferer(req);
  const separator = referer.includes('?') ? '&' : '?';

  if (!apiKey) {
    redirect(res, `${referer}${separator}error=token`);
    return;
  }

  if (!OFFER_ID || !PUBLISHER_ID) {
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
    offer_id: OFFER_ID,
    publisher_id: PUBLISHER_ID,
    api_key: apiKey,
    name: onlyAz(name),
    phone: onlyAz(phone),
    email: pickParam(body, 'email'),
    click_id: pickParam(body, 'click_id', 'sub1', 'utm_source'),
    publisher_sub_id: pickParam(body, 'pub_sub_id', 'publisher_sub_id', 'sub2', 'utm_medium'),
    publisher_order_id: pickParam(body, 'publisher_order_id'),
    extra_id_1: pickParam(body, 'extra_id_1', 'sub3', 'utm_campaign'),
    extra_id_2: pickParam(body, 'extra_id_2', 'sub4', 'utm_content'),
    stream_id: pickParam(body, 'stream_id', 'sub5', 'utm_term'),
    extra_note: '',
    city: '',
    post_code: '',
    country: 'PL',
    address: '',
    state: '',
    district: '',
    quantity: '1',
    price: '99',
    price_currency: 'PLN',
    client_ip: getClientIp(req),
    order_note: '',
    bundle_option: '',
    payment_method: '',
    browser_agent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
    ref_url: typeof req.headers.host === 'string' ? req.headers.host : '',
    product_id: '',
  };

  let orderId = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await sendLeadToEzaff(payload);
    if (result.ok) {
      orderId = result.orderId;
      break;
    }
    if (attempt < 2) {
      await sleep(2000);
    }
  }

  const queryParams = new URLSearchParams();
  if (name) queryParams.set('name', name);
  if (orderId) queryParams.set('order', orderId);

  const queryString = queryParams.toString();
  redirect(res, queryString ? `${SUCCESS_PAGE}?${queryString}` : SUCCESS_PAGE);
};
