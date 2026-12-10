interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}

export default function SearchInput({ value, onChange, placeholder, autoFocus }: SearchInputProps) {
  return (
    <div className="shrink-0 border-b border-border bg-card px-4 py-2">
      <input
        autoFocus={autoFocus}
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-input bg-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:ring-2 focus:ring-ring"
      />
    </div>
  );
}
