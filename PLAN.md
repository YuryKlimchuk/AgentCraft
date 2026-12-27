# AgentCraft v2 — план рефакторинга (Этап 4 → 5 → 6)

Статус: **согласовано пользователем**. Документ самодостаточен: исполнитель может работать
по нему в чистой сессии, не имея истории обсуждения. Решения из §3 не пересматриваются.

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
- раскладка Skills (без пересмотра содержимого);
- модель Quality Gates и модель Workflows (только описания, без сущностей);
- переписанные `setup.sh`, тесты, валидатор, документация.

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

| Путь в master | Что это | Судьба |
|---|---|---|
| `agents/*.md` | 6 Pi-агентов (роль + Pi-frontmatter в одном файле) | переписать в контракты + Pi-слой |
| `skills/*/` | 16 skills (Java/Spring + универсальные) | перенести по раскладке, содержимое не переписывать |
| `docs/workflow.md` | 8-стадийный конвейер, state-файл, баннер | удалить |
| `docs/orchestrator.md` | инструкция по рантайм-оркестрации | удалить |
| `docs/telemetry.md` | телеметрия стадий через `subagent()` | удалить |
| `docs/findings.md` | протокол маршрутизации оркестратора | удалить (формат findings вернётся с QG) |
| `docs/quality-gates.md` | G1–G8, привязанные к стадиям | заменить на модель QG |
| `docs/openspec.md` | интеграция OpenSpec | переехать в `integrations/openspec/README.md` |
| `openspec/config.yaml` | конфиг OpenSpec с процессными правилами | очистить и перенести в интеграцию |
| `setup.sh` | установка/обновление с манифестом, `--update`, защитой симлинков | переписать под новые пути, сохранив механику |
| `tests/run.sh` | 53 регрессионных проверки `setup.sh` (проходили) | перенести в `tests/setup/` и адаптировать |
| `templates/AGENTS.md` | навязывал целевой репозитории 8-стадийный процесс | заменить нейтральным шаблоном |

---

## 3. Зафиксированные решения

| # | Решение | Почему |
|---|---|---|
| D1 | **Ядро платформенно-независимо, платформенная адаптация — часть архитектуры.** `agents/<id>.md` — чистый контракт (без Pi-полей). Pi-адаптация — `platforms/pi/agents/<id>.md`, содержащий только Pi-frontmatter. `setup.sh` собирает установленного агента: Pi-frontmatter + body из ядра. **Pi — первая реализация.** Адаптация ядра к другой платформе = новый `platforms/<name>/` (свой frontmatter-слой + маппинг `access`) без изменения ядра и контрактов; возможность такой адаптации закладывается архитектурой сейчас | один источник правды + отсутствие платформенных полей в ядре; сборка — детерминированная конкатенация, не генератор; вторая платформа не требует правки ядра |
| D2 | **Полномочия — абстрактное поле `access`**: `read-only` \| `write-docs` \| `write-code`. Платформа маппит его в свои инструменты | контракт агента не называет инструменты конкретной платформы |
| D3 | **7 ролей**: `analyst`, `architect`, `product-owner`, `qa-planner`, `developer`, `code-reviewer`, `qa-tester`. QA-планирование и QA-тестирование — разные агенты (разные инструменты и skills) | строгие границы ответственности; `product-owner` — новая роль для продуктовой/рыночной работы (не только код) |
| D4 | **Имя `code-reviewer`** (не `reviewer`) и **`developer`** (не `dev-implementer`) | `reviewer` затеняет встроенного агента `pi-subagents`; имена не привязаны к номерам стадий |
| D5 | **Skills раскладываются**: `skills/core/` (стек-независимые), `skills/java-spring/` (стековый пакет), `integrations/openspec/skills/openspec/`. Содержимое каталога skills в этой итерации не пересматривается | стековые знания не должны прошиваться в ядро; полный пересмотр skills — отдельный шаг позже |
| D6 | **`test-plan.md` — обязательный артефакт AgentCraft-слоя.** Создаётся `qa-planner` до реализации, утверждается пользователем, после утверждения неизменяем (изменение → повторное утверждение). Это **не** артефакт схемы OpenSpec | требование пользователя: до реализации должно быть точно известно, что проверяется |
| D7 | **OpenSpec — опциональная интеграция**, отделена от ядра (`integrations/openspec/`). Ядро не ссылается на OpenSpec по имени | ядро не должно зависеть от инструмента; возможны другие методологии |
| D8 | **Формат хранения**: Markdown + плоский YAML-frontmatter (скаляры и списки). Никаких DSL, JSON-схем, генераторов, вложенных структур в frontmatter | простота; frontmatter `pi-subagents` парсится упрощённо |
| D9 | **Тесты без внешних зависимостей**: Node (встроенный `node --test` или автономный скрипт) + bash. Мини-парсер frontmatter пишем сами (плоский подмножество YAML) | репозиторий остаётся dependency-free |
| D10 | **Статусы Quality Gate**: `PASSED` / `FAILED` / `BLOCKED` / `NOT_APPLICABLE`; `NOT_APPLICABLE` — только если разрешён правилами конкретного QG; отсутствие проверки ≠ `PASSED`; обязательный QG нельзя пропустить или объявить пройденным без доказательств; исключение — только явное решение человека, зафиксированное в артефакте | §5.4 ТЗ |

### Отложено (НЕ в этой итерации)

- пересмотр содержимого Skills и создание новых (в т.ч. `test-planning`, продуктовых/маркетинговых);
- сущности Quality Gates (файлы `QG-*`, идентификаторы, чек-листы) — только модель;
- сценарии Workflows (файлы) — только модель; prompt-templates `agentcraft-*` для входа в workflow — вместе с ними;
- роль `market-analyst` и разделение продуктовой/маркетинговой ответственности;
- `LICENSE`, CI (`.github/workflows/`);
- флаг `--stack` у `setup.sh`.

---

## 4. Целевая структура репозитория (итерация 1)

```
AgentCraft/
├── README.md                      # переписан: назначение, компоненты, установка, границы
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
├── skills/                        # ЯДРО: библиотека знаний (Agent Skills spec)
│   ├── README.md                  # раскладка, как назначаются, как добавить skill
│   ├── core/<name>/SKILL.md ...   # стек-независимые (перенос из master)
│   └── java-spring/<name>/...     # стековый пакет (перенос из master)
├── quality-gates/
│   └── README.md                  # МОДЕЛЬ QG: контракт, статусы, правила, блокирующая семантика
├── workflows/
│   └── README.md                  # МОДЕЛЬ workflow: контракт сценария (файлов сценариев пока нет)
├── integrations/
│   └── openspec/
│       ├── README.md              # когда применять, предпосылки, что AgentCraft добавляет
│       ├── config.yaml            # очищенный шаблон для целевого репо
│       └── skills/openspec/SKILL.md
├── platforms/
│   ├── README.md                  # контракт платформенной реализации (обязанности любой платформы)
│   └── pi/
│       ├── README.md              # установка/обновление, маппинг access → tools, сборка
│       └── agents/<id>.md         # 7 файлов: ТОЛЬКО Pi-frontmatter
├── docs/                          # документация сопровождающего (в целевые репо не копируется)
│   ├── architecture.md            # сущности, связи, границы, принципы
│   ├── maintainers-guide.md       # как добавить агента / skill / назначить skills / запускать тесты
│   ├── tests.md                   # как устроены тесты репозитория, что автоматизировано
│   └── decisions/ADR-0001..000N.md
├── templates/
│   └── AGENTS.md                  # нейтральный шаблон для целевого репо (не навязывает процесс)
├── setup.sh                       # переписан: сборка агентов + установка ассетов в целевой репо
├── install.sh                     # bootstrap: скачать AgentCraft, запустить setup.sh, убрать за собой
└── tests/
    ├── run.sh                     # единая точка входа: валидатор + setup-тесты
    ├── validate.mjs               # валидатор ассетов (без внешних зависимостей)
    └── setup/run.sh               # регрессия setup.sh (порт старых 53 проверок + новые)
```

Пустых каталогов «под будущее» нет. `quality-gates/` и `workflows/` содержат только README
(модель), потому что сущности отложены.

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
skills: software-design, domain-modeling
gates:                       # зарезервировано; в итерации 1 не заполняется
---
```

Body — обязательные `##`-секции, в этом порядке:

`Identity`, `Responsibility`, `Allowed Actions`, `Forbidden Actions`, `Inputs`, `Outputs`,
`Assigned Skills`, `Quality Gates`, `Handoff Conditions`, `Failure Handling`.

В ядре **запрещены** платформенные токены: `tools:`, `acceptanceRole`, `thinking`,
`systemPromptMode`, `inheritSkills`, `inheritProjectContext`, `contact_supervisor`,
`subagent(`, `pi-subagents`, `.pi/`, `durationMs`, `totalTokens`.

Содержание ролей (кратко, требование к границам):
- `analyst` — задача, требования, Acceptance Criteria, предположения; не проектирует, не пишет код.
- `architect` — техническое решение, проектные артефакты; не меняет утверждённые требования, не реализует.
- `product-owner` — продуктовая и рыночная рамка: цели, ценность, рынок/конкуренты, сегменты, MVP-скоуп, приоритизация, приёмка бизнес-результата; не принимает архитектурных и технических решений, не пишет код, не меняет согласованные цели молча.
- `qa-planner` — независимая оценка решения и план тестирования (`test-plan.md`) до реализации; не проектирует, не реализует, не утверждает пакет за пользователя.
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
skills: software-design, domain-modeling, codebase-design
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
- `inheritSkills: false` у всех; `skills:` — явный список: сначала skills контракта (из ядра),
  затем стековые skills из `java-spring` (если роль их использует);
- каждое имя в `skills:` должно резолвиться в существующий `SKILL.md`.

### 5.3. Skill

Формат — Agent Skills specification без изменений: каталог с `SKILL.md`, frontmatter `name` + `description`
(`name` = имя каталога, lowercase-hyphen; `description` отвечает «что делает + когда применять»).
Структурные секции body не обязательны в этой итерации (пересмотр содержимого skills отложен).

При переносе из master — **минимальная правка** только для удаления ссылок на несуществующие
агентов/стадии: файлы `grill-me`, `tdd`, `openspec`, `code-review` (упоминания `Analyst stage`,
`dev-reviewer`, `Architect`, `G3/G4/G7`, `qa-planner`). Больше содержимое не меняется.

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
`When to use / When not to use`, `Inputs`, `Steps` (таблица: # | Agent | Inputs | Outputs | Gate(s) | Handoff condition | On failure → куда), `Human decision points`, `Required artifacts`, `Completion criteria`, `Blockers and escalation`.
Колонка `Gate(s)` шага — QG, прохождение которых означает завершение шага (обязательные —
блокирующие). Явно: workflow — описание, не исполняемый процесс; в нём нет state-файлов,
телеметрии, инструкций `subagent()`.

### 5.6. Контракт платформенной реализации — `platforms/README.md`

Обязанности любой реализации: (1) агент получает полный текст контракта; (2) агент получает
ровно назначенные skills; (3) полномочия соответствуют `access`; (4) QG и workflows доступны
как файлы; (5) есть способ запустить сценарий; (6) установка/обновление не разрушает
пользовательские файлы.

---

## 6. Сборка, установка и раскатка (`setup.sh` + `install.sh`)

### 6.1. `setup.sh` — сборка и установка в целевой репозиторий

Источники и назначение в целевом репозитории:

| Источник | Куда | Примечание |
|---|---|---|
| `agents/<id>.md` + `platforms/pi/agents/<id>.md` | `.pi/agents/<id>.md` | **сборка**: Pi-frontmatter + `\n` + body ядра (без core-frontmatter) |
| `skills/core/*`, `skills/java-spring/*` | `.pi/skills/core/*`, `.pi/skills/java-spring/*` | Pi обнаруживает skills рекурсивно |
| `integrations/openspec/skills/openspec/` | `.pi/skills/openspec/` | |
| `agents/`, `quality-gates/`, `workflows/`, `integrations/` (README + контракты) | `docs/agentcraft/...` | справочные копии для человека |
| `integrations/openspec/config.yaml` | `openspec/config.yaml` | только если файла нет |
| `templates/AGENTS.md` | `AGENTS.md` | только если файла нет; шаблон не навязывает процесс |

Сохранить механику из master: манифест sha256, идемпотентность, `--update` только для
неизменённых файлов, защита от симлинков, запрет self-install, не перезаписывать чужое.
Собранный агент тоже идёт через манифест (хэш считается по собранному содержимому).

### 6.2. `install.sh` — раскатка одной командой (bootstrap)

Сценарий для пользователя: одна команда скачивает AgentCraft, запускает установку в целевой
репозиторий, делает базовые настройки и убирает за собой временные файлы — дальше можно работать.

```bash
# из любого места, целевой репозиторий — аргументом (по умолчанию текущий каталог)
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/master/install.sh \
  | bash -s -- [--update] [--ref <tag|branch|sha>] /path/to/target-repo
```

Поведение `install.sh`:
- скачивает исходники AgentCraft указанного ref (по умолчанию — закреплённый тег/ветка; рекомендуется
  пин на тег или коммит) в `mktemp -d`; источник переопределяется `AGENTCRAFT_SOURCE`
  (`https://…tar.gz`, локальный каталог или git-URL — нужно для приватного репозитория и для тестов);
- распаковывает и запускает `setup.sh` против целевого репозитория (пробрасывает `--update`);
- **удаляет временный каталог** (в т.ч. при ошибке — `trap`), в целевом репозитории не остаётся
  ничего лишнего, кроме установленных ассетов и `setup.sh`-метаданных (`.pi/agentcraft-*`).
- не требует git в целевом репозитории и не делает `git`-операций (только файлы).
- идемпотентен: повторный запуск = обновление/повторная установка.

`install.sh` — единственная сетевая точка; сам `setup.sh` остаётся офлайн-скриптом (его можно
запускать локально из клона: `./setup.sh <target>`).

---

## 7. Тесты репозитория (`tests/`)

> Не путать с Quality Gates (§5.4): QG — методологические проверки результатов агентов в
> workflow; здесь — проверки корректности самого репозитория AgentCraft.

Точка входа `tests/run.sh` → валидатор `tests/validate.mjs` + `tests/setup/run.sh` (плюс
проверка `install.sh`, см. §8).

Валидатор (Node, без внешних зависимостей; мини-парсер плоского frontmatter):
1. frontmatter парсится; обязательные поля по типу сущности; `id` == имя файла/каталога; kebab-case.
2. Agents (ядро): все 10 обязательных `##`-секций; `access` ∈ enum; каждый skill из `skills:` существует;
   нет платформенных токенов (§5.1); `gates` пуст (в итерации 1).
3. Skills: `name` == имя каталога; `description` не пуст; дубликаты `name` отсутствуют.
4. Pi-слой: на каждый core-агента есть `platforms/pi/agents/<id>.md`; `tools`/`acceptanceRole`
   соответствуют `access`; `skills` Pi-агента ⊇ `skills` контракта; лишние skills ⊆ `java-spring`;
   нет `advertise`; `inheritSkills: false`.
5. Нет мёртвых ссылок: относительные markdown-ссылки резолвятся.
6. Нет запрещённых терминов в репозитории (вне PLAN.md и docs/decisions):
   `agentcraft-state`, `telemetry.md`, `orchestrator.md`, `dev-implementer`, `dev-reviewer`,
   `subagent(`, `contact_supervisor`, `.pi/agentcraft` — кроме `platforms/`.

`tests/setup/run.sh`: портировать старые 53 проверки master (`tests/run.sh`) под новые пути
+ новые: сборка агента (содержимое `.pi/agents/<id>.md` == frontmatter + body ядра),
установка skills по новой раскладке, отсутствие `advertise` в установленных агентах,
идемпотентность, `--update`, симлинки.

Экспертно (не автоматизируется): качество формулировок контрактов, достаточность правил.

---

## 8. План реализации — шаги

Инвариант: **после каждого шага `tests/run.sh` зелёный**; шаг = один коммит в `refactor/v2`.
Работать по шагам, не перескакивать. Содержимое skills не переписывать (кроме §5.3).

| # | Шаг | Проверка |
|---|---|---|
| 1 | `PLAN.md` (этот файл) в коммит; убрать `.idea/.gitignore` из git-индекса | `git status` чист |
| 2 | Удалить устаревшее: `docs/workflow.md`, `docs/orchestrator.md`, `docs/telemetry.md`, `docs/findings.md`, `docs/quality-gates.md`, `docs/openspec.md`, старые `agents/*.md`, `templates/AGENTS.md`, старую раскладку `skills/*`, старые `tests/run.sh` (временная замена — в шаге 3) | `grep` по запрещённым терминам пуст |
| 3 | Новый тестовый каркас: `tests/run.sh`, `tests/validate.mjs` (правила §7 под итерацию 1) | каркас запускается, падает осмысленно на пустом репо |
| 4 | Skills: перенести 16 skills в `skills/core/` и `skills/java-spring/`, `openspec` → `integrations/openspec/skills/openspec/`; минимальная чистка 4 файлов (§5.3); `skills/README.md` | валидатор: skills-проверки зелёные |
| 5 | `quality-gates/README.md`, `workflows/README.md` (модель QG и модель workflow, §5.4–5.5) | валидатор зелёный |
| 6 | Agents (ядро): 7 контрактов по §5.1 (включая новый `product-owner`); `agents/README.md` | валидатор: agent-проверки зелёные |
| 7 | Pi-слой: 7 файлов `platforms/pi/agents/<id>.md`, `platforms/README.md`, `platforms/pi/README.md` | валидатор: Pi-проверки зелёные |
| 8 | `setup.sh` (переписать по §6.1) + `tests/setup/run.sh` (порт 53 проверок + новые); `tests/run.sh` подключает оба набора; `templates/AGENTS.md` (нейтральный) | `tests/run.sh` зелёный |
| 9 | `install.sh` (bootstrap по §6.2) + тест: запуск с `AGENTCRAFT_SOURCE` на локальный каталог → ассеты установлены, временный каталог удалён | `tests/run.sh` зелёный |
| 10 | `integrations/openspec/`: `README.md` (когда применять, предпосылки, роль `test-plan.md`) и очищенный `config.yaml` (без процессных правил и TODO-заглушки) | валидатор зелёный |
| 11 | Документация: `README.md`, `AGENTS.md`, `docs/architecture.md`, `docs/maintainers-guide.md`, `docs/tests.md`, `docs/decisions/ADR-0001..000N.md` (решения D1–D10) | ссылки резолвятся, валидатор зелёный |
| 12 | Финальная проверка: полный `tests/run.sh`, `grep` устаревших терминов, проверка DoD (§9), решение по `PLAN.md` | DoD закрыт |

---

## 9. Definition of Done (итерация 1)

- [ ] Старые `docs/workflow.md`, `orchestrator.md`, `telemetry.md`, `findings.md` удалены; упоминаний нет.
- [ ] 7 контрактов агентов по §5.1; `product-owner` присутствует; Pi-полей в ядре нет.
- [ ] 7 Pi-агентов собираются и устанавливаются в `.pi/agents/`; `advertise` отсутствует.
- [ ] Skills разложены по `core/` / `java-spring/` / `integrations/openspec/skills/openspec/`;
      все `skills:` из контрактов и Pi-агентов резолвятся.
- [ ] `quality-gates/README.md` и `workflows/README.md` описывают модели; сущностей QG/workflow нет (отложено).
- [ ] `setup.sh` собирает агентов, сохраняет манифест/`--update`/защиту симлинков; `--stack` нет.
- [ ] `install.sh` раскатывает репозиторий одной командой: скачивает (или берёт `AGENTCRAFT_SOURCE`),
      запускает `setup.sh`, удаляет временные файлы.
- [ ] Модели QG и Workflow описывают привязку «QG → шаг workflow» и расширяемость библиотеки workflow.
- [ ] `tests/run.sh` зелёный: валидатор + setup-тесты (порт старых проверок + новые) + тест `install.sh`.
- [ ] `README.md` и `AGENTS.md` описывают новую модель; устаревших терминов нет.
- [ ] Документация сопровождающего: `architecture.md`, `maintainers-guide.md`, `tests.md`, ADR.
- [ ] `PLAN.md` — удалён или перенесён в `docs/decisions/`.

---

## 10. Ограничения для исполнителя

- Не пересматривать решения D1–D10. Обнаружил противоречие — остановись и сообщи, не решай сам.
- Не выходить за границы итерации: не создавать сущности QG/workflow, не переписывать skills,
  не добавлять CI/LICENSE/`--stack`.
- Не добавлять внешних зависимостей (npm-пакетов, yq, python-библиотек).
- Не реализовывать runtime/оркестрацию/state/телеметрию/PR-управление ни в каком виде.
- Документация репозитория — на английском (существующее соглашение); этот план — рабочий
  документ на русском, после завершения удаляется/архивируется.
- Коммиты — по шагам §8, сообщения в стиле истории репозитория (`feat:`, `refactor:`, `docs:`, `test:`).

---

## 11. Что отложено (следующие шаги, не сейчас)

1. Полный пересмотр каталога Skills: чистка, дедупликация, новые skills (`test-planning`,
   продуктовые/маркетинговые), возможно стековые пакеты под другие стеки.
2. Сущности Quality Gates: идентификаторы, чек-листы, типы проверок, назначение агентам.
3. Библиотека Workflows: сценарии по типам работ (новый проект с нуля, задача в существующем
   проекте, исправление бага, продуктовые/рыночные исследования, code review, ...),
   prompt-templates для входа в сценарий.
4. Роль `market-analyst` — если продуктовая и маркетинговая работа реально разойдутся.
5. `LICENSE`, CI, флаг `--stack` у `setup.sh`.
