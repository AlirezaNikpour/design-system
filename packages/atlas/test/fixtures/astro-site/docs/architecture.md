# Architecture

Every page follows the same layered flow:

`content → schema → src/lib/content.ts → route → template → section → UI primitive`

Keep data loading inside `src/lib`.
