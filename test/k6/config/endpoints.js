export const routes = {
  status: { id: 'status.get', method: 'GET', path: '/status', status: 200 },
  register: { id: 'auth.register', method: 'POST', path: '/auth/register', status: 201 },
  login: { id: 'auth.login', method: 'POST', path: '/auth/login', status: 200 },
  me: { id: 'auth.me', method: 'GET', path: '/auth/me', status: 200 },
  products: { id: 'products.list', method: 'GET', path: '/products', status: 200 },
  search: { id: 'products.search', method: 'GET', path: '/search/products', status: 200 },
  product: { id: 'products.detail', method: 'GET', path: '/products/:id', status: 200 },
  stock: { id: 'products.stock', method: 'GET', path: '/products/:id/stock', status: 200 },
  cart: { id: 'cart.get', method: 'GET', path: '/cart', status: 200 },
  addItem: { id: 'cart.add', method: 'POST', path: '/cart/items', status: 201 },
  updateItem: { id: 'cart.update', method: 'PATCH', path: '/cart/items/:productId', status: 200 },
  clearCart: { id: 'cart.clear', method: 'DELETE', path: '/cart', status: 204 },
  createOrder: { id: 'orders.create', method: 'POST', path: '/orders', status: 201 },
  orders: { id: 'orders.list', method: 'GET', path: '/orders', status: 200 },
  order: { id: 'orders.detail', method: 'GET', path: '/orders/:id', status: 200 },
};

export const fixtureRoutes = {
  create: { id: 'fixture.create', method: 'POST', path: '/products', status: 201 },
  delete: { id: 'fixture.delete', method: 'DELETE', path: '/products/:id', status: 204 },
};
