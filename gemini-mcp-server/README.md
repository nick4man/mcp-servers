# Gemini MCP Server

MCP (Model Context Protocol) сервер для интеграции с Google Gemini API. Позволяет использовать возможности Gemini через стандартный MCP протокол.

## Возможности

- **gemini_generate_content** - Генерация текстового контента
- **gemini_chat** - Многоходовые диалоги с сохранением контекста
- **gemini_embed_content** - Генерация векторных embeddings для текста
- **gemini_batch_embed** - Пакетная генерация embeddings
- **gemini_list_models** - Список доступных моделей
- **gemini_get_model** - Информация о конкретной модели
- **gemini_count_tokens** - Подсчёт токенов в тексте

## Установка

```bash
# Клонирование или создание директории
mkdir gemini-mcp-server && cd gemini-mcp-server

# Установка зависимостей
npm install

# Сборка TypeScript
npm run build
```

## Конфигурация

### Переменные окружения

```bash
# Обязательно: API ключ Gemini
export GEMINI_API_KEY="your-api-key-here"

# Опционально: транспорт (stdio по умолчанию)
export TRANSPORT="stdio"  # или "http"

# Для HTTP транспорта
export PORT="3000"
```

### Получение API ключа

1. Перейдите в [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Создайте новый API ключ
3. Сохраните его в переменной окружения `GEMINI_API_KEY`

## Подключение к Claude Desktop

Добавьте в файл конфигурации Claude Desktop (`~/.config/claude-desktop/config.json` или `%APPDATA%\Claude\config.json`):

```json
{
  "mcpServers": {
    "gemini": {
      "command": "node",
      "args": ["/path/to/gemini-mcp-server/dist/index.js"],
      "env": {
        "GEMINI_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

## Подключение к другим MCP клиентам

### Через stdio

```bash
GEMINI_API_KEY="your-key" node dist/index.js
```

### Через HTTP

```bash
GEMINI_API_KEY="your-key" TRANSPORT="http" PORT="3000" node dist/index.js
```

Затем подключитесь к `http://localhost:3000/mcp`

## Примеры использования

### Генерация контента

```json
{
  "tool": "gemini_generate_content",
  "params": {
    "prompt": "Объясни принцип работы нейронных сетей",
    "model": "gemini-2.5-flash",
    "generationConfig": {
      "temperature": 0.7,
      "maxOutputTokens": 1024
    }
  }
}
```

### Многоходовой диалог

```json
{
  "tool": "gemini_chat",
  "params": {
    "messages": [
      { "role": "user", "content": "Привет! Как дела?" },
      { "role": "model", "content": "Привет! У меня всё хорошо, спасибо!" },
      { "role": "user", "content": "Расскажи что-нибудь интересное" }
    ]
  }
}
```

### Генерация embeddings

```json
{
  "tool": "gemini_embed_content",
  "params": {
    "text": "Machine learning is a subset of AI",
    "taskType": "RETRIEVAL_DOCUMENT"
  }
}
```

### Пакетные embeddings

```json
{
  "tool": "gemini_batch_embed",
  "params": {
    "texts": [
      "First document text",
      "Second document text",
      "Third document text"
    ],
    "taskType": "CLUSTERING"
  }
}
```

### Подсчёт токенов

```json
{
  "tool": "gemini_count_tokens",
  "params": {
    "text": "Count the tokens in this text",
    "model": "gemini-2.5-flash"
  }
}
```

## Доступные модели

- **gemini-2.5-flash** - Быстрая модель для большинства задач
- **gemini-2.5-pro** - Продвинутая модель для сложных задач
- **gemini-embedding-001** - Модель для генерации embeddings

Используйте `gemini_list_models` для полного списка.

## Параметры генерации

| Параметр | Описание | Диапазон |
|----------|----------|----------|
| `temperature` | Креативность ответа | 0.0 - 2.0 |
| `topP` | Nucleus sampling | 0.0 - 1.0 |
| `topK` | Top-K sampling | ≥ 1 |
| `maxOutputTokens` | Макс. длина ответа | ≥ 1 |
| `candidateCount` | Число вариантов | 1 - 8 |

## Типы задач для embeddings

| Тип | Описание |
|-----|----------|
| `RETRIEVAL_QUERY` | Для поисковых запросов |
| `RETRIEVAL_DOCUMENT` | Для индексируемых документов |
| `SEMANTIC_SIMILARITY` | Для сравнения схожести |
| `CLASSIFICATION` | Для классификации |
| `CLUSTERING` | Для кластеризации |

## Разработка

```bash
# Запуск в режиме разработки
npm run dev

# Сборка
npm run build

# Запуск
npm start
```

## Лицензия

MIT
