import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LocaleProvider, ShopContext } from '../src/shared/context.tsx';
import { loadLocale } from '../src/shared/locale.ts';
import { Money } from '../src/shared/money.tsx';
import { LoadError } from '../src/shared/page-message.tsx';

const shop = { name: 'Shop', currency: 'IQD', currencyDecimals: 0, timeZone: 'Asia/Baghdad' };

it('renders translated pieces without a browser', async () => {
    const locale = await loadLocale('ar');
    const html = renderToString(
        <LocaleProvider locale={locale}>
            <ShopContext value={shop}>
                <Money amount={96_000} />
                <LoadError onRetry={() => undefined} />
            </ShopContext>
        </LocaleProvider>,
    );
    expect(locale.dir).toBe('rtl');
    expect(html).toContain('96,000');
    expect(html).toContain(locale.translate('error.title'));
});
