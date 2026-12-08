import { observeJourney, runLoadJourney } from './journeys.js';

export function openRun(data) {
  observeJourney(() => runLoadJourney(data));
}
