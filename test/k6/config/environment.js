function integer(name, fallback, minimum = 1) {
  const value = Number(__ENV[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${name} deve ser um inteiro >= ${minimum}`);
  }
  return value;
}

function seconds(name, fallback) {
  const value = Number(__ENV[name] ?? fallback);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} deve ser um número não negativo em segundos`);
  }
  return value;
}

function duration(name, fallback) {
  const value = __ENV[name] ?? fallback;
  if (!/^[1-9]\d*(ms|s|m|h)$/.test(value)) {
    throw new Error(`${name} deve usar uma duração positiva como 500ms, 15s ou 2m`);
  }
  return value;
}

export const config = {
  profile: __ENV.PROFILE ?? 'smoke',
  baseUrl: (__ENV.BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, ''),
  adminEmail: (__ENV.ADMIN_EMAIL ?? 'admin@ecommerce.local').toLowerCase(),
  adminPassword: __ENV.ADMIN_PASSWORD ?? '123456',
  userPassword: __ENV.USER_PASSWORD ?? 'lab-user-2026!',
  httpTimeout: duration('HTTP_TIMEOUT', '10s'),
  checkoutEvery: integer('CHECKOUT_EVERY', 5),
  maxCheckouts: integer('MAX_CHECKOUTS', 300),
  signupEvery: integer('SIGNUP_EVERY', 11),
  closed: {
    vus: integer('CLOSED_VUS', 24),
    up: duration('CLOSED_UP', '12s'),
    hold: duration('CLOSED_HOLD', '35s'),
    down: duration('CLOSED_DOWN', '12s'),
    thinkMin: seconds('THINK_MIN', 0.25),
    thinkMax: seconds('THINK_MAX', 0.7),
  },
  open: {
    rate: integer('OPEN_RATE', 26),
    duration: duration('OPEN_DURATION', '45s'),
    preAllocatedVUs: integer('OPEN_PRE_VUS', 170),
    maxVUs: integer('OPEN_MAX_VUS', 220),
  },
};

if (!['smoke', 'closed', 'open'].includes(config.profile)) {
  throw new Error('PROFILE deve ser smoke, closed ou open');
}
if (!/^https?:\/\/[^/\s?#]+(?::\d+)?$/i.test(config.baseUrl)) {
  throw new Error('BASE_URL deve indicar a origem HTTP(S) da API');
}
if (!config.adminEmail || !config.adminPassword || config.userPassword.length < 6) {
  throw new Error('Informe credenciais de preparação e USER_PASSWORD com pelo menos 6 caracteres');
}
if (config.closed.thinkMax < config.closed.thinkMin || config.open.maxVUs < config.open.preAllocatedVUs) {
  throw new Error('THINK_MAX deve ser >= THINK_MIN e OPEN_MAX_VUS deve ser >= OPEN_PRE_VUS');
}
if (config.maxCheckouts > 100_000) {
  throw new Error('MAX_CHECKOUTS deve ser <= 100000');
}
