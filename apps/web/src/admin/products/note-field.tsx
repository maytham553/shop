import { stockLimits } from '@shop/contracts';
import { TextField } from '../field.tsx';

interface NoteFieldProps {
    readonly label: string;
    readonly value: string;
    readonly onChange: (value: string) => void;
}

export function NoteField({ label, value, onChange }: NoteFieldProps) {
    return (
        <TextField
            label={label}
            maxLength={stockLimits.note}
            autoComplete="off"
            value={value}
            onChange={(event) => {
                onChange(event.target.value);
            }}
        />
    );
}
