const modules = '^apps/api/src/modules/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
    forbidden: [
        { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
        { name: 'no-unresolved', severity: 'error', from: {}, to: { couldNotResolve: true } },
        {
            name: 'module-front-door',
            comment: 'A module is used through its index.ts only.',
            severity: 'error',
            from: { path: `${modules}([^/]+)/` },
            to: { path: `${modules}[^/]+/`, pathNot: [`${modules}$1/`, `${modules}[^/]+/index\\.ts$`] },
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
            name: 'web-uses-api-types-only',
            comment: 'The web app may import only the App type from the API.',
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
            to: { path: '^apps/web/src/admin/' },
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
