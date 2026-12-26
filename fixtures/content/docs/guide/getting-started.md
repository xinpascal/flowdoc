---
title: Getting started
description: Create your first documentation site.
order: 1
---

## Install

Install the CLI and point it at your content directory.

```mermaid
sequenceDiagram
  participant User
  participant CLI
  participant Pele
  User->>CLI: docs-cli build content
  CLI->>Pele: render Mermaid source
  Pele-->>CLI: SVG
  CLI-->>User: web, PDF, DOCX
```

## Content layout

Docs live under `docs/`, and the home page lives under `pages/index.md`.
