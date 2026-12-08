import { sleep } from 'k6';
import { routes } from '../config/endpoints.js';
import { searches } from '../data/searches.js';
import { request } from '../utils/http.js';
import { browse, checkout, observeJourney } from './journeys.js';

export function smokeRun(data) {
  observeJourney(() => {
    request(routes.status, {
      validate: (body) => body.status === 'ok' && body.execution === 'local'
        && Number.isFinite(Date.parse(body.timestamp)),
    });
    for (const sample of searches) {
      browse(sample);
      sleep(1.1);
    }
    // O checkout de uma única conta fica abaixo da janela de 10 req/s da API.
    checkout(data, 0, true);
  });
}
