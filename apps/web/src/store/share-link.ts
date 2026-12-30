export async function shareLink(title: string, url: string) {
    try {
        await navigator.share({ title, url });
        return false;
    } catch (error) {
        const isClosedOrStillOpen =
            error instanceof DOMException && ['AbortError', 'InvalidStateError'].includes(error.name);
        if (isClosedOrStillOpen) return false;
    }
    try {
        await navigator.clipboard.writeText(url);
        return true;
    } catch {
        return false;
    }
}
