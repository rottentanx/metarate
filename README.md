<div align="center">

# MetaRate - Streaming Rating Overlay

### Automated movie and TV show ratings for streaming platforms

<img width="1870" height="477" alt="image" src="https://github.com/user-attachments/assets/01290522-b8d6-47b9-8584-e2b1fc9d402b" />




[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow.svg)](https://www.ecma-international.org/ecma-262/)
[![Userscript](https://img.shields.io/badge/Type-Userscript-green.svg)](https://www.tampermonkey.net/)

[English](#english) | [Português](#português)

---

</div>

<a name="english"></a>

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Supported Platforms](#supported-platforms)
- [Technical Stack](#technical-stack)
- [Installation](#installation)
- [Usage](#usage)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Known Limitations](#known-limitations)
- [License](#license)

## Overview

MetaRate is a browser userscript that automatically displays aggregated movie and TV show ratings from IMDb, Rotten Tomatoes, and Metacritic directly on streaming platform interfaces. This eliminates the need to navigate between multiple tabs or websites to check content ratings before watching.

The script implements intelligent caching, request queue management, and efficient DOM manipulation to provide a seamless user experience without impacting platform performance.

## Features

### Core Functionality

- **Multi-Source Rating Display**: Aggregates scores from IMDb, Rotten Tomatoes, and Metacritic
- **Intelligent Caching System**: 24-hour local cache to minimize API calls and improve response time
- **Request Queue Management**: Handles concurrent API requests efficiently with configurable limits
- **Hover-Based Detection**: Non-intrusive rating display triggered by user interaction
- **Cross-Platform Support**: Compatible with major streaming services

### Technical Features

- Asynchronous API integration with error handling
- MutationObserver implementation for dynamic content detection
- WeakSet-based element tracking to prevent duplicate processing
- LocalStorage integration with automatic expiration management
- Event delegation for optimal performance

## Supported Platforms

| Platform | Status |
|----------|--------|
| Netflix | Supported |
| Amazon Prime Video | Supported |
| Disney+ | Supported |
| HBO Max | Supported |
| Hulu | Supported |

## Technical Stack

<table>
<tr>
<td><strong>Language</strong></td>
<td>JavaScript (ES6+)</td>
</tr>
<tr>
<td><strong>APIs</strong></td>
<td>OMDB API, Tampermonkey GM API</td>
</tr>
<tr>
<td><strong>Key Technologies</strong></td>
<td>
  <ul>
    <li>Async/Await & Promises</li>
    <li>MutationObserver API</li>
    <li>LocalStorage API</li>
    <li>Event Delegation</li>
    <li>Map & WeakSet data structures</li>
  </ul>
</td>
</tr>
<tr>
<td><strong>Styling</strong></td>
<td>CSS3 with animations and gradients</td>
</tr>
</table>

## Installation

### Prerequisites

**Step 1: Install a Userscript Manager**

Choose and install one of the following browser extensions:

- **Tampermonkey** (Recommended)
  - [Chrome](https://chrome.google.com/webstore/detail/tampermonkey/) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/) | [Edge](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/) | [Safari](https://apps.apple.com/us/app/tampermonkey/id1482490089)
- **Violentmonkey**
  - [Chrome](https://chrome.google.com/webstore/detail/violentmonkey/) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/) | [Edge](https://microsoftedge.microsoft.com/addons/detail/violentmonkey/)
- **Greasemonkey** (Firefox only)
  - [Firefox](https://addons.mozilla.org/en-US/firefox/addon/greasemonkey/)

**Step 2: Obtain OMDB API Key**

1. Visit [OMDB API Registration](http://www.omdbapi.com/apikey.aspx)
2. Select the free tier (1,000 daily requests)
3. Enter your email address
4. Verify your email and activate the API key

### Script Installation

1. Open your userscript manager extension
2. Click "Create a new script" or navigate to the dashboard
3. Copy the entire content from `main.js`
4. Paste into the script editor
5. Save the script (Ctrl+S / Cmd+S)
6. Navigate to a supported streaming platform
7. Enter your API key when prompted on first run

## Usage

### Initial Setup

Upon first visiting a supported streaming platform, a configuration modal will appear requesting your OMDB API key. Enter the key obtained during installation and click "Save & Start".

### Runtime Behavior

1. Navigate to any supported streaming platform
2. Hover your cursor over a movie or TV show title card
3. After a 500ms delay, rating badges will appear adjacent to the title
4. Previously fetched ratings load instantly from cache

### Rating Display Format

```
Title Name ⭐ 8.5 | 🍅 95% | Ⓜ️ 88/100
```

## Configuration

The script can be customized by modifying the `CONFIG` object:

```javascript
const CONFIG = {
    apiKey: null,                      // OMDB API key (set via modal)
    showMetacritic: true,              // Toggle Metacritic scores
    hoverDelay: 500,                   // Delay before rating display (milliseconds)
    maxConcurrentRequests: 3,          // Maximum simultaneous API requests
    cacheExpiry: 24 * 60 * 60 * 1000  // Cache duration (milliseconds)
};
```

### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiKey` | String | null | Your OMDB API key |
| `showMetacritic` | Boolean | true | Display Metacritic ratings |
| `hoverDelay` | Number | 500 | Milliseconds before showing ratings |
| `maxConcurrentRequests` | Number | 3 | Concurrent API request limit |
| `cacheExpiry` | Number | 86400000 | Cache validity period (24h default) |

## Architecture

### State Management

The application maintains three primary state structures:

```javascript
const state = {
    ratingsCache: new Map(),        // Stores fetched ratings with title as key
    processedElements: new WeakSet(), // Tracks processed DOM elements
    requestQueue: [],                 // Manages pending API requests
    activeRequests: 0                 // Current number of active requests
};
```

### Core Components

#### Data Fetching Layer

- **`fetchRatings(title)`**: Retrieves ratings from OMDB API with automatic caching
- **`queueRequest(fn)`**: Manages API request queue with concurrency limits
- **`loadCache()` / `saveCache()`**: Handles LocalStorage persistence

#### DOM Manipulation Layer

- **`extractTitle(element)`**: Extracts movie/show titles from various DOM structures
- **`createBadge(ratings, inline)`**: Generates styled rating badge elements
- **`addRatingToElement(element, inline)`**: Inserts badges into the page

#### Observer Layer

- **`handleNetflixModal()`**: MutationObserver for Netflix-specific modal detection
- **`observeTitleCards()`**: Event delegation system for hover-based rating display

### Data Flow

```
User Hovers → Extract Title → Check Cache → [Cache Hit: Display | Cache Miss: API Request]
                                                                              ↓
                                                                        Queue Request
                                                                              ↓
                                                                        Fetch from OMDB
                                                                              ↓
                                                                        Update Cache
                                                                              ↓
                                                                        Display Rating
```

## Known Limitations

- **API Rate Limits**: Free tier limited to 1,000 requests per day
- **Title Matching**: Some content may not be found if naming differs from OMDB database
- **Platform Updates**: Streaming platform UI changes may require script updates
- **Hover Requirement**: Ratings only display on hover (intentional design to reduce API usage)
- **Single Language Support**: Currently optimized for English titles

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for full details.

---

<a name="português"></a>


## Índice

- [Visão Geral](#visão-geral)
- [Funcionalidades](#funcionalidades)
- [Plataformas Suportadas](#plataformas-suportadas)
- [Stack Técnica](#stack-técnica)
- [Instalação](#instalação)
- [Uso](#uso)
- [Configuração](#configuração)
- [Arquitetura](#arquitetura)
- [Limitações Conhecidas](#limitações-conhecidas)
- [Licença](#licença)

## Visão Geral

MetaRate é um userscript para navegadores que exibe automaticamente avaliações agregadas de filmes e séries do IMDb, Rotten Tomatoes e Metacritic diretamente nas interfaces de plataformas de streaming. Isso elimina a necessidade de navegar entre múltiplas abas ou sites para verificar avaliações de conteúdo antes de assistir.

O script implementa cache inteligente, gerenciamento de fila de requisições e manipulação eficiente de DOM para fornecer uma experiência de usuário fluida sem impactar o desempenho da plataforma.

## Funcionalidades

### Funcionalidade Principal

- **Exibição de Avaliações Multi-Fonte**: Agrega pontuações do IMDb, Rotten Tomatoes e Metacritic
- **Sistema de Cache Inteligente**: Cache local de 24 horas para minimizar chamadas à API e melhorar tempo de resposta
- **Gerenciamento de Fila de Requisições**: Gerencia requisições concorrentes à API eficientemente com limites configuráveis
- **Detecção Baseada em Hover**: Exibição não intrusiva de avaliações acionada por interação do usuário
- **Suporte Multi-Plataforma**: Compatível com os principais serviços de streaming

### Recursos Técnicos

- Integração assíncrona de API com tratamento de erros
- Implementação de MutationObserver para detecção de conteúdo dinâmico
- Rastreamento de elementos baseado em WeakSet para prevenir processamento duplicado
- Integração com LocalStorage com gerenciamento automático de expiração
- Event delegation para desempenho otimizado

## Plataformas Suportadas

| Plataforma | Status |
|----------|--------|
| Netflix | Suportada |
| Amazon Prime Video | Suportada |
| Disney+ | Suportada |
| HBO Max | Suportada |
| Hulu | Suportada |

## Stack Técnica

<table>
<tr>
<td><strong>Linguagem</strong></td>
<td>JavaScript (ES6+)</td>
</tr>
<tr>
<td><strong>APIs</strong></td>
<td>OMDB API, Tampermonkey GM API</td>
</tr>
<tr>
<td><strong>Tecnologias Principais</strong></td>
<td>
  <ul>
    <li>Async/Await & Promises</li>
    <li>MutationObserver API</li>
    <li>LocalStorage API</li>
    <li>Event Delegation</li>
    <li>Estruturas de dados Map & WeakSet</li>
  </ul>
</td>
</tr>
<tr>
<td><strong>Estilização</strong></td>
<td>CSS3 com animações e gradientes</td>
</tr>
</table>

## Instalação

### Pré-requisitos

**Passo 1: Instalar um Gerenciador de Userscripts**

Escolha e instale uma das seguintes extensões de navegador:

- **Tampermonkey** (Recomendado)
  - [Chrome](https://chrome.google.com/webstore/detail/tampermonkey/) | [Firefox](https://addons.mozilla.org/pt-BR/firefox/addon/tampermonkey/) | [Edge](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/) | [Safari](https://apps.apple.com/br/app/tampermonkey/id1482490089)
- **Violentmonkey**
  - [Chrome](https://chrome.google.com/webstore/detail/violentmonkey/) | [Firefox](https://addons.mozilla.org/pt-BR/firefox/addon/violentmonkey/) | [Edge](https://microsoftedge.microsoft.com/addons/detail/violentmonkey/)
- **Greasemonkey** (Apenas Firefox)
  - [Firefox](https://addons.mozilla.org/pt-BR/firefox/addon/greasemonkey/)

**Passo 2: Obter Chave API OMDB**

1. Visite [Registro da API OMDB](http://www.omdbapi.com/apikey.aspx)
2. Selecione o plano gratuito (1.000 requisições diárias)
3. Insira seu endereço de email
4. Verifique seu email e ative a chave API

### Instalação do Script

1. Abra a extensão do seu gerenciador de userscripts
2. Clique em "Criar um novo script" ou navegue até o painel
3. Copie todo o conteúdo de `main.js`
4. Cole no editor de scripts
5. Salve o script (Ctrl+S / Cmd+S)
6. Navegue até uma plataforma de streaming suportada
7. Insira sua chave API quando solicitado na primeira execução

## Uso

### Configuração Inicial

Ao visitar pela primeira vez uma plataforma de streaming suportada, um modal de configuração aparecerá solicitando sua chave API OMDB. Insira a chave obtida durante a instalação e clique em "Salvar & Iniciar".

### Comportamento em Execução

1. Navegue até qualquer plataforma de streaming suportada
2. Passe o cursor sobre um card de filme ou série
3. Após um delay de 500ms, badges de avaliação aparecerão adjacentes ao título
4. Avaliações previamente buscadas carregam instantaneamente do cache

### Formato de Exibição de Avaliações

```
Nome do Título ⭐ 8.5 | 🍅 95% | Ⓜ️ 88/100
```

## Configuração

O script pode ser customizado modificando o objeto `CONFIG`:

```javascript
const CONFIG = {
    apiKey: null,                      // Chave API OMDB (definida via modal)
    showMetacritic: true,              // Alternar pontuações Metacritic
    hoverDelay: 500,                   // Delay antes da exibição (milissegundos)
    maxConcurrentRequests: 3,          // Máximo de requisições simultâneas
    cacheExpiry: 24 * 60 * 60 * 1000  // Duração do cache (milissegundos)
};
```

### Opções de Configuração

| Opção | Tipo | Padrão | Descrição |
|--------|------|---------|-------------|
| `apiKey` | String | null | Sua chave API OMDB |
| `showMetacritic` | Boolean | true | Exibir avaliações Metacritic |
| `hoverDelay` | Number | 500 | Milissegundos antes de mostrar avaliações |
| `maxConcurrentRequests` | Number | 3 | Limite de requisições concorrentes |
| `cacheExpiry` | Number | 86400000 | Período de validade do cache (24h padrão) |

## Arquitetura

### Gerenciamento de Estado

A aplicação mantém três estruturas de estado primárias:

```javascript
const state = {
    ratingsCache: new Map(),        // Armazena avaliações buscadas com título como chave
    processedElements: new WeakSet(), // Rastreia elementos DOM processados
    requestQueue: [],                 // Gerencia requisições pendentes à API
    activeRequests: 0                 // Número atual de requisições ativas
};
```

### Componentes Principais

#### Camada de Busca de Dados

- **`fetchRatings(title)`**: Recupera avaliações da API OMDB com cache automático
- **`queueRequest(fn)`**: Gerencia fila de requisições à API com limites de concorrência
- **`loadCache()` / `saveCache()`**: Gerencia persistência no LocalStorage

#### Camada de Manipulação de DOM

- **`extractTitle(element)`**: Extrai títulos de filmes/séries de várias estruturas DOM
- **`createBadge(ratings, inline)`**: Gera elementos de badge de avaliação estilizados
- **`addRatingToElement(element, inline)`**: Insere badges na página

#### Camada de Observadores

- **`handleNetflixModal()`**: MutationObserver para detecção de modal específica da Netflix
- **`observeTitleCards()`**: Sistema de event delegation para exibição de avaliações baseada em hover

### Fluxo de Dados

```
Usuário Hovera → Extrai Título → Verifica Cache → [Hit: Exibe | Miss: Requisição API]
                                                                              ↓
                                                                     Enfileira Requisição
                                                                              ↓
                                                                      Busca da OMDB
                                                                              ↓
                                                                      Atualiza Cache
                                                                              ↓
                                                                      Exibe Avaliação
```

## Limitações Conhecidas

- **Limites de Taxa da API**: Plano gratuito limitado a 1.000 requisições por dia
- **Correspondência de Títulos**: Alguns conteúdos podem não ser encontrados se a nomenclatura diferir do banco de dados OMDB
- **Atualizações de Plataforma**: Mudanças na UI das plataformas de streaming podem requerer atualizações do script
- **Requisito de Hover**: Avaliações só exibem ao passar o mouse (design intencional para reduzir uso da API)
- **Suporte a Idioma Único**: Atualmente otimizado para títulos em inglês


## Licença

Este projeto está licenciado sob a Licença MIT. Veja o arquivo [LICENSE](LICENSE) para detalhes completos.
