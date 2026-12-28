import { use, useState } from 'react';
import {
    createBrowserRouter,
    Link,
    Navigate,
    Outlet,
    RouterProvider,
    ScrollRestoration,
    useNavigation,
    useRevalidator,
    useRouteError,
} from 'react-router';
import { ApiError } from '../shared/api.ts';
import { buttonStyle } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { LoadError, PageMessage } from '../shared/page-message.tsx';
import { Page, SectionsContext, type Section } from './page.tsx';
import { LoadingRows } from './rows.tsx';

function CurrentPage() {
    const { state } = useNavigation();
    return (
        <div className={state === 'loading' ? 'opacity-60 transition-opacity delay-300' : ''}>
            <ScrollRestoration />
            <Outlet />
        </div>
    );
}

function NotFound() {
    const translate = useTranslate();
    const [first] = use(SectionsContext);
    return (
        <Page>
            <PageMessage icon="search" title={translate('missing.title')}>
                {first && (
                    <Link to={first.path} reloadDocument className={buttonStyle('primary')}>
                        {translate(first.title)}
                    </Link>
                )}
            </PageMessage>
        </Page>
    );
}

function PageError() {
    const error = useRouteError();
    const { revalidate, state } = useRevalidator();
    if (error instanceof ApiError && ['not_found', 'invalid_input'].includes(error.code)) return <NotFound />;
    return <Page>{state === 'loading' ? <LoadingRows /> : <LoadError onRetry={() => void revalidate()} />}</Page>;
}

function createRouter(sections: Section[], basename: string) {
    const [first] = sections;
    return createBrowserRouter(
        [
            {
                element: <CurrentPage />,
                errorElement: <PageError />,
                hydrateFallbackElement: (
                    <Page>
                        <LoadingRows />
                    </Page>
                ),
                children: [
                    ...sections.map(({ path, pages }) => ({ id: path, children: pages })),
                    { path: '/', element: first ? <Navigate to={first.path} replace /> : <NotFound /> },
                    { path: '*', element: <NotFound /> },
                ],
            },
        ],
        { basename },
    );
}

interface AdminProps {
    readonly sections: Section[];
    readonly basename: string;
}

export function Admin({ sections, basename }: AdminProps) {
    const [router] = useState(() => createRouter(sections, basename));
    return (
        <SectionsContext value={sections}>
            <RouterProvider router={router} />
        </SectionsContext>
    );
}
