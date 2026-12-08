import { SharedArray } from 'k6/data';
import { isId } from '../utils/generators.js';

export const searches = new SharedArray('consultas do catálogo', () => {
  const samples = JSON.parse(open('./searches.json'));
  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error('searches.json deve conter pelo menos uma consulta');
  }
  const ids = new Set();
  for (const sample of samples) {
    if (!sample || typeof sample.id !== 'string' || !sample.id || ids.has(sample.id)
      || typeof sample.term !== 'string' || !sample.term.trim()
      || !isId(sample.category) || !isId(sample.page) || !isId(sample.limit) || sample.limit > 100
      || !Number.isFinite(sample.minPrice) || !Number.isFinite(sample.maxPrice)
      || sample.minPrice < 0 || sample.maxPrice < sample.minPrice) {
      throw new Error('searches.json contém uma consulta inválida ou um id repetido');
    }
    ids.add(sample.id);
  }
  return samples;
});
