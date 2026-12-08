const { createReadStream, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createInterface } = require('node:readline');
const { createGunzip } = require('node:zlib');

async function analyze(directory) {
  const summary = JSON.parse(readFileSync(join(directory, 'summary.json'), 'utf8')).metrics;
  const stream = createReadStream(join(directory, 'metrics.ndjson.gz'));
  const gunzip = createGunzip();
  stream.on('error', (error) => gunzip.destroy(error));
  const lines = createInterface({ input: stream.pipe(gunzip) });
  const byEndpoint = new Map();
  const skipped = new Map();
  const requestsByPhase = {};
  const dataset = {};
  let firstRequest;
  let lastRequest;

  for await (const line of lines) {
    if (!line) continue;
    const point = JSON.parse(line);
    if (point.type !== 'Point') continue;
    const { value, tags = {}, time } = point.data;

    if (point.metric === 'skipped_steps' && value > 0) {
      const key = `${tags.endpoint}: ${tags.reason}`;
      skipped.set(key, (skipped.get(key) ?? 0) + value);
    }
    if (point.metric === 'http_reqs') {
      requestsByPhase[tags.phase] = (requestsByPhase[tags.phase] ?? 0) + value;
    }
    if (tags.phase !== 'journey' || !tags.endpoint) continue;
    if (!byEndpoint.has(tags.endpoint)) {
      byEndpoint.set(tags.endpoint, {
        methodAndPath: tags.name,
        requests: 0,
        statuses: {},
        responses: 0,
        appErrors: 0,
        transportErrors: 0,
      });
    }
    const record = byEndpoint.get(tags.endpoint);
    if (point.metric === 'http_reqs') {
      record.requests += value;
      record.statuses[tags.status] = (record.statuses[tags.status] ?? 0) + value;
      if (tags.dataset) dataset[tags.dataset] = (dataset[tags.dataset] ?? 0) + value;
      if (firstRequest === undefined || time < firstRequest) firstRequest = time;
      if (lastRequest === undefined || time > lastRequest) lastRequest = time;
    } else if (point.metric === 'app_error_rate') {
      record.responses++;
      record.appErrors += value;
    } else if (point.metric === 'transport_error_rate') {
      record.transportErrors += value;
    }
  }

  const endpoints = {};
  for (const [name, record] of [...byEndpoint].sort(([left], [right]) => left.localeCompare(right))) {
    const selector = `{endpoint:${name},phase:journey}`;
    const latency = summary[`endpoint_duration${selector}`];
    const errors = summary[`app_error_rate${selector}`];
    const appErrorRate = record.responses ? record.appErrors / record.responses : null;
    if (record.responses !== (latency?.count ?? 0)
      || (appErrorRate !== null && Math.abs(appErrorRate - errors.value) > 1e-12)
      || record.requests !== record.responses + record.transportErrors) {
      throw new Error(`Métricas JSON/NDJSON divergentes para ${name} em ${directory}`);
    }

    endpoints[name] = {
      ...record,
      appErrorRate,
      avgMs: latency?.avg ?? null,
      p95Ms: latency?.['p(95)'] ?? null,
      latencySlo: record.responses ? latency.avg <= 400 : null,
      errorSlo: record.responses ? appErrorRate <= 0.01 : null,
    };
  }

  return {
    directory,
    firstRequest,
    lastRequest,
    requestsByPhase,
    iterations: summary.iterations?.count ?? 0,
    droppedIterations: summary.dropped_iterations?.count ?? 0,
    scriptErrors: summary.script_errors?.count ?? 0,
    transportErrors: summary['transport_error_rate{phase:journey}']?.passes ?? 0,
    checksPassed: summary.checks?.passes ?? 0,
    checksFailed: summary.checks?.fails ?? 0,
    maxVUs: summary.vus?.max,
    dataset,
    skipped: Object.fromEntries(skipped),
    endpoints,
  };
}

async function main(directories) {
  if (!directories.length) {
    throw new Error('Uso: node test/k6/utils/analyze.cjs reports/smoke [reports/closed ...]');
  }
  const runs = [];
  for (const directory of directories) runs.push(await analyze(directory));
  console.log(JSON.stringify(runs, null, 2));
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
