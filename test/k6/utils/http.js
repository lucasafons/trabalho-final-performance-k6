import { check } from 'k6';
import http from 'k6/http';
import { config } from '../config/environment.js';
import { isId, queryString } from './generators.js';
import { appErrorRate, endpointAttempts, endpointDuration, transportErrorRate } from './metrics.js';

export function request(route, {
  ids = {}, query = {}, token, body, phase = 'journey', dataset, validate,
} = {}) {
  const path = route.path.replace(/:([a-zA-Z]+)/g, (_, key) => {
    if (!isId(ids[key])) throw new Error(`ID inválido para ${route.id} (${key})`);
    return ids[key];
  });
  const tags = { name: `${route.method} ${route.path}`, endpoint: route.id, phase };
  if (dataset) tags.dataset = dataset;
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = http.request(
    route.method,
    `${config.baseUrl}${path}${queryString(query)}`,
    body === undefined ? null : JSON.stringify(body),
    { headers, tags, timeout: config.httpTimeout, redirects: 0, responseCallback: http.expectedStatuses(route.status) },
  );
  endpointAttempts.add(1, tags);
  const transportError = response.status === 0;
  transportErrorRate.add(transportError, tags);

  const statusOk = check(response, { [`${route.id} HTTP ${route.status}`]: (r) => r.status === route.status }, tags);
  if (transportError) return { ok: false };

  endpointDuration.add(response.timings.duration, tags);
  let value;
  let contentOk = false;
  if (statusOk) {
    if (route.status === 204) {
      contentOk = response.body === '' || response.body === null;
    } else {
      try {
        value = response.json();
      } catch {
        value = undefined;
      }
      contentOk = value != null && validate(value);
    }
    check(contentOk, { [`${route.id} conteúdo`]: (valid) => valid }, tags);
  }
  const ok = statusOk && contentOk;
  appErrorRate.add(!ok, tags);
  return { ok, value: ok ? value : undefined };
}
