import { routes } from '../config/endpoints.js';
import { isId, newUser } from '../utils/generators.js';
import { request } from '../utils/http.js';
import { skipped } from '../utils/metrics.js';

function matchesUser(user, email, id) {
  return isId(user?.id) && user.email === email && typeof user.name === 'string'
    && (id === undefined || user.id === id);
}

export function login(email, password, { phase, expectedId } = {}) {
  return request(routes.login, {
    phase,
    body: { email, password },
    validate: (body) => typeof body.token === 'string'
      && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(body.token)
      && matchesUser(body.user, email, expectedId),
  }).value;
}

export function registerAndLogin(runId, iteration) {
  const user = newUser(runId, iteration);
  const registered = request(routes.register, {
    body: user,
    validate: (body) => matchesUser(body.user, user.email) && body.user.name === user.name,
  }).value;
  if (!registered) {
    skipped(routes.login, 'register_failed');
    return undefined;
  }
  return login(user.email, user.password, { expectedId: registered.user.id });
}

export function verifyIdentity(session) {
  return request(routes.me, {
    token: session.token,
    validate: (body) => matchesUser(body.user, session.user.email, session.user.id),
  }).ok;
}
