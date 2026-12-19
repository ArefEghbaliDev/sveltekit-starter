import { tv } from "tailwind-variants";

export const badgeVariants = tv({
    base: "rounded-full inline-flex shrink-0 items-center justify-center gap-1 px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3 w-fit",
    variants: {
        variant: {
            default: "bg-secondary text-secondary-foreground",
            primary: "bg-primary text-primary-foreground",
            outline: "border border-border text-muted-foreground",
            muted: "bg-muted text-muted-foreground",
            destructive: "bg-destructive/10 text-destructive",
        },
    },
    defaultVariants: {
        variant: "default",
    },
});
