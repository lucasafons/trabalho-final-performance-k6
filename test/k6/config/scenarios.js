import { config } from './environment.js';

export function scenariosFor(profile) {
  switch (profile) {
    case 'smoke':
      return {
        smoke: { executor: 'per-vu-iterations', exec: 'smokeRun', vus: 1, iterations: 1, maxDuration: '60s' },
      };
    case 'closed':
      return {
        closed: {
          executor: 'ramping-vus',
          exec: 'closedRun',
          startVUs: 0,
          stages: [
            { duration: config.closed.up, target: config.closed.vus },
            { duration: config.closed.hold, target: config.closed.vus },
            { duration: config.closed.down, target: 0 },
          ],
          gracefulRampDown: '30s',
          gracefulStop: '30s',
        },
      };
    case 'open':
      return {
        open: {
          executor: 'constant-arrival-rate',
          exec: 'openRun',
          rate: config.open.rate,
          timeUnit: '1s',
          duration: config.open.duration,
          preAllocatedVUs: config.open.preAllocatedVUs,
          maxVUs: config.open.maxVUs,
          gracefulStop: '30s',
        },
      };
  }
}
