import logoUrl from '../assets/icons/icon48.png';

export function Logo({ size = 32, title = 'Close & Forget' }: { size?: number; title?: string }) {
  return (
    <span className="logo">
      <img src={logoUrl} width={size} height={size} alt="" />
      <span>{title}</span>
    </span>
  );
}

export function Switch(props: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    />
  );
}
