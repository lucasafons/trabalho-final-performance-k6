import { routes } from '../config/endpoints.js';
import { isId } from '../utils/generators.js';
import { request } from '../utils/http.js';

function orderMatches(order, userId, product, quantity) {
  const item = order?.items?.[0];
  return isId(order?.id) && order.userId === userId && order.status === 'PENDING'
    && typeof order.createdAt === 'string' && Array.isArray(order.items) && order.items.length === 1
    && item?.productId === product.id && item.quantity === quantity && item.unitPrice === product.price
    && order.total === Number((product.price * quantity).toFixed(2));
}

export function createOrder(session, product, quantity) {
  return request(routes.createOrder, {
    token: session.token,
    validate: (body) => orderMatches(body, session.user.id, product, quantity),
  }).value;
}

export function listOrders(session, orderId) {
  return request(routes.orders, {
    token: session.token,
    query: { status: 'PENDING' },
    validate: (body) => Array.isArray(body.items)
      && body.items.every((item) => item?.userId === session.user.id && item.status === 'PENDING')
      && (orderId === undefined || body.items.some((item) => item.id === orderId)),
  }).ok;
}

export function getOrder(session, id, product, quantity) {
  return request(routes.order, {
    token: session.token,
    ids: { id },
    validate: (body) => body.id === id && orderMatches(body, session.user.id, product, quantity),
  }).ok;
}
