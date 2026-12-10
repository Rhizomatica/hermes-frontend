"use client";

interface InfoItem {
    label: string;
    value: React.ReactNode;
}

interface InfoListProps {
    title?: string;
    items: InfoItem[];
    /** Stack each label above its value; better for narrow dashboard cards. */
    stacked?: boolean;
}

function InfoRow({
    label,
    value,
    stacked = false,
}: InfoItem & { stacked?: boolean }) {
    return (
        <div
            className={`group flex flex-col gap-1 border-b border-border px-4 py-3 transition-colors last:border-0 hover:bg-elevated/60 ${
                stacked ? '' : 'sm:flex-row sm:items-center'
            }`}
        >
            <span
                className={`shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground ${
                    stacked ? '' : 'sm:w-44'
                }`}
            >
                {label}
            </span>
            <span className="break-all text-sm font-medium text-foreground">{value}</span>
        </div>
    );
}

/** Static definition-list card used by the dashboard panels. */
export default function InfoList({ title, items, stacked = false }: InfoListProps) {
    return (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
            {title && (
                <div className="flex items-center gap-2 border-b border-border px-5 py-3">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        {title}
                    </h2>
                </div>
            )}
            <div className="px-1 py-1">
                {items.map((item, i) => (
                    <InfoRow key={i} label={item.label} value={item.value} stacked={stacked} />
                ))}
            </div>
        </section>
    );
}
