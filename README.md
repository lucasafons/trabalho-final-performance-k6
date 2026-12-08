# E-commerce Performance Lab | Grafana k6

Trabalho de pós-graduação com a API didática do professor e uma suíte JavaScript em [test/k6](test/k6). A API é Express, mantém os dados em memória e repõe a carga inicial a cada reinício. A revisão executada foi `2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119`. Os perfis de atraso e falha do servidor fazem parte da medição. [Repositório do professor](https://github.com/tiagotaq/ecommerce_performance_lab_api)

O [documento de evidências](docs/performance-analysis.md) reúne medições por endpoint, exemplos de chamadas e a interpretação dos SLOs.

## Instalação e execução local

Use Node.js 18 ou superior com npm e o Grafana k6. As evidências foram geradas com Node.js 24.15.0 e k6 1.8.3. Instale o k6 ou coloque o binário portátil em `PATH`. [Instalação oficial do k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) · [Release 1.8.3](https://github.com/grafana/k6/releases/tag/v1.8.3)

Abra dois terminais na pasta do projeto entregue, onde estão `package.json` e `docker-compose.yml`. O repositório do professor contém a API base e os testes Jest. Use o projeto entregue para acessar também a suíte k6.

No primeiro terminal, instale as dependências e inicie a API.

```bash
npm ci
npm start
```

A URL padrão é `http://127.0.0.1:3000`. O Swagger UI fica em [http://localhost:3000/api-docs](http://localhost:3000/api-docs) e a especificação em [http://localhost:3000/api-docs/openapi.json](http://localhost:3000/api-docs/openapi.json). O servidor aceita `PORT` e `JWT_SECRET`. O usuário inicial é `admin@ecommerce.local` com senha `123456`. O Swagger usa **Authorize** para enviar o JWT nas rotas protegidas.

No segundo terminal, execute o smoke e confira o código de saída antes de iniciar a carga. Rode um perfil por vez. Alterações nos usuários e pedidos ficam em memória até o reinício. Aponte a suíte para uma instância dedicada da API.

### Bash

```bash
export BASE_URL=http://127.0.0.1:3000

run_k6() {
  local profile="$1" dir="reports/local-${2:-$1}" code=0
  mkdir -p "$dir"
  PROFILE="$profile" K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PORT=-1 \
    K6_WEB_DASHBOARD_PERIOD=1s K6_WEB_DASHBOARD_EXPORT="$dir/dashboard.html" \
    k6 run --no-color --out "json=$dir/metrics.ndjson.gz" \
    --summary-export "$dir/summary.json" test/k6/main.js > "$dir/k6.log" 2>&1 || code=$?
  printf '%s\n' "$code" > "$dir/exit-code.txt"
  cat "$dir/k6.log"
  return "$code"
}

run_k6 smoke
# Após smoke retornar 0, execute cada linha separadamente.
run_k6 closed
run_k6 open
run_k6 open open-repeat
OPEN_RATE=12 OPEN_PRE_VUS=100 OPEN_MAX_VUS=140 run_k6 open open-moderate
```

### PowerShell

```powershell
$env:BASE_URL = 'http://127.0.0.1:3000'
$env:K6_WEB_DASHBOARD = 'true'
$env:K6_WEB_DASHBOARD_PORT = '-1'
$env:K6_WEB_DASHBOARD_PERIOD = '1s'

function Invoke-LabK6([string]$Profile, [string]$Name = $Profile) {
  $env:PROFILE = $Profile
  $dir = "reports/local-$Name"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $env:K6_WEB_DASHBOARD_EXPORT = "$dir/dashboard.html"
  k6 run --no-color --out "json=$dir/metrics.ndjson.gz" `
    --summary-export "$dir/summary.json" test/k6/main.js 2>&1 |
    Tee-Object -FilePath "$dir/k6.log"
  $LASTEXITCODE | Set-Content -Encoding ascii "$dir/exit-code.txt"
}

Invoke-LabK6 smoke
Get-Content reports/local-smoke/exit-code.txt
# Após smoke retornar 0, execute cada linha separadamente.
Invoke-LabK6 closed
Invoke-LabK6 open
Invoke-LabK6 open open-repeat
$env:OPEN_RATE = '12'
$env:OPEN_PRE_VUS = '100'
$env:OPEN_MAX_VUS = '140'
Invoke-LabK6 open open-moderate
```

O código `0` indica que os thresholds da execução passaram. O `99` indica que ao menos um threshold falhou e os arquivos continuam disponíveis. Consulte as linhas `THRESHOLDS` do log e compare o SLO de cada endpoint com os indicadores de transporte, script e perda de iterações. Para outros códigos, examine o log antes de usar os resultados. Mantenha os limites na repetição.

## Docker Compose

Requer Docker Engine com contêineres Linux e o plugin Docker Compose. A API instala as dependências do lockfile, monta `src/` para leitura e usa `npm start`. A sondagem de saúde verifica a porta TCP e fica fora do contador HTTP da API. O k6 grava no diretório `reports/` do host. Rode os perfis separadamente.

```bash
docker compose --profile test config --quiet
docker compose up -d --wait api
docker compose run --rm -e PROFILE=smoke k6
# Após smoke retornar 0, execute cada linha separadamente.
docker compose run --rm -e PROFILE=closed k6
docker compose run --rm -e PROFILE=open k6
docker compose run --rm -e PROFILE=open -e REPORT_NAME=open-repeat k6
docker compose run --rm -e PROFILE=open -e REPORT_NAME=open-moderate -e OPEN_RATE=12 -e OPEN_PRE_VUS=100 -e OPEN_MAX_VUS=140 k6
docker compose logs --no-color api > reports/compose-api.log
docker compose down
```

Os relatórios ficam em `reports/compose-<perfil>/` ou `reports/compose-<REPORT_NAME>/`. Passe ajustes com `-e`, por exemplo `-e OPEN_RATE=12`. Use `API_PORT` para alterar a porta publicada no host. O contêiner do k6 acessa `http://api:3000`. Em Linux, defina `K6_UID` e `K6_GID` com seu UID e GID se quiser que os arquivos sejam gravados em seu nome. O ambiente das evidências executou a suíte pela CLI. O Compose foi validado com `config`.

## Configuração da carga

| Variável | Valor padrão | Uso |
|---|---|---|
| `PROFILE` | `smoke` | Seleciona `smoke`, `closed` ou `open`. |
| `BASE_URL` | `http://127.0.0.1:3000` | Origem da API pela CLI. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@ecommerce.local`, `123456` | Autenticação de preparação e remoção do produto de teste. |
| `USER_PASSWORD` | `lab-user-2026!` | Senha das contas geradas, com pelo menos seis caracteres. |
| `HTTP_TIMEOUT` | `10s` | Limite por requisição. |
| `CLOSED_VUS` | `24` | VUs no patamar do modelo fechado. |
| `CLOSED_UP`, `CLOSED_HOLD`, `CLOSED_DOWN` | `12s`, `35s`, `12s` | Duração das três etapas terminando em zero VUs. |
| `THINK_MIN`, `THINK_MAX` | `0.25`, `0.7` | Intervalo do think time em segundos. |
| `OPEN_RATE`, `OPEN_DURATION` | `26`, `45s` | Inícios de iteração por segundo e duração do agendamento. |
| `OPEN_PRE_VUS`, `OPEN_MAX_VUS` | `170`, `220` | VUs pré-alocados e limite de VUs no modelo aberto. |
| `CHECKOUT_EVERY`, `MAX_CHECKOUTS` | `5`, `300` | Seleciona um checkout a cada cinco índices de iteração, do índice zero até o limite. O smoke tem um checkout. |
| `SIGNUP_EVERY` | `11` | Seleciona cadastros sem compra a cada 11 índices elegíveis, com prioridade para checkout. |

As durações aceitam unidades como `500ms`, `12s` e `1m`. VUs simultâneos e chegadas de iterações descrevem demanda de usuários. O número de requisições HTTP por iteração depende da jornada. O catálogo é visitado em todas as iterações de carga.

## Jornadas e contratos

- O smoke percorre os cinco registros do JSON, consulta o status e verifica uma compra completa, incluindo a redução de estoque e o carrinho vazio após o pedido.
- Cada iteração de carga lista e busca produtos. Usa o ID retornado em uma consulta de detalhe e estoque. Os filtros do dataset operam sobre os produtos iniciais.
- A jornada de cadastro cria um e-mail único, faz login e confere a identidade em `GET /auth/me`. O JWT da conta segue nas chamadas de carrinho e pedidos.
- Cada checkout tem conta, JWT e carrinho próprios. A jornada adiciona uma unidade, altera a quantidade para duas e envia `POST /orders` com Bearer. A lista de pedidos roda após a tentativa e o detalhe usa o ID de um pedido confirmado. O carrinho é esvaziado quando a compra fica sem confirmação.
- O `setup()` cria um produto para a execução pela rota protegida `POST /products`. A reserva de estoque cobre todos os slots de compra configurados, mais duas unidades. O `teardown()` registra o saldo e remove o produto de teste. Dados de catálogo da carga inicial ficam disponíveis para as consultas públicas.

A tag `endpoint` representa operação e método, por exemplo `orders.create` e `orders.list` para as duas operações em `/orders`. A tag `name` usa a rota parametrizada, inclusive em pedidos com IDs diferentes. Os thresholds de endpoint usam `phase:journey`, mantendo as chamadas de preparação e remoção fora dos denominadores. Para carga, um endpoint sem amostras deve ser lido como não observado. O smoke exige amostras de todas as operações da jornada.

## Matriz de rastreabilidade dos 13 requisitos

| Nº | Requisito e implementação | Execução e evidência |
|---:|---|---|
| 1 | Ramp-up e ramp-down em `scenariosFor()`, com `0 → CLOSED_VUS → 0` e duração declarada em cada `stage`. [scenarios.js](test/k6/config/scenarios.js) | Executado em `closed`. O log registra o executor, a duração de 59 s e a evolução dos VUs. [Log](reports/closed/k6.log) |
| 2 | Think time em `thinkTime()`, com `sleep()` entre a navegação e a próxima ação da iteração fechada. [closed-model.js](test/k6/scenarios/closed-model.js) · [journeys.js](test/k6/scenarios/journeys.js) | Caminho executado em `closed`. O intervalo de 0,25 a 0,7 s vem do código e da configuração. [Resumo](reports/closed/summary.json) |
| 3 | `request()` verifica status e conteúdo. Os serviços checam paginação, filtros, identidade, itens, quantidade e valor total. [http.js](test/k6/utils/http.js) · [services](test/k6/services) | Executado nos três perfis. O smoke registrou 74 checks válidos. [Log](reports/smoke/k6.log) |
| 4 | `thresholdsFor()` aplica `avg<=400` e `rate<=0.01` para cada tag de endpoint da jornada. [thresholds.js](test/k6/config/thresholds.js) | Executado. O smoke ficou nos limites e as cargas registraram violações específicas. [Evidências](docs/performance-analysis.md) |
| 5 | `newUser()` combina UUID da execução e `iterationInTest` em um e-mail único. `registerAndLogin()` valida o e-mail retornado. [generators.js](test/k6/utils/generators.js) · [auth.js](test/k6/services/auth.js) | Executado no smoke e sob concorrência. Contagens de cadastro e códigos HTTP conferidos na saída bruta. [Resultados](reports/endpoint-results.json) |
| 6 | `checkout()` usa o JWT retornado no login. `browse()` reutiliza o ID do catálogo e a compra reaproveita os IDs do produto e do pedido. [journeys.js](test/k6/scenarios/journeys.js) | Executado no smoke e nas cargas. O log de smoke registra o pedido confirmado e os checks de propriedade. [Log](reports/smoke/k6.log) |
| 7 | `config` lê e valida URL, credenciais e intensidade por `__ENV`. [environment.js](test/k6/config/environment.js) | A CLI executou com `BASE_URL` na porta 3100, alternância de `PROFILE` e valores de carga e credenciais fornecidos por ambiente no aberto a 12/s. [Evidências](docs/performance-analysis.md) |
| 8 | `SharedArray` carrega `searches.json` no init. O smoke percorre o conjunto e a carga seleciona por módulo da iteração. [searches.js](test/k6/data/searches.js) · [searches.json](test/k6/data/searches.json) | Executado. A saída bruta registra a tag `dataset` para as cinco consultas nas listas e buscas. [Resultados](reports/endpoint-results.json) |
| 9 | `setup()` obtém JWT de preparação, cria o produto com estoque reservado e devolve dados às jornadas. [main.js](test/k6/main.js) | Executado nos três perfis. Os logs registram UUID, ID e saldo inicial e final. [Log de smoke](reports/smoke/k6.log) · [Log aberto](reports/open/k6.log) |
| 10 | `endpoint_duration` é `Trend`. `app_error_rate` e `transport_error_rate` são `Rate`. `endpoint_attempts`, `script_errors` e `skipped_steps` são `Counter`. [metrics.js](test/k6/utils/metrics.js) | As classes e seus valores aparecem no resumo e nos pontos brutos. [Resumo aberto](reports/open/summary.json) |
| 11 | `closedRun()` é agendado por `ramping-vus`. Cada VU aguarda sua iteração antes de começar a próxima. [scenarios.js](test/k6/config/scenarios.js) · [closed-model.js](test/k6/scenarios/closed-model.js) | Executado em subida, patamar e descida. [Dashboard fechado](reports/closed/dashboard.html) |
| 12 | `openRun()` usa `constant-arrival-rate`, `timeUnit: '1s'` e controle de `dropped_iterations`. [scenarios.js](test/k6/config/scenarios.js) · [open-model.js](test/k6/scenarios/open-model.js) | Executado duas vezes a 26 iterações/s e uma vez a 12 iterações/s por 45 s. Os resumos registram 410, 155 e zero perdas. [Carga aberta](reports/open/summary.json) · [Repetição](reports/open-repeat/summary.json) · [Aberto a 12/s](reports/open-moderate/summary.json) |
| 13 | `main.js` integra configurações, dados, serviços por domínio, cenários e utilitários. [test/k6](test/k6) | Os três perfis executaram pelo mesmo ponto de entrada com os módulos locais. [Logs e resultados](reports) |

## Artefatos e inspeção

O [dashboard HTML da carga fechada](reports/closed/dashboard.html) é o arquivo da entrega. As métricas brutas em `metrics.ndjson.gz`, os demais dashboards e o log completo de erros da API ficam na máquina da execução. Os comandos de execução geram os dashboards e as métricas brutas em cada pasta de saída.

| Execução | Resumo | Log e código |
|---|---|---|
| Smoke | [JSON](reports/smoke/summary.json) | [Log](reports/smoke/k6.log) · [Código](reports/smoke/exit-code.txt) |
| Fechado | [JSON](reports/closed/summary.json) | [Log](reports/closed/k6.log) · [Código](reports/closed/exit-code.txt) |
| Aberto | [JSON](reports/open/summary.json) | [Log](reports/open/k6.log) · [Código](reports/open/exit-code.txt) |
| Aberto repetido | [JSON](reports/open-repeat/summary.json) | [Log](reports/open-repeat/k6.log) · [Código](reports/open-repeat/exit-code.txt) |
| Aberto a 12/s | [JSON](reports/open-moderate/summary.json) | [Log](reports/open-moderate/k6.log) · [Código](reports/open-moderate/exit-code.txt) |

O [JSON consolidado da entrega](reports/endpoint-results.json) cruza os códigos HTTP, erros e contagens do NDJSON com o resumo de cada perfil. Após reproduzir as rodadas pela CLI, use os diretórios gerados para fazer a mesma conferência.

```bash
node test/k6/utils/analyze.cjs reports/local-smoke reports/local-closed reports/local-open reports/local-open-repeat reports/local-open-moderate
```

O dashboard é gerado por `K6_WEB_DASHBOARD` e `K6_WEB_DASHBOARD_EXPORT`. Abra o HTML localmente no navegador. O período de 1 s permite gráficos mesmo no smoke, e `K6_WEB_DASHBOARD_PORT=-1` desativa o servidor de visualização durante a coleta. [Trechos dos erros da API](reports/api-errors-excerpt.log) · [OpenAPI coletado](reports/openapi.json) · [Dashboard oficial do k6](https://grafana.com/docs/k6/latest/results-output/web-dashboard/) · [Saída JSON do k6](https://grafana.com/docs/k6/latest/results-output/real-time/json/)

A API também fornece a suíte Jest em `npm test`. Na execução registrada, 20 testes passaram e o teste de criação de pedido recebeu HTTP 503 onde esperava 201. [Log Jest](reports/api-jest.log)
