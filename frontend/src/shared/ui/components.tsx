import {
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`ui-button ui-button--${variant} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <span className="ui-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

interface CardProps extends HTMLAttributes<HTMLElement> {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

export function Card({
  title,
  description,
  actions,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <section {...props} className={`ui-card ${className}`.trim()}>
      {(title || description || actions) && (
        <header className="ui-card__header">
          <div>
            {title && <h2 className="ui-card__title">{title}</h2>}
            {description && (
              <p className="ui-card__description">{description}</p>
            )}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        className={`ui-input ${className}`.trim()}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={[hintId, errorId, props["aria-describedby"]]
          .filter(Boolean)
          .join(" ") || undefined}
      />
      {hint && (
        <span className="ui-hint" id={hintId}>
          {hint}
        </span>
      )}
      {error && (
        <span className="ui-error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Select({
  label,
  hint,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;

  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={selectId}>
        {label}
      </label>
      <select
        {...props}
        id={selectId}
        className={`ui-select ${className}`.trim()}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={[hintId, errorId, props["aria-describedby"]]
          .filter(Boolean)
          .join(" ") || undefined}
      >
        {children}
      </select>
      {hint && (
        <span className="ui-hint" id={hintId}>
          {hint}
        </span>
      )}
      {error && (
        <span className="ui-error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  idPrefix: string;
  ariaLabel?: string;
  onChange: (id: string) => void;
}

export function Tabs({
  items,
  activeId,
  idPrefix,
  ariaLabel = "Alignment mode",
  onChange,
}: TabsProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      onChange(items[nextIndex].id);
      buttonRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="ui-tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const selected = item.id === activeId;
        return (
          <button
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            key={item.id}
            id={`${idPrefix}-tab-${item.id}`}
            type="button"
            className={`ui-tab ${selected ? "ui-tab--active" : ""}`}
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

type StatusKind = "online" | "offline" | "connecting";

interface StatusPillProps {
  status: StatusKind;
  children: ReactNode;
}

export function StatusPill({ status, children }: StatusPillProps) {
  return (
    <span className={`ui-status-pill ui-status-pill--${status}`}>
      <span className="ui-status-pill__dot" aria-hidden="true" />
      {children}
    </span>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
}: EmptyStateProps) {
  return (
    <div className="ui-empty-state">
      {icon && <div className="ui-empty-state__icon">{icon}</div>}
      <h2>{title}</h2>
      <p>{description}</p>
      {actions && <div className="ui-empty-state__actions">{actions}</div>}
    </div>
  );
}

interface DropzoneProps {
  accept?: string;
  file: File | null;
  onFileSelect: (file: File) => void;
  onFileRejected?: (file: File) => void;
  onRemove: () => void;
  disabled?: boolean;
  label: string;
  description: string;
  buttonLabel?: string;
}

export function Dropzone({
  accept,
  file,
  onFileSelect,
  onFileRejected,
  onRemove,
  disabled = false,
  label,
  description,
  buttonLabel = "Choose file",
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function selectFile(selected: File | undefined) {
    if (!selected) {
      return;
    }

    if (accept) {
      const accepted = accept.split(",").some((entry) => {
        const rule = entry.trim().toLowerCase();
        if (rule.startsWith(".")) {
          return selected.name.toLowerCase().endsWith(rule);
        }
        if (rule.endsWith("/*")) {
          return selected.type.toLowerCase().startsWith(rule.slice(0, -1));
        }
        return selected.type.toLowerCase() === rule;
      });

      if (!accepted) {
        onFileRejected?.(selected);
        return;
      }
    }

    onFileSelect(selected);
  }

  function formatFileSize(size: number) {
    if (size < 1024) {
      return `${size} B`;
    }
    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`;
    }
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div
      className={`ui-dropzone ${
        file ? "ui-dropzone--has-file" : "ui-dropzone--empty"
      } ${isDragging ? "ui-dropzone--active" : ""} ${
        disabled ? "ui-dropzone--disabled" : ""
      }`.trim()}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) {
          setIsDragging(true);
        }
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        if (!disabled) {
          selectFile(event.dataTransfer.files[0]);
        }
      }}
    >
      <input
        ref={inputRef}
        className="ui-dropzone__input"
        type="file"
        accept={accept}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => {
          selectFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      {file ? (
        <div className="ui-dropzone__file">
          <div>
            <strong>{file.name}</strong>
            <span>{formatFileSize(file.size)}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`Remove ${file.name}`}
          >
            Remove
          </Button>
        </div>
      ) : (
        <>
          <span className="ui-dropzone__mark" aria-hidden="true">
            +
          </span>
          <div>
            <strong>{label}</strong>
            <p>{description}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {buttonLabel}
          </Button>
        </>
      )}
    </div>
  );
}

type ToastVariant = "success" | "error" | "info" | "warning";

interface ToastProps {
  variant: ToastVariant;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  onDismiss?: () => void;
}

export function Toast({
  variant,
  title,
  children,
  actions,
  onDismiss,
}: ToastProps) {
  return (
    <div
      className={`ui-toast ui-toast--${variant}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <div className="ui-toast__content">
        <strong>{title}</strong>
        {children && <p>{children}</p>}
        {actions && <div className="ui-toast__actions">{actions}</div>}
      </div>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          className="ui-toast__dismiss"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          ×
        </Button>
      )}
    </div>
  );
}

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div>
        {eyebrow && <p className="ui-page-header__eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        <p className="ui-page-header__description">{description}</p>
      </div>
      {actions && <div className="ui-page-header__actions">{actions}</div>}
    </header>
  );
}
