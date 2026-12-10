"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface InfoItem {
    label: string;
    value: React.ReactNode;
}

interface InfoListProps {
    title?: string;
    items: InfoItem[];
    defaultOpen?: boolean;
}

function InfoRow({ label, value }: InfoItem) {
    return (
        <div className="group flex flex-col gap-1 rounded-md border-b border-border px-4 py-3 transition-colors last:border-0 hover:bg-elevated/60 sm:flex-row sm:items-center">
            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:w-44">
                {label}
            </span>
            <span className="break-all text-sm font-medium text-foreground">{value}</span>
        </div>
    );
}

export default function InfoList({ title, items, defaultOpen = false }: InfoListProps) {
    const [open, setOpen] = useState(defaultOpen);
    const collapsible = Boolean(title);

    return (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
            {title && (
                <button
                    type="button"
                    onClick={() => setOpen((value) => !value)}
                    aria-expanded={open}
                    className={`flex w-full items-center justify-between gap-2 px-5 py-4 text-left transition-colors hover:bg-elevated/60 ${
                        open ? "border-b border-border" : ""
                    }`}
                >
                    <span className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                            {title}
                        </span>
                    </span>
                    <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                            open ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                    />
                </button>
            )}
            {(open || !collapsible) && (
                <div className="px-1 py-1">
                    {items.map((item, i) => (
                        <InfoRow key={i} label={item.label} value={item.value} />
                    ))}
                </div>
            )}
        </div>
    );
}
