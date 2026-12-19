import { tv } from "tailwind-variants";

export const buttonVariants = tv({
    base: "focus-visible:border-ring max-w-none prose prose-sm font-medium focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-md border border-transparent bg-clip-padding font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px active:not-aria-[haspopup]:scale-[0.98] group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    variants: {
        variant: {
            default: "bg-primary text-primary-foreground hover:bg-primary/80",
            outline:
                "border border-border text-muted-foreground bg-transparent hover:bg-muted hover:text-foreground dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground shadow-xs",
            secondary:
                "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
            ghost: "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground text-muted-foreground",
            destructive:
                "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
            link: "text-primary underline-offset-4 hover:underline",
            dashed: "bg-transparent border border-zinc-600 border-dashed text-input-foreground hover:bg-background hover:text-foreground",
            accent: "bg-primary/10 text-primary border border-primary hover:bg-primary hover:text-primary-foreground",
        },
        size: {
            default:
                "h-12 gap-2 rounded-lg px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
            xs: "h-6 gap-1 rounded-[min(var(--radius-md),8px)] px-2 text-xs in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
            sm: "h-8 gap-1 rounded-[min(var(--radius-md),10px)] px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 prose-sm",
            lg: "h-14 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
            icon: "size-10 rounded-full",
            "icon-xs": "size-6 rounded-full in-data-[slot=button-group]:rounded-md",
            "icon-sm": "size-8 rounded-full in-data-[slot=button-group]:rounded-md",
            "icon-lg": "size-12 rounded-lg",
        },
    },
    defaultVariants: {
        variant: "default",
        size: "default",
    },
});
