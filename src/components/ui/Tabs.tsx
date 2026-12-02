import React from "react";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

/** Compact floating segmented tabs with optional icons. */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  iconOnly = false,
  idPrefix,
  className,
  orientation = "horizontal",
}: {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  iconOnly?: boolean;
  idPrefix?: string;
  className?: string;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <div className={["ui-tabs", iconOnly && "ui-icon-tabs", className].filter(Boolean).join(" ")}
      role="tablist" aria-label={label} aria-orientation={orientation} onKeyDown={event => {
        const current = items.findIndex(item => item.id === value);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
          : event.key === (orientation === "vertical" ? "ArrowUp" : "ArrowLeft") ? (current + items.length - 1) % items.length
          : event.key === (orientation === "vertical" ? "ArrowDown" : "ArrowRight") ? (current + 1) % items.length
          : -1;
        if (next < 0 || !items[next]) return;
        event.preventDefault();
        event.currentTarget.querySelectorAll<HTMLButtonElement>("[role='tab']")[next]?.focus({preventScroll:true});
        onChange(items[next].id);
      }}>
      {items.map((item) => (
        <button
          key={item.id}
          id={idPrefix ? idPrefix + "-tab-" + item.id : undefined}
          type="button"
          role="tab"
          aria-label={iconOnly ? item.label : undefined}
          aria-controls={idPrefix && item.id === value ? idPrefix + "-panel-" + item.id : undefined}
          title={item.label}
          aria-selected={item.id === value}
          tabIndex={item.id === value ? 0 : -1}
          onClick={() => onChange(item.id)}
        >
          {item.icon}
          {!iconOnly && <span>{item.label}</span>}
          {item.badge ? <span className="ui-tab-badge">{item.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}
