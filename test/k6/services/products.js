import { fixtureRoutes, routes } from '../config/endpoints.js';
import { isId } from '../utils/generators.js';
import { request } from '../utils/http.js';

function validProduct(product) {
  return isId(product?.id) && typeof product.name === 'string' && isId(product.categoryId)
    && Number.isFinite(product.price) && product.price >= 0
    && Number.isInteger(product.stock) && product.stock >= 0;
}

function pageMatches(body, sample, termRequired) {
  const term = sample.term.toLowerCase();
  return body.page === sample.page && body.limit === sample.limit
    && Number.isSafeInteger(body.total) && body.total > (sample.page - 1) * sample.limit
    && body.totalPages === Math.ceil(body.total / sample.limit)
    && Array.isArray(body.items)
    && body.items.length === Math.min(sample.limit, body.total - (sample.page - 1) * sample.limit)
    && body.items.every((product) => validProduct(product) && product.categoryId === sample.category
      && product.price >= sample.minPrice && product.price <= sample.maxPrice
      && (!termRequired || `${product.name} ${product.description}`.toLowerCase().includes(term)));
}

export function listProducts(sample) {
  const { category, minPrice, maxPrice, page, limit } = sample;
  return request(routes.products, {
    query: { category, minPrice, maxPrice, page, limit },
    dataset: sample.id,
    validate: (body) => pageMatches(body, sample, false),
  }).value;
}

export function searchProducts(sample) {
  const { term, category, minPrice, maxPrice, page, limit } = sample;
  return request(routes.search, {
    query: { q: term, category, minPrice, maxPrice, page, limit },
    dataset: sample.id,
    validate: (body) => pageMatches(body, sample, true),
  }).value;
}

export function getProduct(id) {
  return request(routes.product, {
    ids: { id },
    validate: (body) => validProduct(body) && body.id === id,
  }).value;
}

export function getStock(id, phase, expectedStock) {
  return request(routes.stock, {
    phase,
    ids: { id },
    validate: (body) => body.productId === id && Number.isInteger(body.stock) && body.stock >= 0
      && (expectedStock === undefined || body.stock === expectedStock),
  }).value;
}

export function createFixture(token, runId, stock) {
  const body = { name: `Produto k6 ${runId}`, categoryId: 1, price: 12.5, stock };
  return request(fixtureRoutes.create, {
    phase: 'setup',
    token,
    body,
    validate: (product) => validProduct(product)
      && product.name === body.name && product.categoryId === body.categoryId
      && product.price === body.price && product.stock === stock,
  }).value;
}

export function deleteFixture(token, id) {
  return request(fixtureRoutes.delete, { phase: 'teardown', token, ids: { id } }).ok;
}
