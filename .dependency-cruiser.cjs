const modules = '^apps/api/src/modules/';

const allowedImports = {
    settings: [],
    users: [],
    inventory: [],
    catalog: ['inventory', 'settings', 'users'],
    orders: ['catalog', 'inventory', 'settings', 'users'],
    expenses: ['settings', 'users'],
    reports: ['catalog', 'expenses', 'inventory', 'orders', 'settings', 'users'],
    auth: ['users'],
};

const importDirection = Object.entries(allowedImports).map(([name, allowed]) => ({
    name: `import-direction-${name}`,
    comment: 'See "Import direction between modules" in Docs/Architecture.md.',
    severity: 'error',
    from: { path: `^apps/api/src/(modules/)?${name}/` },
    to: {
        path: '^apps/api/src/(modules/[^/]+|auth)/',
        pathNot: [`^apps/api/src/(modules/)?(${[name, ...allowed].join('|')})/`, `${modules}[^/]+/schema\\.ts$`],
    },
}));

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
    forbidden: [
        ...importDirection,
        { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
        { name: 'no-unresolved', severity: 'error', from: {}, to: { couldNotResolve: true } },
        {
            name: 'module-front-door',
            comment: 'A module is used through its index.ts only.',
            severity: 'error',
            from: { path: `${modules}([^/]+)/`, pathNot: '/schema\\.ts$' },
            to: { path: `${modules}[^/]+/`, pathNot: [`${modules}$1/`, `${modules}[^/]+/index\\.ts$`] },
        },
        {
            name: 'schema-imports-schemas-only',
            comment: 'A schema.ts may import the schema.ts of another module, for a foreign key.',
            severity: 'error',
            from: { path: `${modules}([^/]+)/schema\\.ts$` },
            to: { path: `${modules}[^/]+/`, pathNot: [`${modules}$1/`, `${modules}[^/]+/schema\\.ts$`] },
        },
        {
            name: 'module-front-door-from-outside',
            comment: 'A module is used through its index.ts only.',
            severity: 'error',
            from: { path: '^apps/api/src/', pathNot: modules },
            to: { path: `${modules}[^/]+/`, pathNot: `${modules}[^/]+/index\\.ts$` },
        },
        {
            name: 'module-keeps-its-tables',
            comment: 'index.ts offers functions, not tables.',
            severity: 'error',
            from: { path: `${modules}[^/]+/index\\.ts$` },
            to: { path: '/schema\\.ts$' },
        },
        {
            name: 'logic-without-http',
            comment: 'Only routes.ts knows about Hono.',
            severity: 'error',
            from: { path: modules, pathNot: `${modules}[^/]+/routes\\.ts$` },
            to: { path: 'node_modules/(hono|@hono)/' },
        },
        {
            name: 'routes-without-database',
            comment: 'routes.ts calls the logic of its module. It does not query.',
            severity: 'error',
            from: { path: `${modules}[^/]+/routes\\.ts$` },
            to: { path: ['/schema\\.ts$', 'node_modules/(drizzle-orm|pg)/'] },
        },
        {
            name: 'api-without-development-code',
            comment: 'The test sign-in and the sample data never reach production.',
            severity: 'error',
            from: { path: '^apps/api/src/' },
            to: { path: '^apps/api/(dev|seed|test)/' },
        },
        {
            name: 'web-uses-api-types-only',
            comment: 'The web app may import only types from the API.',
            severity: 'error',
            from: { path: '^apps/web/' },
            to: { path: '^apps/api/', dependencyTypesNot: ['type-only'] },
        },
        {
            name: 'web-without-database',
            severity: 'error',
            from: { path: '^apps/web/' },
            to: { path: 'node_modules/(drizzle-orm|pg)/' },
        },
        {
            name: 'store-without-admin',
            comment: 'The customer bundle stays separate and small.',
            severity: 'error',
            from: { path: '^apps/web/src/(store|shared)/' },
            to: { path: ['^apps/web/src/admin/', 'node_modules/react-router/'] },
        },
        {
            name: 'dev-page-stays-in-development',
            severity: 'error',
            from: { path: '^apps/web/src/(store|admin|shared)/' },
            to: { path: '^apps/web/src/dev/' },
        },
        {
            name: 'admin-without-store',
            severity: 'error',
            from: { path: '^apps/web/src/(admin|shared)/' },
            to: { path: '^apps/web/src/store/' },
        },
        {
            name: 'packages-without-apps',
            severity: 'error',
            from: { path: '^packages/' },
            to: { path: '^apps/' },
        },
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        exclude: { path: '^apps/[^/]+/dist/' },
        tsPreCompilationDeps: true,
        combinedDependencies: true,
        tsConfig: { fileName: 'tsconfig.json' },
        enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'types', 'default'] },
    },
};
