import { routes } from '../config/endpoints.js';
import { request } from '../utils/http.js';

function cartMatches(body, productId, quantity) {
  return Array.isArray(body.items) && (quantity === 0
    ? body.items.length === 0
    : body.items.length === 1 && body.items[0]?.productId === productId
      && body.items[0]?.quantity === quantity);
}

export function getCart(token, productId, quantity) {
  return request(routes.cart, { token, validate: (body) => cartMatches(body, productId, quantity) }).ok;
}

export function addItem(token, productId) {
  return request(routes.addItem, {
    token,
    body: { productId, quantity: 1 },
    validate: (body) => cartMatches(body, productId, 1),
  }).ok;
}

export function updateItem(token, productId, quantity) {
  return request(routes.updateItem, {
    token,
    ids: { productId },
    body: { quantity },
    validate: (body) => cartMatches(body, productId, quantity),
  }).ok;
}

export function clearCart(token) {
  return request(routes.clearCart, { token }).ok;
}
