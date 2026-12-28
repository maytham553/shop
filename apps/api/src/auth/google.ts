import { OAuth2Client } from 'google-auth-library';
import { AppError } from '../errors.ts';
import type { GoogleAccount } from '../modules/users/index.ts';

export function googleClient(clientId: string, clientSecret: string, siteUrl: string) {
    return new OAuth2Client({
        clientId,
        clientSecret,
        redirectUri: `${siteUrl}/api/public/auth/google/callback`,
        transporterOptions: { timeout: 5000 },
    });
}

export async function readGoogleAccount(google: OAuth2Client, code: string): Promise<GoogleAccount> {
    // The library's own errors hold the code, the token or the email, so they never reach the log.
    const { tokens } = await google.getToken(code).catch((error: unknown) => {
        throw new Error(`Google refused the sign-in code: ${String(error)}`);
    });
    if (!tokens.id_token) throw new Error('Google sent no id token');
    const ticket = await google.verifyIdToken({ idToken: tokens.id_token }).catch(() => {
        throw new Error('The id token from Google could not be verified');
    });
    const account = ticket.getPayload();
    if (!account?.email || !account.email_verified) throw new AppError('account_not_found');
    return { googleId: account.sub, email: account.email.toLowerCase(), name: account.name ?? null };
}
