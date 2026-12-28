import { productLimits } from '@shop/contracts';
import { useId, type ComponentProps } from 'react';
import { errorText } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Picture } from '../../shared/picture.tsx';
import { inputStyle } from '../field.tsx';
import { pictureDropStyle } from '../picture-field.tsx';
import { PictureInput } from '../picture-input.tsx';
import { rowsStyle } from '../rows.tsx';
import { useSaving } from '../saving.tsx';
import {
    addOption,
    changeOption,
    emptyColor,
    emptyValue,
    isRepeated,
    live,
    removeOption,
    type ColorDraft,
    type ValueDraft,
} from './draft.ts';

interface OptionsProps<T extends ValueDraft> {
    readonly options: T[];
    readonly onChange: (change: (options: T[]) => T[]) => void;
}

interface OptionProps<T extends ValueDraft> extends OptionsProps<T> {
    readonly option: T;
}

type NameInputProps = OptionProps<ValueDraft> &
    Pick<ComponentProps<'input'>, 'aria-label' | 'placeholder' | 'maxLength' | 'required' | 'className' | 'autoFocus'>;

function NameInput({ option, options, onChange, ...input }: Readonly<NameInputProps>) {
    const translate = useTranslate();
    const problem = isRepeated(options, option) ? translate('item.name.used') : '';
    return (
        <input
            ref={(element) => {
                element?.setCustomValidity(problem);
            }}
            dir="auto"
            autoComplete="off"
            aria-invalid={problem !== ''}
            pattern=".*\S.*"
            value={option.name}
            disabled={option.deleted}
            onChange={(event) => {
                const name = event.target.value;
                onChange((current) => changeOption(current, option.key, { name }));
            }}
            {...input}
        />
    );
}

interface ColorProps extends OptionProps<ColorDraft> {
    readonly upload: (file: File) => Promise<string>;
}

function Color({ option, options, upload, onChange }: ColorProps) {
    const translate = useTranslate();
    const id = useId();
    const uploading = useSaving();
    const { key, picture, deleted } = option;
    const only = live(options).length === 1;
    const isFirstPicture = options.length === 1 && !picture;

    const input = (
        <PictureInput
            aria-label={translate(picture ? 'item.picture.change' : 'pick.image')}
            aria-describedby={`${id}-error`}
            missing={!picture}
            disabled={deleted}
            uploading={uploading}
            upload={upload}
            onChange={(path) => {
                onChange((current) => changeOption(current, key, { picture: path }));
            }}
        />
    );

    return (
        <li className={isFirstPicture ? '' : 'py-3'}>
            {isFirstPicture ? (
                <div className={pictureDropStyle}>
                    {input}
                    <Icon name="image" />
                    <span role="status">{translate(uploading.busy ? 'picture.uploading' : 'pick.image')}</span>
                </div>
            ) : (
                <div className={`flex items-center gap-3 ${deleted ? '*:not-last:opacity-45' : ''}`}>
                    <div className="relative flex-none rounded-md has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                        {input}
                        {picture ? (
                            <Picture path={picture} alt="" use="thumb" />
                        ) : (
                            <span className="grid size-16 place-items-center rounded-md border border-dashed border-muted text-muted">
                                <Icon name="image" />
                            </span>
                        )}
                    </div>
                    <NameInput
                        option={option}
                        options={options}
                        aria-label={translate('item.color.name')}
                        placeholder={translate('item.color.name')}
                        maxLength={productLimits.colorName}
                        required={!only}
                        className={`${inputStyle} min-w-0 flex-1`}
                        onChange={(change) => {
                            onChange((current) => change(current) as ColorDraft[]);
                        }}
                    />
                    {deleted && (
                        <Button
                            onClick={() => {
                                onChange((current) => changeOption(current, key, { deleted: false }));
                            }}
                        >
                            {translate('restore')}
                        </Button>
                    )}
                    {!deleted && !only && (
                        <Button
                            kind="icon"
                            aria-label={translate('item.color.delete')}
                            onClick={() => {
                                onChange((current) => removeOption(current, option));
                            }}
                        >
                            <Icon name="trash" />
                        </Button>
                    )}
                </div>
            )}
            {!isFirstPicture && uploading.busy && (
                <p role="status" className="mt-1.5 text-sm text-muted">
                    {translate('picture.uploading')}
                </p>
            )}
            {uploading.error !== null && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-danger">
                    {errorText(uploading.error, translate)}
                </p>
            )}
        </li>
    );
}

export function ColorsField({ options, upload, onChange }: Omit<ColorProps, 'option'>) {
    const translate = useTranslate();
    const [first] = options;
    const isFirstPicture = options.length === 1 && !first?.picture;
    return (
        <fieldset className="min-w-0">
            <legend className="mb-1.5 font-medium">{translate('item.pictures')}</legend>
            <ul className={isFirstPicture ? '' : rowsStyle}>
                {options.map((option) => (
                    <Color key={option.key} option={option} options={options} upload={upload} onChange={onChange} />
                ))}
            </ul>
            <div className="mt-4 mb-1.5">
                <Button
                    disabled={live(options).length >= productLimits.colors}
                    onClick={() => {
                        onChange((current) => addOption(current, emptyColor));
                    }}
                >
                    <Icon name="plus" />
                    {translate('item.color.add')}
                </Button>
            </div>
            <p className="text-sm text-muted">{translate('item.pictures.hint')}</p>
        </fieldset>
    );
}

function Value({ option, options, onChange }: OptionProps<ValueDraft>) {
    const translate = useTranslate();
    const { key, id, name, deleted } = option;
    return (
        <li className="inline-flex max-w-full min-h-12 items-center rounded-md border border-edge bg-paper ps-4 font-medium">
            {id === undefined ? (
                <NameInput
                    option={option}
                    options={options}
                    aria-label={translate('item.value.add')}
                    maxLength={productLimits.optionName}
                    required
                    autoFocus
                    className="w-20 self-stretch text-page-start aria-invalid:text-danger"
                    onChange={onChange}
                />
            ) : (
                <bdi className={`min-w-0 wrap-anywhere ${deleted ? 'opacity-45' : ''}`}>{name}</bdi>
            )}
            {deleted ? (
                <button
                    type="button"
                    className="min-h-12 px-5 font-medium text-accent"
                    onClick={() => {
                        onChange((current) => changeOption(current, key, { deleted: false }));
                    }}
                >
                    {translate('restore')}
                </button>
            ) : (
                <Button
                    kind="icon"
                    aria-label={`${translate('remove')} ${name}`}
                    onClick={() => {
                        onChange((current) => removeOption(current, option));
                    }}
                >
                    <Icon name="trash" />
                </Button>
            )}
        </li>
    );
}

export function ValuesField({ options, onChange }: OptionsProps<ValueDraft>) {
    const translate = useTranslate();
    return (
        <div className="grid gap-4">
            {options.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                    {options.map((option) => (
                        <Value key={option.key} option={option} options={options} onChange={onChange} />
                    ))}
                </ul>
            )}
            <div>
                <Button
                    disabled={live(options).length >= productLimits.values}
                    onClick={() => {
                        onChange((current) => addOption(current, emptyValue));
                    }}
                >
                    <Icon name="plus" />
                    {translate('item.value.add')}
                </Button>
            </div>
        </div>
    );
}
