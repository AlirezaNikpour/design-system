export {
  PRIMITIVE_TOKENS,
  PRIMITIVE_BY_VAR,
  type PrimitiveTokenDefinition,
  type TokenCategory,
} from './tokens/primitives.js';

export {
  SEMANTIC_TOKEN_SCHEMA,
  BASE_SEMANTIC_TOKENS,
  type SemanticTokenMeta,
  type SemanticTokenVar,
  type SemanticTokenMap,
} from './tokens/semantic.js';

export { THEME_DEFINITIONS, type ThemeDefinition, type ThemeId } from './tokens/themes.js';

export { PRIMITIVES_CSS, SEMANTIC_CSS, THEME_CSS_BY_ID } from './generated/css-strings.js';

import catalogJson from './generated/tokens-catalog.json' with { type: 'json' };

export const TOKEN_CATALOG = catalogJson;
