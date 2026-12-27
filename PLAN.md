# AgentCraft v2 — план рефакторинга (Этап 4 → 5 → 6)

Статус: **согласовано пользователем** (включая правки после ревью плана). Документ
самодостаточен: исполнитель может работать по нему в чистой сессии, не имея истории
обсуждения. Решения из §3 не пересматриваются.

Рабочая ветка: `refactor/v2` (создана от `master`).

---

## 1. Цель и границы

AgentCraft — платформенно-независимый репозиторий определений AI-агентов: контракты агентов,
библиотека Skills, модель Quality Gates, модель Workflows, методологические интеграции и
платформенные реализации. AgentCraft **не** запускает агентов и **не** управляет процессами.

Итерация 1 (этот план) закладывает **фундамент**:

- новая структура репозитория: ядро / интеграции / платформы / документация / тесты;
- 7 контрактов агентов (включая новую роль `product-owner`);
- платформенная реализация Pi (frontmatter-слой) и сборка агентов в `setup.sh`;
- **модель** Skills (архитектура раскладки и назначения) — **сами skills не пишутся**;
- модель Quality Gates и модель Workflows (только описания, без сущностей);
- интеграция OpenSpec штатными механизмами OpenSpec (включая кастомную схему с `test-plan`);
- переписанные `setup.sh`, `install.sh`, тесты, валидатор, документация, позиционирование.

**AgentCraft НЕ делает:** agent runtime, запуск/управление агентами, оркестрацию, workflow
engine, scheduler, persistent state (state-файлы, статус-баннеры), телеметрию, task
management, управление GitHub Issues/PR, управление репозиториями, собственную замену Pi или
OpenSpec.

---

## 2. Baseline — старая версия проекта

Старая версия целиком доступна в `master`:

- коммит: `be312d1551afc3e70a7e310700534bba4a4b7c7e` (`master`, 2026-11-15, «1»), 56 файлов.
- посмотреть файл: `git show be312d1551afc3e70a7e310700534bba4a4b7c7e:agents/analyst.md`
- целиком в отдельный каталог:
  `git worktree add ../agentcraft-master be312d1551afc3e70a7e310700534bba4a4b7c7e`
- при необходимости удалить после: `git worktree remove ../agentcraft-master`

Что было в старой версии (полезно как источник контента, не как структура):

| Путь в master | Что это | Судьба в итерации 1 |
|---|---|---|
| `agents/*.md` | 6 Pi-агентов (роль + Pi-frontmatter в одном файле) | переписать в 7 контрактов + Pi-слой |
| `skills/*/` | 16 skills (Java/Spring + универсальные) | **не переносим**: источник для отдельной задачи «Skills review» |
| `docs/workflow.md` | 8-стадийный конвейер, state-файл, баннер | удалить |
| `docs/orchestrator.md` | инструкция по рантайм-оркестрации | удалить |
| `docs/telemetry.md` | телеметрия стадий через `subagent()` | удалить (требование к метрикам — D11) |
| `docs/findings.md` | протокол маршрутизации оркестратора | удалить (формат findings вернётся с QG) |
| `docs/quality-gates.md` | G1–G8, привязанные к стадиям | заменить на модель QG |
| `docs/openspec.md` | интеграция OpenSpec | переехать в `integrations/openspec/README.md` |
| `openspec/config.yaml` | конфиг OpenSpec с процессными правилами | очистить и перенести в интеграцию |
| `setup.sh` | установка/обновление с манифестом, `--update`, защитой симлинков | переписать под новые пути, сохранив механику |
| `tests/run.sh` | 53 регрессионных проверки `setup.sh` (проходили) | перенести применимые в `tests/setup/`, устаревшие заменить новыми |
| `templates/AGENTS.md` | навязывал целевой репозитории 8-стадийный процесс | заменить нейтральным шаблоном |

---

## 3. Зафиксированные решения

| # | Решение | Почему |
|---|---|---|
| D1 | **Ядро платформенно-независимо, платформенная адаптация — часть архитектуры.** `agents/<id>.md` — чистый контракт (без Pi-полей). Pi-адаптация — `platforms/pi/agents/<id>.md`, содержащий только Pi-frontmatter. `setup.sh` собирает установленного агента: Pi-frontmatter + body из ядра. **Pi — первая реализация.** Адаптация ядра к другой платформе = новый `platforms/<name>/` (свой frontmatter-слой + маппинг `access`) без изменения ядра и контрактов | один источник правды + отсутствие платформенных полей в ядре; сборка — детерминированная конкатенация, не генератор; вторая платформа не требует правки ядра |
| D2 | **Полномочия — абстрактное поле `access`**: `read-only` \| `write-docs` \| `write-code`. Платформа маппит его в свои инструменты | контракт агента не называет инструменты конкретной платформы |
| D3 | **7 ролей**: `analyst`, `architect`, `product-owner`, `qa-planner`, `developer`, `code-reviewer`, `qa-tester`. QA-планирование и QA-тестирование — разные агенты | строгие границы ответственности; `product-owner` — новая роль для продуктовой/рыночной работы (не только код) |
| D4 | **Имя `code-reviewer`** (не `reviewer`) и **`developer`** (не `dev-implementer`) | `reviewer` затеняет встроенного агента `pi-subagents`; имена не привязаны к номерам стадий |
| D5 | **Skills в итерации 1 не создаются и не переносятся.** Закладывается только архитектура: папка `skills/` с подпапками (в будущем — по стекам/темам, раскладка свободная), каждый skill — каталог с `SKILL.md` (Agent Skills spec), установка в `.pi/skills/` (Pi находит рекурсивно), назначение агенту — **только по имени** в `skills:` frontmatter при `inheritSkills: false`. 16 skills из master — исходник для отдельной задачи «Skills review» | каталог skills пересматривается отдельно; сейчас важно заложить архитектуру, а не контент |
| D6 | **`test-plan.md` — обязательный артефакт.** Создаётся `qa-planner` до реализации, утверждается пользователем, после утверждения неизменяем (изменение → повторное утверждение). Формат описан в контракте `qa-planner` (секция Outputs); в OpenSpec-проектах — артефакт кастомной схемы `agentcraft` (штатный механизм OpenSpec: `openspec schema fork` + артефакт `test-plan`, `tasks` требует `test-plan`) | требование пользователя: до реализации должно быть известно, что проверяется; используем стандартные механизмы OpenSpec, не изобретаем свои |
| D7 | **OpenSpec — опциональная интеграция**, отделена от ядра (`integrations/openspec/`). Ядро не ссылается на OpenSpec по имени. Интеграция использует штатные механизмы OpenSpec (config.yaml, кастомные схемы), не дублирует его функциональность | ядро не должно зависеть от инструмента; возможны другие методологии |
| D8 | **Формат хранения**: Markdown + плоский YAML-frontmatter (скаляры и списки). Никаких DSL, JSON-схем, генераторов, вложенных структур в frontmatter | простота; frontmatter `pi-subagents` парсится упрощённо |
| D9 | **Тесты без внешних зависимостей**: Node (встроенный `node --test` или автономный скрипт) + bash. Мини-парсер frontmatter пишем сами (плоское подмножество YAML) | репозиторий остаётся dependency-free |
| D10 | **Статусы Quality Gate**: `PASSED` / `FAILED` / `BLOCKED` / `NOT_APPLICABLE`; `NOT_APPLICABLE` — только если разрешён правилами конкретного QG; отсутствие проверки ≠ `PASSED`; обязательный QG нельзя пропустить или объявить пройденным без доказательств; исключение — только явное решение человека, зафиксированное в артефакте | §5.4 ТЗ |
| D11 | **Метрики и стоимость обязательны.** Платформенная реализация обязана предоставлять по каждому запуску агента: длительность, токены, стоимость в деньгах, число ходов, число вызовов инструментов, модель. Каждый workflow завершается отчётом со сводной таблицей «шаг → агент → модель → время → токены → стоимость → инструменты → ходы» и итогом. Ядро задаёт требование и формат отчёта; конкретные поля/API платформы — в `platforms/<name>/README.md` (у Pi — из результата запуска субагента) | требование пользователя: каждый прогон должен быть виден в деньгах и времени |
| D12 | **Позиционирование — «portable definitions of an AI agent team»** (не методология, не фреймворк, не платформа). Tagline: *«AgentCraft — portable definitions of an AI agent team: role contracts, skills, quality gates and workflows you install into a repository. Your agent platform runs them; AgentCraft defines how they behave.»* Три опоры: *Defined, not executed* · *Contracts over prompts* · *Portable core, pluggable platforms* | методология диктует единый процесс, которого в v2 нет, и исключает не-разработку; «framework/platform/orchestrator/pipeline» вводят в заблуждение (§5.7) |

### Отложено (НЕ в этой итерации)

- **любые skills**: перенос/пересмотр 16 существующих, создание новых (в т.ч. `test-planning`,
  продуктовых/маркетинговых) — отдельная задача «Skills review»;
- сущности Quality Gates (файлы `QG-*`, идентификаторы, чек-листы) — только модель;
- сценарии Workflows (файлы) — только модель; prompt-templates `agentcraft-*` для входа в workflow;
- роль `market-analyst`;
- `LICENSE`, CI (`.github/workflows/`);
- флаг `--stack` у `setup.sh`;
- prune при `--update` (удаление устаревших файлов старых установок) — вместо кода документируем
  ручную очистку в `platforms/pi/README.md`.

---

## 4. Целевая структура репозитория (итерация 1)

```
AgentCraft/
├── README.md                      # позиционирование (D12), компоненты, быстрый старт, границы
├── AGENTS.md                      # переписан: инструкции для работы над мета-репозиторием
├── PLAN.md                        # этот файл (после завершения — удалить или перенести в docs/decisions)
├── agents/                        # ЯДРО: контракты агентов (7)
│   ├── README.md                  # формат контракта, как добавить агента
│   ├── analyst.md
│   ├── architect.md
│   ├── product-owner.md
│   ├── qa-planner.md
│   ├── developer.md
│   ├── code-reviewer.md
│   └── qa-tester.md
├── skills/
│   └── README.md                  # МОДЕЛЬ Skills: раскладка (подпапки), формат, назначение по имени (файлов skills нет)
├── quality-gates/
│   └── README.md                  # МОДЕЛЬ QG: контракт, статусы, правила, блокирующая семантика
├── workflows/
│   └── README.md                  # МОДЕЛЬ workflow: контракт сценария, Completion report
├── integrations/
│   └── openspec/
│       ├── README.md              # когда применять, предпосылки, кастомная схема, test-plan.md
│       ├── config.yaml            # очищенный шаблон для целевого репо (schema: agentcraft)
│       └── schemas/
│           └── agentcraft/        # форк spec-driven + артефакт test-plan (штатный механизм OpenSpec)
│               ├── schema.yaml
│               └── templates/{proposal.md,spec.md,design.md,tasks.md,test-plan.md}
├── platforms/
│   ├── README.md                  # контракт платформенной реализации (обязанности любой платформы)
│   └── pi/
│       ├── README.md              # установка/обновление, маппинг access → tools, сборка,
│       │                          # источник метрик (результат субагента: durationMs, totalTokens,
│       │                          # totalCost, turnCount, toolCount, model), очистка после v1
│       └── agents/<id>.md         # 7 файлов: ТОЛЬКО Pi-frontmatter
├── docs/                          # документация сопровождающего (в целевые репо не копируется)
│   ├── architecture.md            # сущности, связи, границы, принципы
│   ├── maintainers-guide.md       # как добавить агента / skill / назначить skills / QG / workflow / платформу / тесты
│   ├── tests.md                   # как устроены тесты репозитория, что автоматизировано
│   └── decisions/ADR-0001..000N.md
├── templates/
│   └── AGENTS.md                  # нейтральный шаблон для целевого репо (не навязывает процесс)
├── setup.sh                       # переписан: сборка агентов + установка ассетов в целевой репо
├── install.sh                     # bootstrap: скачать AgentCraft, запустить setup.sh, убрать за собой
└── tests/
    ├── run.sh                     # единая точка входа: валидатор + setup-тесты
    ├── validate.mjs               # валидатор ассетов (без внешних зависимостей)
    └── setup/run.sh               # регрессия setup.sh (применимые старые проверки + новые)
```

Пустых каталогов «под будущее» нет. `skills/`, `quality-gates/`, `workflows/` содержат только
README (модели), т.к. skills/QG/workflows отложены.

---

## 5. Контракты

### 5.1. Agent — `agents/<id>.md` (ядро)

Frontmatter (плоский):

```yaml
---
id: architect                # = имя файла
title: Architect
summary: One-sentence purpose.
access: write-docs           # read-only | write-docs | write-code
---
```

Поле `skills:` в итерации 1 **не заполняется** (каталога skills нет). Поле `gates:`
зарезервировано и тоже не заполняется.

Body — обязательные `##`-секции, в этом порядке:

`Identity`, `Responsibility`, `Allowed Actions`, `Forbidden Actions`, `Inputs`, `Outputs`,
`Assigned Skills`, `Quality Gates`, `Handoff Conditions`, `Failure Handling`.

Правила заполнения «пустых» секций в итерации 1:
- `Assigned Skills` — явно: «В итерации 1 навыки не назначены; назначение skills — отдельная
  задача (см. `skills/README.md`)».
- `Quality Gates` — явно: «Проверки результата; идентификаторы и критерии задаются библиотекой
  QG при появлении сущностей (см. `quality-gates/README.md`)» + краткое описание, какие
  проверки относятся к результату роли (проза).
- Секции обязательны и непусты (валидатор проверяет непустоту).

В ядре **запрещены** платформенные токены: `tools:`, `acceptanceRole`, `thinking`,
`systemPromptMode`, `inheritSkills`, `inheritProjectContext`, `contact_supervisor`,
`subagent(`, `pi-subagents`, `.pi/`, `durationMs`, `totalTokens`.

Содержание ролей (кратко, требование к границам):
- `analyst` — задача, требования, Acceptance Criteria, предположения; не проектирует, не пишет код.
- `architect` — техническое решение, проектные артефакты; не меняет утверждённые требования, не реализует.
- `product-owner` — продуктовая и рыночная рамка: цели, ценность, рынок/конкуренты, сегменты, MVP-скоуп, приоритизация, приёмка бизнес-результата; не принимает архитектурных и технических решений, не пишет код, не меняет согласованные цели молча.
- `qa-planner` — независимая оценка решения и план тестирования (`test-plan.md`) до реализации;
  Outputs содержит структуру `test-plan.md` (см. §5.4/§5.5-примечание ниже): scope & goals,
  test levels, scenarios (positive/negative/boundary), acceptance mapping (трассировка к AC),
  environment & data, risks & assumptions, entry/exit criteria; после утверждения тест-план
  неизменяем (изменение → повторное утверждение). Не проектирует, не реализует, не утверждает
  пакет за пользователя.
- `developer` — единственный писатель кода; не меняет утверждённые требования/архитектуру молча, не объявляет работу готовой без прохождения проверок.
- `code-reviewer` — независимое ревью реализации (read-only); не правит код, не заменяет функциональное QA.
- `qa-tester` — фактическая проверка реализации по `test-plan.md` (read-only); не правит production-код.

### 5.2. Pi-agent — `platforms/pi/agents/<id>.md`

Только frontmatter, без body:

```yaml
---
name: architect
description: ...
tools: read, grep, find, ls, bash, write
acceptanceRole: writer
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
---
```

Маппинг `access` (единственное место, где он описан):

| access | tools | acceptanceRole |
|---|---|---|
| `read-only` | `read, grep, find, ls, bash` | `read-only` |
| `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `write-code` | `read, grep, find, ls, bash, edit, write` | `writer` |

Правила:
- `advertise` не используется (удалённое поле `pi-subagents`);
- `inheritSkills: false` у всех; поле `skills:` в итерации 1 не заполняется (навыков нет);
  при появлении каталога skills — перечисляются имена назначенных skills;
- **эскалация**: `contact_supervisor` в `tools` не перечисляется — `pi-subagents` сам
  инжектит инструкции эскалации и добавляет инструмент в allowlist через runtime-bridge
  (`intercomBridge`, режим по умолчанию). Зависимость документируется в `platforms/pi/README.md`;
  в ядре (секция `Failure Handling`) эскалация формулируется нейтрально: «эскалировать владельцу
  через канал платформы»;
- **read-only и bash**: Pi не умеет read-only bash — запрет записи для `read-only` агентов
  контрактный (секция `Forbidden Actions`), это документируется в `platforms/pi/README.md`.

### 5.3. Модель Skill — `skills/README.md`

Файлов skills в итерации 1 нет. README описывает архитектуру:

- раскладка: `skills/<подпапка>/<skill-name>/SKILL.md` — подпапки свободные (будущие:
  `core/` — стек-независимые, `java-spring/` — стековые; допускается любая группировка);
- формат — Agent Skills specification без изменений: `SKILL.md` с frontmatter `name`
  (lowercase-hyphen, = имя каталога) + `description` («что делает + когда применять»);
- установка: `setup.sh` копирует каталоги skills в `.pi/skills/` (Pi находит `SKILL.md`
  рекурсивно на любую глубину);
- назначение: только по имени в `skills:` frontmatter агента (Pi-слой) при `inheritSkills: false`;
  агент получает ровно перечисленные skills;
- валидатор: при появлении skills проверит `name` == имя каталога, непустой `description`,
  отсутствие дублей имён, резолвинг всех `skills:` из контрактов и Pi-агентов.

### 5.4. Модель Quality Gate — `quality-gates/README.md`

Ключевая привязка: **Quality Gate назначается шагу workflow** — шаг считается завершённым
только тогда, когда пройдены его обязательные QG (см. §5.5, колонка `Gate(s)`). Библиотека QG —
отдельные сущности, на которые ссылаются шаги workflow; в контракте агента секция
`Quality Gates` указывает, какие QG относятся к его результату.

Описать (файлы `QG-*` не создаются):
- категории: `agent-specific` (проверяет результат конкретной роли, привязана к шагу) и `shared`;
- поля будущей сущности: `id` (`QG-<NAME>`), `title`, `scope`, `owner` (для agent-specific),
  `verification` (`descriptive | checklist | agent | automated | executable`),
  `verifier` (`executable-command | tool:<name> | agent:<id> | human`),
  `independent` (проверяющий ≠ производитель), `not-applicable-allowed`, `mandatory`;
- body-секции будущей сущности: `Purpose`, `Applies to`, `Conditions`, `Pass criteria`,
  `Verification method`, `Required evidence`, `On failure`;
- статусы: `PASSED`, `FAILED`, `BLOCKED`, `NOT_APPLICABLE` (только при `not-applicable-allowed: true`
  и с указанием причины в секции `When NOT_APPLICABLE`);
- системные правила (D10): отсутствие проверки ≠ успех; `BLOCKED` по обязательному QG = эскалация человеку;
  обязательный QG нельзя пропустить/отменить/объявить пройденным без доказательств; исключение —
  только явное решение уполномоченного человека, фиксируемое в артефакте как
  `WAIVED-BY-HUMAN: <кто/почему>` (гейт при этом остаётся `FAILED`);
- структура findings (severity, category, blocking, userDecisionRequired, recommendation, resolution)
  — как формат отчёта агента, без маршрутизации оркестратора.

### 5.5. Модель Workflow — `workflows/README.md`

Библиотека сценариев расширяемая: разные типы работ — разные workflow. Закладываемые
направления (сами файлы — позже): новый проект с нуля; задача/изменение в существующем
проекте; исправление бага; изменения вне кода (продуктовые/рыночные исследования и т.п.).
Модель должна позволять добавлять сценарии без изменения ядра и агентов.

Описать контракт сценария (файлов сценариев нет):
`id`, `title`, `agents`, `gates`, `human-checkpoints`, `integrations`; body-секции: `Purpose`,
`When to use / When not to use`, `Inputs`, `Steps` (таблица: # | Agent | Inputs | Outputs |
Gate(s) | Handoff condition | On failure → куда), `Human decision points`, `Required artifacts`,
`Completion criteria`, `Blockers and escalation`, `Completion report`.

`Completion report` — обязательная секция: отчёт о выполнении со сводной таблицей метрик
(`Step | Agent | Model | Duration | Tokens | Cost | Tool calls | Turns` + итоговая строка).
Модель QG — в `quality-gates/README.md`; требование к метрикам — D11.
Колонка `Gate(s)` шага — QG, прохождение которых означает завершение шага (обязательные —
блокирующие). Явно: workflow — описание, не исполняемый процесс; в нём нет state-файлов,
телеметрии, инструкций `subagent()`.

### 5.6. Контракт платформенной реализации — `platforms/README.md`

Обязанности любой реализации: (1) агент получает полный текст контракта; (2) агент получает
ровно назначенные skills; (3) полномочия соответствуют `access` настолько, насколько позволяет
платформа (остаток — контрактный запрет в `Forbidden Actions`); (4) QG и workflows доступны как
файлы *(N/A в итерации 1 — сущностей нет)*; (5) есть способ запустить сценарий *(N/A в
итерации 1 — workflows и prompt-templates отложены; запуск агента = прямой вызов платформы)*;
(6) установка/обновление не разрушает пользовательские файлы; (7) по каждому запуску агента
платформа предоставляет метрики выполнения (длительность, токены, стоимость в деньгах, ходы,
вызовы инструментов, модель) — для отчёта `Completion report` (§5.5, D11).

### 5.7. Позиционирование и README (D12)

Категория: **portable definitions of an AI agent team** (не methodology / framework / platform).

README (английский) — обязательные разделы:
1. Title + tagline (D12) + статус (foundation / v2).
2. *What AgentCraft is* — абзац позиционирования + три опоры (D12).
3. *What it is not* — явный список: not a runtime, not an orchestrator, not a workflow engine,
   not a replacement for Pi or OpenSpec, not a process you must follow for every task.
4. *Quick start* — `install.sh` одной командой; что появится в репозитории; `--update`; локальный `setup.sh`.
5. *How it works* — короткая схема: `agents/` (contracts) + `platforms/pi/` (adapter) → `setup.sh` → `.pi/agents/*.md`;
   skills назначаются по имени; `access` → tools.
6. *Components* — таблица: Agents, Skills, Quality Gates, Workflows, Integrations, Platforms —
   ответственность, ссылка, **статус в итерации 1** (ready / model only).
7. *The agent team* — таблица 7 ролей: роль → за что отвечает → чего не делает → `access`.
8. *Quality gates and workflows* — принципы (блокирующие QG, статусы, независимая проверка;
   QG привязан к шагу workflow; сценарии соразмерны задаче) + честная пометка, что в этом
   релизе — модели, сущности — следующий шаг.
9. *Integrations* — OpenSpec опционально, кастомная схема `agentcraft` с `test-plan`.
10. *Platforms* — Pi первая реализация; обязанности платформы; как добавить платформу.
11. *Repository layout* — сокращённое дерево.
12. *Verify / develop* — `tests/run.sh`, ссылки на `docs/tests.md`, `docs/maintainers-guide.md`.
13. *Status and roadmap* — честно: итерация 1 = foundation; далее skills, QG, workflows.
14. *Design principles* — explicit configuration, platform independence, verifiability, minimalism, separation of concerns.

Табу в тексте README/документации: `framework` (о себе), `platform` (о себе), `orchestrator`,
`runtime`, `pipeline`, `autonomous`, `8 stages`, `G1–G8`, `best practices collection`;
`methodology` — максимум один раз в теле как «methodological rules built in».
Формула отношений: *«AgentCraft defines the team; your platform runs it; your methodology tools
keep the artifacts.»*

### 5.8. Документация сопровождающего (Этап 7 ТЗ) — карта 13 тем

| Тема (ТЗ Этап 7) | Где описано |
|---|---|
| 1. Назначение и архитектура | `README.md` + `docs/architecture.md` |
| 2. Компоненты и ответственность | `docs/architecture.md` + README компонентов |
| 3. Формат Agent Contract | `agents/README.md` + `docs/architecture.md` |
| 4. Создание нового агента | `docs/maintainers-guide.md` + `agents/README.md` |
| 5. Создание нового Skill | `skills/README.md` (модель; реализация — в задаче Skills review) |
| 6. Назначение Skills агентам | `skills/README.md` + `platforms/pi/README.md` |
| 7. Создание Quality Gate | `quality-gates/README.md` (model-level) |
| 8. Назначение Quality Gates | `quality-gates/README.md` + `workflows/README.md` (model-level) |
| 9. Создание нового Workflow | `workflows/README.md` (model-level) |
| 10. Применение OpenSpec | `integrations/openspec/README.md` |
| 11. Установка и использование Pi Implementation | `platforms/pi/README.md` + `README.md` Quick start |
| 12. Добавление новой платформы | `platforms/README.md` |
| 13. Проверка и тестирование репозитория | `docs/tests.md` + `tests/run.sh` |

### 5.9. `templates/AGENTS.md` (шаблон для целевого репо)

Содержимое: факт установки AgentCraft (одна строка, без предписания процесса), где лежат
установленные ассеты (`.pi/agents/`, `.pi/skills/`, `docs/agentcraft/`), как вызвать агента
(имя роли), ссылка на `docs/agentcraft/` для контрактов. **Нет** таблиц гейтов, стадий,
state-файла, требования следовать процессу. Ниже — место для проектных инструкций.

---

## 6. Сборка, установка и раскатка (`setup.sh` + `install.sh`)

### 6.1. `setup.sh` — сборка и установка в целевой репозиторий

Источники и назначение в целевом репозитории:

| Источник | Куда | Примечание |
|---|---|---|
| `agents/<id>.md` + `platforms/pi/agents/<id>.md` | `.pi/agents/<id>.md` | **сборка**: Pi-frontmatter + `\n` + body ядра (без core-frontmatter) |
| `skills/**` (когда появятся) | `.pi/skills/**` | в итерации 1 каталога нет — ничего не устанавливается |
| `agents/README.md`, `agents/*.md`, `skills/README.md`, `quality-gates/README.md`, `workflows/README.md`, `integrations/openspec/README.md` | `docs/agentcraft/...` | справочные копии для человека |
| `integrations/openspec/config.yaml` | `openspec/config.yaml` | только если файла нет |
| `integrations/openspec/schemas/agentcraft/` | `openspec/schemas/agentcraft/` | копировать, если целевого файла нет (не перезаписывать) |
| `templates/AGENTS.md` | `AGENTS.md` | только если файла нет; шаблон не навязывает процесс |

Сохранить механику из master: манифест sha256, идемпотентность, `--update` только для
неизменённых файлов, защита от симлинков, запрет self-install, не перезаписывать чужое.
Собранный агент тоже идёт через манифест (хэш считается по собранному содержимому).

**Обновление поверх установки v1:** prune-кода нет. Старые файлы по прежним путям
(`.pi/skills/<name>/`, `.pi/agents/dev-implementer.md`, `docs/agentcraft/workflow.md` и т.п.)
не удаляются — в `platforms/pi/README.md` раздел «Upgrading from v1» с перечнем, что удалить
вручную (и почему: коллизия имён skills в Pi).

### 6.2. `install.sh` — раскатка одной командой (bootstrap)

Сценарий для пользователя: одна команда скачивает AgentCraft, запускает установку в целевой
репозиторий и убирает за собой временные файлы — дальше можно работать.

```bash
# целевой репозиторий — аргументом (по умолчанию текущий каталог)
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/master/install.sh \
  | bash -s -- [--update] [--ref <tag|branch|sha>] /path/to/target-repo
```

Поведение `install.sh`:
- `--ref` по умолчанию **`master`** (команда с raw-URL актуальна после merge в master);
- скачивание: HTTPS tarball `https://github.com/YuryKlimchuk/AgentCraft/archive/<ref>.tar.gz`
  через `curl`, распаковка в `mktemp -d`; если `AGENTCRAFT_SOURCE` — git-URL или локальный
  каталог, используется он (локальный каталог — для тестов и приватного репо: `git clone --depth 1 --branch <ref>`);
- запускает `setup.sh` против целевого репозитория (пробрасывает `--update`);
- «базовые настройки» = ровно то, что делает `setup.sh`; ничего сверх него не изобретается;
- **удаляет временный каталог** (в т.ч. при ошибке — `trap`); в целевом репозитории не остаётся
  ничего, кроме установленных ассетов и `.pi/agentcraft-*` метаданных;
- не требует git в целевом репозитории и не делает git-операций (только файлы);
- идемпотентен: повторный запуск = обновление/повторная установка.

`install.sh` — единственная сетевая точка; сам `setup.sh` остаётся офлайн-скриптом
(`./setup.sh <target>`). Сетевой путь тестами не покрывается (см. §12); тест — через
`AGENTCRAFT_SOURCE=<локальный каталог>`.

---

## 7. Тесты репозитория (`tests/`)

> Не путать с Quality Gates (§5.4): QG — методологические проверки результатов агентов в
> workflow; здесь — проверки корректности самого репозитория AgentCraft.

Точка входа `tests/run.sh` → валидатор `tests/validate.mjs` + `tests/setup/run.sh`.

Валидатор (Node, без внешних зависимостей; мини-парсер плоского frontmatter). Отсутствующие
сущности (каталог/файлов ещё нет) трактуются как **N/A** с явным выводом `N/A <check>`; с шага 7
(все 7 агентов и Pi-слой есть) полная согласованность обязательна:

1. frontmatter парсится; обязательные поля по типу сущности; `id` == имя файла/каталога; kebab-case.
2. Agents (ядро): все 10 обязательных `##`-секций непусты; `access` ∈ enum; `skills:`/`gates:`
   отсутствуют или пусты (в итерации 1); нет платформенных токенов (§5.1).
3. Skills: если `skills/**/SKILL.md` есть — `name` == имя каталога, `description` не пуст,
   дубликатов `name` нет; каждый skill из `skills:` агентов/платформы существует. В итерации 1 — N/A.
4. Pi-слой: на каждый core-агента есть `platforms/pi/agents/<id>.md`; `name` == `id` (ядро);
   `description` == `summary` (ядро); `tools`/`acceptanceRole` соответствуют `access`;
   есть `systemPromptMode: replace`, `inheritProjectContext: true`, `inheritSkills: false`;
   нет `advertise`; `skills:` отсутствует или пуст (итерация 1), дублей нет; если skills есть —
   каждый резолвится.
5. Нет мёртвых ссылок: относительные markdown-ссылки резолвятся.
6. Запрещённые термины — **два скоупа**:
   - **платформенные токены** (§5.1 список) — запрещены только в ядре
     (`agents/`, `skills/`, `quality-gates/`, `workflows/`, `integrations/`);
   - **устаревшие термины v1** (`agentcraft-state`, `telemetry.md`, `orchestrator.md`,
     `dev-implementer`, `dev-reviewer`, `G1`…`G8` как id гейтов) — запрещены везде,
     кроме `PLAN.md`, `docs/decisions/`, `docs/architecture.md` (если описывает «чего больше нет»).
7. OpenSpec-интеграция: `integrations/openspec/schemas/agentcraft/schema.yaml` существует, содержит
   `id: test-plan`, `generates: test-plan.md`, и `tasks` требует `test-plan` (проверка текстом/regex,
   без полного YAML-парсинга — мини-парсер только для плоского frontmatter).

`tests/setup/run.sh`: перенести **применимые** проверки старого `tests/run.sh` (свежий install,
идемпотентность, additive, неразрушение существующих файлов, self-install reject, симлинки,
self-heal owned dirs, `--update`, манифест) под новые пути; устаревшие (миграция
miscopied AGENTS.md, foreign `grill-me` в `.pi/skills/grill-me`, пути `docs/agentcraft/workflow.md`)
заменить новыми: сборка агента (`.pi/agents/<id>.md` == Pi-frontmatter + `\n` + body ядра),
отсутствие `advertise` в установленных агентах, установка `openspec/schemas/agentcraft/`,
`AGENTS.md` из нейтрального шаблона. Плюс тест `install.sh` с `AGENTCRAFT_SOURCE=<локальный каталог>`:
ассеты установлены, временный каталог удалён (шаг 9).

Экспертно (не автоматизируется): качество формулировок контрактов, достаточность правил.

---

## 8. План реализации — шаги

Инвариант: **начиная с шага 3 после каждого шага `tests/run.sh` зелёный** (отсутствующие
сущности — N/A, печатается явно); шаг = один коммит в `refactor/v2`. Работать по шагам,
не перескакивать. Skills в этой итерации не создаются.

| # | Шаг | Проверка |
|---|---|---|
| 1 | `PLAN.md` (этот файл) в коммит; убрать `.idea/.gitignore` из git-индекса | `git status` чист |
| 2 | Удалить устаревшее: `docs/workflow.md`, `docs/orchestrator.md`, `docs/telemetry.md`, `docs/findings.md`, `docs/quality-gates.md`, `docs/openspec.md`, старые `agents/*.md`, старый `templates/AGENTS.md`, каталог `skills/*` (16 skills не переносим), корневой `openspec/`, старый `tests/run.sh` | `grep` по устаревшим терминам пуст |
| 3 | Тестовый каркас: `tests/run.sh`, `tests/validate.mjs` (правила §7 под итерацию 1, N/A для отсутствующего) | каркас запускается, N/A-вывод осмысленный |
| 4 | `skills/README.md` — модель Skills (раскладка, формат, назначение по имени) — файлов skills нет | валидатор зелёный (skills-проверки N/A) |
| 5 | `quality-gates/README.md`, `workflows/README.md` (модели QG и workflow, §5.4–5.5, Completion report) | валидатор зелёный |
| 6 | Agents (ядро): 7 контрактов по §5.1 (включая новый `product-owner`); `agents/README.md` | валидатор: agent-проверки зелёные |
| 7 | Pi-слой: 7 файлов `platforms/pi/agents/<id>.md`, `platforms/README.md`, `platforms/pi/README.md` (включая «Upgrading from v1», метрики, read-only bash, contact_supervisor) | валидатор: Pi-проверки зелёные, полная согласованность |
| 8 | `setup.sh` (переписать по §6.1) + `tests/setup/run.sh` (применимые старые проверки + новые); `tests/run.sh` подключает оба набора; `templates/AGENTS.md` (по §5.9) | `tests/run.sh` зелёный |
| 9 | `install.sh` (bootstrap по §6.2) + тест с `AGENTCRAFT_SOURCE` | `tests/run.sh` зелёный |
| 10 | `integrations/openspec/`: `README.md`, очищенный `config.yaml` (`schema: agentcraft`), `schemas/agentcraft/` (`schema.yaml` + `templates/{proposal,spec,design,tasks,test-plan}.md`) | валидатор зелёный (проверка §7 п.7) |
| 11 | Документация: `README.md` (по §5.7), `AGENTS.md`, `docs/architecture.md`, `docs/maintainers-guide.md` (13 тем §5.8), `docs/tests.md`, `docs/decisions/ADR-0001..000N.md` (D1–D12) | ссылки резолвятся, валидатор зелёный |
| 12 | Финальная проверка и отчёт: полный `tests/run.sh`; `grep` устаревших терминов; **ручной smoke Pi**: установка в временный репо → `subagent_agents({agent: "architect"})` (видны tools и skills-состояние) → запуск одного read-only агента → записать доказательство в финальный отчёт; финальный отчёт по §13 ТЗ (реализовано / проверено / запланировано); решение по `PLAN.md` | DoD (§9) закрыт |

---

## 9. Definition of Done (итерация 1)

- [ ] Старые `docs/workflow.md`, `orchestrator.md`, `telemetry.md`, `findings.md` удалены; упоминаний нет.
- [ ] 7 контрактов агентов по §5.1; `product-owner` присутствует; Pi-полей в ядре нет.
- [ ] 7 Pi-агентов собираются и устанавливаются в `.pi/agents/`; `advertise` отсутствует.
- [ ] Skills: каталога нет; `skills/README.md` описывает архитектуру и назначение по имени; в контрактах — явная пометка «навыки не назначены».
- [ ] `quality-gates/README.md` и `workflows/README.md` описывают модели; сущностей QG/workflow нет (отложено).
- [ ] `setup.sh` собирает агентов, сохраняет манифест/`--update`/защиту симлинков; `--stack` нет.
- [ ] `install.sh` раскатывает репозиторий одной командой: скачивает (или берёт `AGENTCRAFT_SOURCE`), запускает `setup.sh`, удаляет временные файлы.
- [ ] Модели QG и Workflow описывают привязку «QG → шаг workflow» и расширяемость библиотеки workflow.
- [ ] `workflows/README.md` определяет `Completion report` с таблицей метрик
      (шаг → агент → модель → время → токены → стоимость → инструменты → ходы + итог);
      `platforms/README.md` требует метрики от платформы; `platforms/pi/README.md`
      документирует источник метрик в Pi (поля результата субагента и/или аналогичные).
- [ ] `integrations/openspec/`: README, очищенный `config.yaml` (`schema: agentcraft`), кастомная схема `agentcraft` (`schema.yaml` + 5 шаблонов, `tasks` требует `test-plan`).
- [ ] `tests/run.sh` зелёный: валидатор + setup-тесты (применимые старые + новые) + тест `install.sh`.
- [ ] `README.md` написан по позиционированию D12 (§5.7); `AGENTS.md` описывает новую модель; устаревших терминов нет.
- [ ] Документация сопровождающего: `docs/architecture.md`, `docs/maintainers-guide.md` (13 тем §5.8), `docs/tests.md`, `docs/decisions/ADR-*` (D1–D12).
- [ ] Ручной smoke Pi выполнен, доказательство записано; финальный отчёт по §13 ТЗ подготовлен.
- [ ] `PLAN.md` — удалён или перенесён в `docs/decisions/`.

---

## 10. Ограничения для исполнителя

- Не пересматривать решения D1–D12. Обнаружил противоречие — остановись и сообщи, не решай сам.
- Не выходить за границы итерации: не создавать skills, сущности QG/workflow, не добавлять
  CI/LICENSE/`--stack`/prune.
- Не добавлять внешних зависимостей (npm-пакетов, yq, python-библиотек).
- Не реализовывать runtime/оркестрацию/state/телеметрию/PR-управление ни в каком виде.
- Документация репозитория — на английском (существующее соглашение); этот план — рабочий
  документ на русском, после завершения удаляется/архивируется.
- Коммиты — по шагам §8, сообщения в стиле истории репозитория (`feat:`, `refactor:`, `docs:`, `test:`).

---

## 11. Что отложено (следующие шаги, не сейчас)

1. **Skills review**: пересмотр 16 существующих skills (чистка, дедупликация), создание
   новых (`test-planning`, продуктовые/маркетинговые), раскладка по подпапкам, назначение
   skills агентам, включение проверок валидатора для skills.
2. Сущности Quality Gates: идентификаторы, чек-листы, типы проверок, назначение агентам/шагам.
3. Библиотека Workflows: сценарии по типам работ (новый проект с нуля, задача в существующем
   проекте, исправление бага, продуктовые/рыночные исследования, code review, ...),
   prompt-templates для входа в сценарий; `Completion report` с метриками стоимости/времени.
4. Роль `market-analyst` — если продуктовая и маркетинговая работа реально разойдутся.
5. `LICENSE`, CI, флаг `--stack`, prune при `--update`.

---

## 12. Риски и ограничения

1. **`openspec` CLI отсутствует в окружении** — команды и формат конфига/схемы сверены с
   upstream-документацией (OpenSpec), но не проверены запуском. Схема `agentcraft` помечается
   как «implemented, not runtime-verified»; при обновлении OpenSpec шаблоны схемы сверить с
   upstream `spec-driven`.
2. **Толерантность `pi-subagents` к неизвестным полям frontmatter** проверена на текущей
   версии; будущая версия может ужесточить. Митигация: валидатор + ADR D1.
3. **Получение skills по имени при `inheritSkills: false`** проверено по документации и
   исходникам `pi-subagents`, но не прогоном (skills в итерации 1 нет) — проверить при задаче
   «Skills review».
4. **Сетевой путь `install.sh`** (curl raw/tarball) тестами не покрывается; тестируется только
   путь через `AGENTCRAFT_SOURCE=<локальный каталог>`.
5. **`read-only` в Pi** — технически `bash` может писать; ограничение контрактное
   (`Forbidden Actions`), задокументировано в `platforms/pi/README.md`.
6. **Обновление поверх установки v1** оставляет старые файлы (prune-кода нет) — ручная
   очистка описана в `platforms/pi/README.md`.
7. **Мини-парсер frontmatter** поддерживает только плоское подмножество YAML; `schema.yaml`
   OpenSpec им не парсится (проверяется regex-проверками §7 п.7).
