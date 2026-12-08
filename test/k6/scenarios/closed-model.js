import { sleep } from 'k6';
import { config } from '../config/environment.js';
import { observeJourney, runLoadJourney } from './journeys.js';

function thinkTime() {
  const { thinkMin, thinkMax } = config.closed;
  sleep(thinkMin + Math.random() * (thinkMax - thinkMin));
}

export function closedRun(data) {
  observeJourney(() => runLoadJourney(data, thinkTime));
}
