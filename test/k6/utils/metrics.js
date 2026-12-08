import { Counter, Rate, Trend } from 'k6/metrics';

export const endpointDuration = new Trend('endpoint_duration', true);
export const appErrorRate = new Rate('app_error_rate');
export const transportErrorRate = new Rate('transport_error_rate');
export const endpointAttempts = new Counter('endpoint_attempts');
export const scriptErrors = new Counter('script_errors');
export const skippedSteps = new Counter('skipped_steps');

export function skipped(route, reason) {
  skippedSteps.add(1, { endpoint: route.id, reason });
}
