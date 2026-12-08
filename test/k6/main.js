import { sleep } from 'k6';
import { config } from './config/environment.js';
import { scenariosFor } from './config/scenarios.js';
import { thresholdsFor } from './config/thresholds.js';
import { closedRun } from './scenarios/closed-model.js';
import { checkoutQuantity } from './scenarios/journeys.js';
import { openRun } from './scenarios/open-model.js';
import { smokeRun } from './scenarios/smoke.js';
import { login } from './services/auth.js';
import { createFixture, deleteFixture, getStock } from './services/products.js';

export { closedRun, openRun, smokeRun };

export const options = {
  scenarios: scenariosFor(config.profile),
  thresholds: thresholdsFor(config.profile),
  systemTags: ['status', 'method', 'name', 'check', 'error_code', 'expected_response', 'scenario'],
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'min', 'max', 'count'],
};

export function setup() {
  const runId = crypto.randomUUID();
  const admin = login(config.adminEmail, config.adminPassword, { phase: 'setup' });
  if (!admin) throw new Error('Setup falhou ao autenticar ADMIN_EMAIL na API');

  const checkoutLimit = config.profile === 'smoke' ? 1 : config.maxCheckouts;
  const stock = (checkoutLimit + 1) * checkoutQuantity;
  const product = createFixture(admin.token, runId, stock);
  if (!product) throw new Error('Setup falhou ao criar o produto exclusivo de checkout');

  console.log(`setup run=${runId} profile=${config.profile} fixture=${product.id} stock=${stock} checkout_limit=${checkoutLimit}`);
  // As duas requisições de preparação saem da janela móvel antes da primeira jornada.
  sleep(1.1);
  return { runId, product, checkoutLimit, adminToken: admin.token };
}

export function teardown(data) {
  const { product } = data;
  const final = getStock(product.id, 'teardown');
  const removed = deleteFixture(data.adminToken, product.id);
  if (!final || !removed) throw new Error('Teardown falhou ao consultar ou remover o produto de teste');
  console.log(`teardown fixture=${product.id} initial_stock=${product.stock} final_stock=${final.stock} removed=${removed}`);
}
