import { config } from '../config/environment.js';

export function newUser(runId, iteration) {
  return {
    name: `Comprador k6 ${iteration}`,
    email: `k6.${runId}.${iteration}@example.test`,
    password: config.userPassword,
  };
}

export function queryString(query) {
  const pairs = Object.entries(query).map(([key, value]) =>
    `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
  );
  return pairs.length ? `?${pairs.join('&')}` : '';
}

export function isId(value) {
  return Number.isSafeInteger(value) && value > 0;
}
