import exec from 'k6/execution';
import { config } from '../config/environment.js';
import { routes } from '../config/endpoints.js';
import { searches } from '../data/searches.js';
import { registerAndLogin, verifyIdentity } from '../services/auth.js';
import { addItem, clearCart, getCart, updateItem } from '../services/cart.js';
import { createOrder, getOrder, listOrders } from '../services/orders.js';
import { getProduct, getStock, listProducts, searchProducts } from '../services/products.js';
import { scriptErrors, skipped, skippedSteps } from '../utils/metrics.js';

export const checkoutQuantity = 2;

export function browse(sample) {
  const listed = listProducts(sample);
  const found = searchProducts(sample);
  const candidate = found?.items[0] ?? listed?.items[0];
  if (candidate) {
    getProduct(candidate.id);
    getStock(candidate.id);
  } else {
    skipped(routes.product, 'catalog_unavailable');
    skipped(routes.stock, 'catalog_unavailable');
  }
}

function signUp(data, iteration) {
  const session = registerAndLogin(data.runId, iteration);
  if (session) {
    verifyIdentity(session);
  } else {
    skipped(routes.me, 'session_unavailable');
  }
  return session;
}

export function checkout(data, iteration, smoke = false) {
  const session = signUp(data, iteration);
  if (!session) {
    skipped(routes.createOrder, 'session_unavailable');
    return;
  }

  const { token } = session;
  const { product } = data;
  let order;
  try {
    if (!getCart(token, product.id, 0) || !addItem(token, product.id)
      || !updateItem(token, product.id, checkoutQuantity)) {
      skipped(routes.createOrder, 'cart_not_ready');
      return;
    }

    order = createOrder(session, product, checkoutQuantity);
    listOrders(session, order?.id);
    if (order) {
      getOrder(session, order.id, product, checkoutQuantity);
      if (smoke) {
        getCart(token, product.id, 0);
        getStock(product.id, 'journey', product.stock - checkoutQuantity);
        console.log(`smoke order=${order.id} user=${session.user.id} fixture=${product.id}`);
      }
    } else {
      skipped(routes.order, 'order_not_confirmed');
    }
  } finally {
    if (!order || smoke) clearCart(token);
  }
}

export function runLoadJourney(data, pause) {
  const iteration = exec.scenario.iterationInTest;
  browse(searches[iteration % searches.length]);
  if (pause) pause();

  const checkoutSlot = iteration / config.checkoutEvery;
  if (Number.isInteger(checkoutSlot) && checkoutSlot < data.checkoutLimit) {
    checkout(data, iteration);
  } else if (iteration % config.signupEvery === 0) {
    signUp(data, iteration);
  }
}

export function observeJourney(run) {
  scriptErrors.add(0);
  skippedSteps.add(0);
  try {
    run();
  } catch (error) {
    scriptErrors.add(1);
    console.error(`Erro de script no cenário ${exec.scenario.name}, iteração ${exec.scenario.iterationInTest}: ${error.message}`);
  }
}
