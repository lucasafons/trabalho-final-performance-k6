import { routes } from './endpoints.js';

export function thresholdsFor(profile) {
  const thresholds = {
    'script_errors': ['count==0'],
    'transport_error_rate{phase:journey}': ['rate==0'],
    'dropped_iterations': ['count==0'],
  };

  for (const route of Object.values(routes)) {
    const selector = `{endpoint:${route.id},phase:journey}`;
    thresholds[`endpoint_duration${selector}`] = ['avg<=400'];
    thresholds[`app_error_rate${selector}`] = ['rate<=0.01'];
    if (profile === 'smoke') {
      thresholds[`endpoint_attempts${selector}`] = ['count>0'];
    }
  }

  if (profile === 'smoke') {
    thresholds['checks{phase:journey}'] = ['rate==1'];
    thresholds['skipped_steps'] = ['count==0'];
  }
  return thresholds;
}
