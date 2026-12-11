# dsh-plugin-catalog

Личный каталог публичных плагинов DeepSeek Harness от ilyshkafox
(Personal catalog of public DeepSeek Harness plugins by ilyshkafox.)

Каталог — это индекс формата 1 для **Plugins → Discover → Index sources**:

```
https://raw.githubusercontent.com/ilyshkafox/dsh-plugin-catalog/master/index.json
```

## Структура

- `catalog.json` — шапка индекса: формат, заголовок и описание (на всех
  supported-языках), категории.
- `plugins/<name>.json` — по файлу на плагин: имя, заголовок, описания на
  всех языках (en, ru, de, es, fr, ja, pt, zh), репозиторий, ключевые слова,
  список версий с источниками установки (npm или git-пин) и `engines.dsh`.
- `scripts/build-index.mjs` — склеивает `catalog.json` + `plugins/*.json` в
  единый `index.json`.
- `index.json` — генерируемый документ; **не править руками**.
- `.github/workflows/build-index.yml` — при каждом пуше в `master`, который
  трогает `catalog.json`, `plugins/**`, `scripts/**` или сам workflow,
  пересобирает `index.json` и коммитит его обратно.

## Как добавить плагин

1. Положить `plugins/<package-name>.json` (имя файла = имя пакета).
2. Запушить в `master` — workflow пересоберёт `index.json`.
3. Обновить версию существующего плагина: править его файл (добавить версию в
   `versions` или заменить последнюю).

Проверка локально: `node scripts/build-index.mjs`.