# Evidências de desempenho da API de e-commerce

Em 8 de dezembro de 2026, o smoke passou com **74 de 74 checks**. Quatro endpoints violaram seus SLOs tanto no modelo fechado quanto no modelo aberto a 12 iterações por segundo. Nesses dois testes, houve **zero iterações perdidas, zero falhas de transporte e zero erros de script**.

| Endpoint | SLO | Fechado | Aberto a 12 iterações/s |
|---|---|---:|---:|
| `GET /products` | Média ≤ 400 ms | 604,78 ms | 724,24 ms |
| `GET /search/products` | Média ≤ 400 ms | 847,77 ms | 1.339,49 ms |
| `POST /orders` | Erros da aplicação ≤ 1% | 90,38% (94/104) | 95,41% (104/109) |
| `GET /orders` | Erros da aplicação ≤ 1% | 18,27% (19/104) | 33,94% (37/109) |

[Resumo fechado](../reports/closed/summary.json) · [Resumo aberto a 12/s](../reports/open-moderate/summary.json) · [Consolidação por endpoint e status](../reports/endpoint-results.json)

## Ambiente e contratos

- Windows 11 Pro, build 22631, x64. Intel Core i7-1255U, 12 processadores lógicos e 40 GiB de RAM.
- Node.js 24.15.0, npm 11.12.1, Express 4.22.3 e Grafana k6 1.8.3 para Windows amd64. Servidor e gerador compartilharam a máquina e a rede de loopback.
- API original em `http://127.0.0.1:3100`, executada com `PORT=3100 node src/server.js`. Revisão `2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119`. A inspeção da árvore confirmou que `src/`, `package.json` e os testes Jest coincidiam com o commit. O ajuste de metadados no lockfile já estava presente na cópia local.
- O Swagger UI respondeu HTTP 200 e a especificação servida declarou OpenAPI 3.0.3. As rotas e códigos de sucesso foram conferidos no README do professor, na especificação coletada e nos handlers. A especificação descreve `409` para conflito de estoque em `POST /orders`. O código também produz `503` por perfil e `400` com carrinho vazio. [Código das rotas](../src/app.js#L30) · [OpenAPI coletado](../reports/openapi.json) · [Log de inicialização](../reports/api.stdout.log) · [Repositório do professor](https://github.com/tiagotaq/ecommerce_performance_lab_api)

## Metodologia e configuração

As execuções usaram o mesmo processo local e ocorreram em sequência. A medição começou pelo smoke. Cada execução teve UUID e produto de compra próprios. O `setup()` autenticou o usuário inicial via `POST /auth/login`, preparou o estoque via `POST /products` e aguardou 1,1 s para sair da janela móvel da API. O `teardown()` consultou o saldo e removeu o produto. A aplicação mantém usuários e pedidos em memória até o reinício.

As quatro chamadas de catálogo ocorreram em todas as iterações de carga. Uma a cada cinco iterações elegíveis fez checkout. Uma a cada 11 fez cadastro sem compra quando o índice não era de checkout. O limite foi de 300 compras possíveis por execução com duas unidades por pedido. O modelo fechado aguardou de 0,25 a 0,7 s entre navegação e ação. O modelo aberto agendou inícios a uma taxa constante. O smoke percorreu as cinco entradas do JSON com pausas de 1,1 s entre consultas completas.

Os perfis de 26/s usaram os valores padrão. A execução adicional configurou `OPEN_RATE=12`, `OPEN_PRE_VUS=100` e `OPEN_MAX_VUS=140` e usou credenciais fornecidas pelo ambiente. O timeout foi de 10 s em todas as execuções. Os horários na tabela, em Brasília (UTC−03:00), correspondem à primeira e à última requisição concluídas da jornada. Iterações iniciadas antes do fim do agendamento puderam terminar durante o período de graça.

| Execução | Carga configurada | Agendamento | Horário local | Iterações completas | Requisições da jornada | Perdidas | Transporte | Script | Saída |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| Smoke | 1 VU, 1 iteração | 1 iteração | 15:36:18–15:36:24 | 1 | 33 | 0 | 0 | 0 | 0 |
| Fechado | 0 → 24 → 24 → 0 VUs | 12 s + 35 s + 12 s | 15:36:45–15:37:44 | 520 | 3.130 | 0 | 0 | 0 | 99 |
| Aberto 26/s | 26/s, 170–220 VUs | 45 s | 15:37:49–15:38:42 | 761 | 4.533 | 410 | 7 | 0 | 99 |
| Aberto 26/s, repetição | 26/s, 170–220 VUs | 45 s | 15:38:44–15:39:44 | 1.016 | 6.122 | 155 | 0 | 0 | 99 |
| Aberto 12/s | 12/s, 100–140 VUs | 45 s | 15:41:36–15:42:24 | 541 | 3.265 | 0 | 0 | 0 | 99 |

A duração usa `response.timings.duration` em milissegundos para as respostas HTTP da jornada, incluindo respostas de erro. A taxa da aplicação é a proporção de respostas HTTP com status inesperado ou falha no check de conteúdo entre respostas HTTP recebidas. Timeout e falha de conexão aparecem como status `0` no k6, são contabilizados em `transport_error_rate` e ficam fora dos dois denominadores de SLO. Exceções no código da jornada alimentam `script_errors`. Uma etapa sem os dados de uma resposta anterior informa `skipped_steps`. `dropped_iterations` mede iterações que o executor deixou de iniciar por falta de capacidade disponível. O threshold de perdas exige zero.

Os thresholds de endpoint nunca foram relaxados. Todos os perfis usaram média de até 400 ms e erro de aplicação de até 1%, com `phase:journey`. O smoke também exigiu amostras de todas as operações e 100% dos checks da jornada. `k6.log` registra os thresholds cruzados e `exit-code.txt` preserva o resultado do processo. [Implementação dos thresholds](../test/k6/config/thresholds.js) · [Referência do k6 para perdas](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/)

A suíte Jest original também foi executada. Vinte dos 21 testes passaram. O teste de criação de pedido esperava 201 e recebeu 503 do perfil de erros abruptos. [Log Jest](../reports/api-jest.log)

## Métricas de todos os endpoints medidos

Cada célula contém **média em ms / taxa de erros da aplicação**. Negrito destaca o valor acima do SLO. O status da API foi exercitado pelo smoke. O travessão sinaliza ausência de amostra.

| Endpoint | Smoke | Fechado | Aberto 26/s | Aberto 26/s, repetição | Aberto 12/s |
|---|---:|---:|---:|---:|---:|
| `GET /products` | 61,56 / 0,00% | **604,78** / 0,00% | **3.320,14** / 0,00% | **2.719,56** / 0,00% | **724,24** / 0,00% |
| `GET /search/products` | 60,24 / 0,00% | **847,77** / 0,00% | **3.277,19** / 0,00% | **2.935,00** / 0,00% | **1.339,49** / 0,00% |
| `POST /orders` | 53,30 / 0,00% | 95,95 / **90,38%** | **1.653,05** / **83,56%** | **1.524,49** / **86,27%** | 82,05 / **95,41%** |
| `GET /orders` | 61,75 / 0,00% | 89,89 / **18,27%** | **1.164,79** / **57,53%** | **1.156,14** / **51,47%** | 73,94 / **33,94%** |
| `GET /status` | 1,63 / 0,00% | — | — | — | — |
| `POST /auth/register` | 50,47 / 0,00% | 256,14 / 0,00% | **3.272,55** / 0,00% | **2.568,71** / 0,00% | 85,07 / 0,00% |
| `POST /auth/login` | 51,41 / 0,00% | 167,52 / 0,00% | **2.258,15** / 0,00% | **1.670,00** / 0,00% | 73,13 / 0,00% |
| `GET /auth/me` | 1,99 / 0,00% | 52,78 / 0,00% | **908,29** / 0,00% | **570,92** / 0,00% | 16,79 / 0,00% |
| `GET /products/:id` | 0,83 / 0,00% | 43,10 / 0,00% | **1.077,22** / 0,00% | **436,72** / 0,00% | 12,60 / 0,00% |
| `GET /products/:id/stock` | 1,11 / 0,00% | 35,83 / 0,00% | **1.009,81** / 0,00% | **493,88** / 0,00% | 16,71 / 0,00% |
| `GET /cart` | 1,55 / 0,00% | 34,18 / 0,00% | **753,20** / 0,00% | **629,70** / 0,00% | 8,96 / 0,00% |
| `POST /cart/items` | 3,26 / 0,00% | 46,34 / 0,00% | **966,90** / 0,00% | **790,10** / 0,00% | 13,87 / 0,00% |
| `PATCH /cart/items/:productId` | 3,53 / 0,00% | 29,73 / 0,00% | **894,84** / 0,00% | **770,80** / 0,00% | 17,16 / 0,00% |
| `DELETE /cart` | 1,51 / 0,00% | 17,50 / 0,00% | **607,49** / 0,00% | **494,51** / 0,00% | 10,74 / 0,00% |
| `GET /orders/:id` | 2,21 / 0,00% | 20,12 / 0,00% | **1.007,59** / 0,00% | **737,13** / 0,00% | 4,09 / 0,00% |

| Carga | `GET /products` amostras / p95 | `GET /search/products` amostras / p95 | `POST /orders` 503/respostas | `GET /orders` 503/respostas |
|---|---:|---:|---:|---:|
| Fechado | 520 / 975,19 ms | 520 / 2.094,26 ms | 94/104 | 19/104 |
| Aberto 26/s | 761 / 5.878,39 ms | 761 / 6.088,37 ms | 122/146 | 84/146 |
| Aberto 26/s, repetição | 1016 / 4.771,28 ms | 1016 / 5.007,43 ms | 176/204 | 105/204 |
| Aberto 12/s | 541 / 997,14 ms | 541 / 2.091,36 ms | 104/109 | 37/109 |

O JSON consolidado cruza o resumo de cada execução com os pontos brutos, incluindo distribuição de status, tamanho da amostra, média, p95, taxas, VUs e dados ignorados por dependência. A tag `dataset` confirma chamadas de listagem e busca para os cinco dados no smoke e nas cargas. [Consolidação](../reports/endpoint-results.json) · [Código da consolidação](../test/k6/utils/analyze.cjs)

## Diagnóstico das violações

- **`GET /products`** aplicou o perfil de latência gradual. A API programa 50, 200, 800 ou 2.500 ms conforme a faixa de requisições que chegaram no último segundo. Todas as respostas medidas desta rota tiveram HTTP 200. A média passou de 61,56 ms no smoke para 604,78 ms no fechado e 724,24 ms no aberto a 12/s. [Handler](../src/app.js#L39) · [Perfis](../src/utils/performance.js#L3)
- **`GET /search/products`** aplicou o perfil de latência abrupta. Acima de 60 requisições na janela, o atraso programado sobe de 50 para 2.000 ms. Todas as respostas medidas tiveram HTTP 200. O p95 ficou em 2.094,26 ms no fechado e 2.091,36 ms no aberto a 12/s. [Handler](../src/app.js#L45) · [Perfis](../src/utils/performance.js#L3)
- **`POST /orders`** aplicou o perfil de erros abruptos. Acima de 10 requisições na janela, a probabilidade programada de 503 é 90% por chamada. O código aplica o perfil antes de validar e consumir o carrinho. Todas as falhas HTTP medidas nesta rota foram 503. A adição e atualização de carrinho retornaram os status e conteúdos esperados em todas as suas chamadas. [Handler](../src/app.js#L51) · [Perfis](../src/utils/performance.js#L3)
- **`GET /orders`** aplicou o perfil de erros graduais. Acima de 30, 60 e 100 requisições na janela, as probabilidades programadas são 15%, 30% e 80%, respectivamente. Todas as falhas HTTP medidas na rota foram 503. O log completo do servidor, preservado localmente, tem 496 ocorrências na linha da criação e 245 na da listagem. Esses totais coincidem com os 503 das quatro cargas no JSON consolidado. [Handler](../src/app.js#L52) · [Trechos dos erros da API](../reports/api-errors-excerpt.log) · [Consolidação](../reports/endpoint-results.json)

O contador da API considera todas as chegadas HTTP no segundo anterior. As faixas são observadas pela aplicação a cada acesso. Elas podem mudar dentro de uma execução, e a taxa de iterações do k6 não mede diretamente essa janela. [Contador de chegadas](../src/services/requestRateMonitor.js)

As duas execuções a 26/s atingiram o limite de 220 VUs e perderam 410 e 155 iterações. Na primeira, houve sete timeouts de `POST /auth/register`, registrados separadamente, com status `0`. Nas duas, outros endpoints também superaram 400 ms. Essa condição mostra saturação no experimento local. A comparação entre o fechado e o aberto a 12/s confirma as quatro violações sem perda de iterações ou de transporte. O experimento não mediu CPU por processo, filas internas, nem capacidade de um ambiente de produção. [Log aberto a 26/s](../reports/open/k6.log) · [Repetição](../reports/open-repeat/k6.log) · [Aberto a 12/s](../reports/open-moderate/k6.log)

## Controle de contas, carrinhos e estoque

| Execução | Produto reservado | Estoque inicial → final | Pedidos HTTP 201 |
|---|---:|---:|---:|
| Smoke | 5001 | 4 → 2 | 1 |
| Fechado | 5002 | 602 → 582 | 10 |
| Aberto 26/s | 5003 | 602 → 554 | 24 |
| Aberto 26/s, repetição | 5004 | 602 → 546 | 28 |
| Aberto 12/s | 5005 | 602 → 592 | 5 |

Em cada execução a redução do estoque foi igual ao dobro dos pedidos confirmados. As cargas não apresentaram `409` de estoque nem de cadastro. O smoke confirmou o pedido `2` da conta `101` com produto `5001` e verificou o carrinho vazio após a compra. O JWT da conta acompanhou as chamadas protegidas e o ID do pedido retornado foi usado em `GET /orders/2`. Os logs registram a remoção de todos os cinco produtos reservados. [Smoke](../reports/smoke/k6.log) · [Consolidação de códigos HTTP](../reports/endpoint-results.json)

## Exemplos de requisições válidas

Os comandos ilustram os contratos exercitados. Para reproduzir o exemplo de compra, use Bash, `curl`, `jq` e a API local isolada. A sequência cria um produto de teste e um e-mail novo. Os resultados medidos estão nos artefatos acima.

```bash
BASE=http://127.0.0.1:3000
curl -fsS "$BASE/products?category=1&minPrice=40&maxPrice=4000&page=1&limit=5"
curl -fsS "$BASE/search/products?q=Notebook&category=1&minPrice=40&maxPrice=4000&page=1&limit=5"

ADMIN=$(curl -fsS "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"admin@ecommerce.local","password":"123456"}' | jq -er .token)

PRODUCT_ID=$(curl -fsS "$BASE/products" -H "Authorization: Bearer $ADMIN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Produto para exemplo de compra","categoryId":1,"price":12.5,"stock":4}' | jq -er .id)

EMAIL="exemplo.$(node -p 'require("node:crypto").randomUUID()')@example.test"
curl -fsS "$BASE/auth/register" -H 'Content-Type: application/json' \
  -d "{\"name\":\"Comprador de exemplo\",\"email\":\"$EMAIL\",\"password\":\"somente-lab!\"}"

TOKEN=$(curl -fsS "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"somente-lab!\"}" | jq -er .token)

curl -fsS "$BASE/auth/me" -H "Authorization: Bearer $TOKEN"
curl -fsS "$BASE/cart/items" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "{\"productId\":$PRODUCT_ID,\"quantity\":1}"
curl -fsS -X PATCH "$BASE/cart/items/$PRODUCT_ID" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"quantity":2}'

sleep 1.1
ORDER_ID=$(curl -fsS -X POST "$BASE/orders" -H "Authorization: Bearer $TOKEN" | jq -er .id)
curl -fsS "$BASE/orders/$ORDER_ID" -H "Authorization: Bearer $TOKEN"
curl -fsS "$BASE/orders?status=PENDING" -H "Authorization: Bearer $TOKEN"
curl -fsS "$BASE/products/$PRODUCT_ID/stock"
curl -fsS -X DELETE "$BASE/products/$PRODUCT_ID" -H "Authorization: Bearer $ADMIN"
```

## Trechos que sustentam a medição

Os thresholds usam a tag estável do endpoint junto da fase da jornada.

```javascript
const selector = `{endpoint:${route.id},phase:journey}`;
thresholds[`endpoint_duration${selector}`] = ['avg<=400'];
thresholds[`app_error_rate${selector}`] = ['rate<=0.01'];
```

A instrumentação registra o transporte antes de avaliar o SLO da aplicação.

```javascript
const transportError = response.status === 0;
transportErrorRate.add(transportError, tags);
// Após emitir o check de status:
if (transportError) return { ok: false };
endpointDuration.add(response.timings.duration, tags);
```

O estoque reservado tem margem de duas unidades. O identificador de cada conta combina a execução com a iteração.

```javascript
const stock = (checkoutLimit + 1) * checkoutQuantity;
// Em newUser:
email: `k6.${runId}.${iteration}@example.test`,
```

[Thresholds](../test/k6/config/thresholds.js) · [Instrumentação](../test/k6/utils/http.js) · [Preparação](../test/k6/main.js) · [Gerador de dados](../test/k6/utils/generators.js)

## Conclusão

A baixa demanda permitiu concluir uma compra e validar os contratos da jornada. Sob carga, as listas e buscas excederam a média de 400 ms e as duas operações de pedidos excederam 1% de erros. A repetição aberta a 12/s e a execução fechada confirmaram esses quatro resultados sem falhas de transporte ou perda de iterações. As execuções de maior demanda são evidência adicional do comportamento observado até o limite de VUs do experimento.

O [README](../README.md) traz os comandos de reprodução, a matriz dos 13 requisitos, o dashboard HTML da carga fechada e os resumos e logs versionados. As métricas brutas e os demais dashboards ficam disponíveis na máquina de execução. O Docker Compose passou na validação de configuração e as tags das imagens foram confirmadas no registro público. A execução em contêiner ficou pendente porque o daemon Docker estava indisponível no ambiente.
