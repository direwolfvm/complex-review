import type { FieldErrorProps, FieldTemplateProps } from '@rjsf/utils';

/**
 * RJSF templates that follow the PIC Design System: required-field messages
 * sit above the field with an icon and words. RJSF only shows them after the
 * person tries to continue.
 */
export function FieldErrorAbove({ errors, fieldPathId }: FieldErrorProps) {
  const list = (errors || []).filter(Boolean);
  if (list.length === 0) return null;
  return (
    <div id={`${fieldPathId.$id}__error`} role="alert" className="field-error-above">
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white"
      >
        !
      </span>
      <span>
        {list.map((e, i) => (
          <span key={i} className="block">
            {e}
          </span>
        ))}
      </span>
    </div>
  );
}

export function FieldTemplate(props: FieldTemplateProps) {
  const { id, classNames, style, label, required, description, rawErrors, errors, help, children, displayLabel, hidden } = props;
  if (hidden) return <div className="hidden">{children}</div>;
  const hasError = Boolean(rawErrors && rawErrors.length);
  return (
    <div className={`${classNames ?? ''} ${hasError ? 'has-error' : ''} mb-5`} style={style}>
      {displayLabel && label && (
        <label htmlFor={id}>
          {label}
          {required && (
            <span className="text-error-dark" aria-hidden="true">
              {' '}*
            </span>
          )}
          {required && <span className="sr-only"> (required)</span>}
        </label>
      )}
      {displayLabel && description}
      {errors}
      {children}
      {help}
    </div>
  );
}

export const pdsTemplates = { FieldTemplate, FieldErrorTemplate: FieldErrorAbove };
