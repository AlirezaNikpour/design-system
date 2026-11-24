import stylelint from 'stylelint';

const ruleName = 'agency/require-semantic-tokens';
const messages = stylelint.utils.ruleMessages(ruleName, {
  hardcoded: (prop, value) =>
    `Property "${prop}" uses hardcoded value "${value}". Use a semantic design token var(--...) instead.`,
  primitiveLeak: (prop, value) =>
    `Property "${prop}" references primitive token "${value}". Components and pages must consume semantic tokens exclusively.`,
});

const COLOR_PROPS = new Set([
  'color',
  'background',
  'background-color',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline',
  'outline-color',
  'fill',
  'stroke',
  'box-shadow',
  'text-decoration-color',
]);

const SPACING_PROPS = new Set([
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'margin-inline',
  'margin-block',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'padding-inline',
  'padding-block',
  'gap',
  'row-gap',
  'column-gap',
]);

const RADIUS_PROPS = new Set([
  'border-radius',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
]);

const MOTION_DURATION_PROPS = new Set(['transition-duration', 'animation-duration']);
const MOTION_EASE_PROPS = new Set(['transition-timing-function', 'animation-timing-function']);

const STRUCTURAL_KEYWORDS = new Set([
  '0',
  'none',
  'auto',
  'inherit',
  'initial',
  'unset',
  'revert',
  'transparent',
  'currentColor',
  'currentcolor',
  'normal',
]);

const HEX_OR_FUNC_COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/i;
const UNIT_LITERAL_RE = /^-?\d*\.?\d+(?:px|rem|em|pt|ch|vw|vh|vmin|vmax)$/i;

/**
 * Strip `var(...)`, `calc(...)`, `clamp(...)`, `min(...)`, `max(...)` safely when checking token usage.
 */
function hasTokenVar(value) {
  return /\bvar\(--[a-z0-9-]+/i.test(value);
}

function usesPrimitiveVar(value) {
  return /\bvar\(--primitive-[a-z0-9-]+/i.test(value);
}

function splitCssList(value) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of value.trim()) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ' ' || ch === ',') && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

const plugin = stylelint.createPlugin(ruleName, (primaryOption) => {
  return (root, result) => {
    const validOptions = stylelint.utils.validateOptions(result, ruleName, {
      actual: primaryOption,
      possible: [true, false],
    });
    if (!validOptions || !primaryOption) return;

    root.walkDecls((decl) => {
      const prop = decl.prop.toLowerCase();
      const value = decl.value.trim();

      // Custom property declarations (--foo: ...) inside component styles may alias semantic tokens,
      // but must never reference --primitive-* directly.
      if (prop.startsWith('--')) {
        if (usesPrimitiveVar(value)) {
          stylelint.utils.report({
            message: messages.primitiveLeak(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
        return;
      }

      if (usesPrimitiveVar(value)) {
        stylelint.utils.report({
          message: messages.primitiveLeak(prop, value),
          node: decl,
          result,
          ruleName,
        });
        return;
      }

      const tokens = splitCssList(value);

      if (COLOR_PROPS.has(prop)) {
        if (HEX_OR_FUNC_COLOR_RE.test(value)) {
          // Allow color-mix() / rgba() only when referencing semantic CSS custom properties
          if (!hasTokenVar(value)) {
            stylelint.utils.report({
              message: messages.hardcoded(prop, value),
              node: decl,
              result,
              ruleName,
            });
          }
        } else if (
          prop !== 'box-shadow' &&
          prop !== 'border' &&
          prop !== 'border-top' &&
          prop !== 'border-right' &&
          prop !== 'border-bottom' &&
          prop !== 'border-left' &&
          prop !== 'outline' &&
          !hasTokenVar(value) &&
          !tokens.every((t) => STRUCTURAL_KEYWORDS.has(t))
        ) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        } else if (
          prop === 'box-shadow' &&
          !hasTokenVar(value) &&
          !STRUCTURAL_KEYWORDS.has(value)
        ) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
        return;
      }

      if (prop === 'font-family' || prop === 'font-size') {
        if (!STRUCTURAL_KEYWORDS.has(value) && !hasTokenVar(value)) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
        return;
      }

      if (SPACING_PROPS.has(prop)) {
        for (const token of tokens) {
          if (STRUCTURAL_KEYWORDS.has(token)) continue;
          if (/^var\(--/.test(token)) continue;
          if (/^(?:calc|min|max|clamp)\(/.test(token) && hasTokenVar(token)) continue;
          if (UNIT_LITERAL_RE.test(token)) {
            stylelint.utils.report({
              message: messages.hardcoded(prop, value),
              node: decl,
              result,
              ruleName,
            });
            break;
          }
        }
        return;
      }

      if (RADIUS_PROPS.has(prop)) {
        for (const token of tokens) {
          if (STRUCTURAL_KEYWORDS.has(token) || token === '50%') continue;
          if (/^var\(--/.test(token)) continue;
          if (UNIT_LITERAL_RE.test(token)) {
            stylelint.utils.report({
              message: messages.hardcoded(prop, value),
              node: decl,
              result,
              ruleName,
            });
            break;
          }
        }
        return;
      }

      if (prop === 'z-index') {
        if (
          !STRUCTURAL_KEYWORDS.has(value) &&
          value !== '1' &&
          value !== '-1' &&
          !hasTokenVar(value)
        ) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
        return;
      }

      if (MOTION_DURATION_PROPS.has(prop)) {
        if (value !== '0s' && value !== '0ms' && value !== '0' && !hasTokenVar(value)) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
        return;
      }

      if (MOTION_EASE_PROPS.has(prop)) {
        if (!STRUCTURAL_KEYWORDS.has(value) && value !== 'linear' && !hasTokenVar(value)) {
          stylelint.utils.report({
            message: messages.hardcoded(prop, value),
            node: decl,
            result,
            ruleName,
          });
        }
      }
    });
  };
});

plugin.ruleName = ruleName;
export default plugin;
