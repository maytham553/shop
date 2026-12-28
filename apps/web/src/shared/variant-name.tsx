interface VariantNameProps {
    readonly name: string;
    readonly label: string;
}

export function VariantName({ name, label }: VariantNameProps) {
    return (
        <>
            <div className="font-medium wrap-anywhere">
                <bdi>{name}</bdi>
            </div>
            {label && (
                <div className="wrap-anywhere text-muted">
                    <bdi>{label}</bdi>
                </div>
            )}
        </>
    );
}
