import { z } from 'zod';

// Otherwise zod tries once to run a text as code, and the browser reports what our security headers forbid.
z.config({ jitless: true });

export { z };
