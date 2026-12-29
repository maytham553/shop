export async function shareLink(title: string, url: string) {
    try {
        await navigator.share({ title, url });
        return null;
    } catch (error) {
        const isClosedOrStillOpen =
            error instanceof DOMException && ['AbortError', 'InvalidStateError'].includes(error.name);
        if (isClosedOrStillOpen) return null;
    }
    try {
        await navigator.clipboard.writeText(url);
        return 'copied';
    } catch {
        return 'refused';
    }
}
