import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const letters = String.raw`/[A-Za-z\u0600-\u06FF]/`;
const physicalClass = String.raw`/(^|[\s:!-])((m|p|scroll-m|scroll-p)[lr]-|(left|right)-[\d[]|(text|float|clear)-(left|right)(\s|$)|(border|rounded)-[tb]?[lr](-|\s|$))/`;

export default defineConfig(
    { ignores: ['.claude/worktrees/**', 'Design/**', '**/dist/**', '**/node_modules/**', '.dependency-cruiser.cjs'] },
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    tseslint.configs.strictTypeChecked,
    sonarjs.configs.recommended,
    {
        languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
        rules: {
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/no-import-type-side-effects': 'error',
            '@typescript-eslint/no-floating-promises': ['error', { checkThenables: true }],
        },
    },
    {
        files: ['apps/api/src/**/*.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector:
                        ':matches(ImportSpecifier[imported.name=/^pg(Enum|Schema)$/], CallExpression[callee.property.name="enum"][callee.object.name!="z"])',
                    message: 'Store enums as text and define their values in packages/contracts.',
                },
                {
                    selector:
                        'CallExpression:matches([callee.name=/^(real|doublePrecision|numeric|decimal|money)$/], [callee.property.name=/^(real|doublePrecision|numeric|decimal|money)$/])',
                    message: 'Store money as whole numbers in the smallest unit of the currency.',
                },
                {
                    selector:
                        'CallExpression:matches([callee.name="timestamp"], [callee.property.name="timestamp"]):not(:has(Property[key.name="withTimezone"][value.value=true]))',
                    message: 'Use timestamp({ withTimezone: true }).',
                },
                {
                    selector:
                        'CallExpression[callee.property.name="delete"][callee.object.name=/^(db|tx|trx|database|transaction)$/]:not([arguments.0.name=/^(sessions|categories)$/])',
                    message: 'Use a soft delete: set deletedAt. Only sessions and categories are deleted.',
                },
                {
                    selector:
                        'TaggedTemplateExpression[tag.name="sql"] TemplateElement[value.raw=/\\bdelete\\s+from\\b/i]',
                    message: 'Use a soft delete: set deletedAt.',
                },
                {
                    selector: 'MemberExpression[object.name="sql"][property.name="raw"]',
                    message: 'sql.raw skips parameters. Use the sql template or the query builder.',
                },
                {
                    selector:
                        'CallExpression[callee.property.name=/^(execute|query)$/] > :matches(TemplateLiteral, BinaryExpression).arguments',
                    message: 'This text skips parameters. Use the sql template or the query builder.',
                },
            ],
        },
    },
    {
        files: ['apps/web/src/**'],
        rules: { 'no-restricted-globals': ['error', 'process', 'Buffer', 'global', 'require'] },
    },
    {
        files: ['apps/web/**/*.tsx'],
        extends: [reactHooks.configs.flat.recommended],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: `:matches(JSXText, JSXElement > JSXExpressionContainer > Literal, JSXElement > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression) > Literal, JSXAttribute[name.name=/^(placeholder|title|alt|aria-label|label|hint|error|body|confirm)$/] > Literal)[value=${letters}]`,
                    message: 'Put this text in packages/locales and use translate().',
                },
                {
                    selector: `:matches(Literal[value=${physicalClass}], TemplateElement[value.raw=${physicalClass}])`,
                    message: 'Use start/end classes such as ms-, pe- or text-start, so both directions work.',
                },
                {
                    selector: 'JSXAttribute[name.name="style"] Property[key.name=/(Left|Right)$|^(left|right)$/]',
                    message: 'Use start/end properties such as marginInlineStart, so both directions work.',
                },
            ],
        },
    },
);
