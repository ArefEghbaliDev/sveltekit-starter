import { tv } from "tailwind-variants";

export const tabsListVariants = tv({
    base: "rounded-lg p-0.75 group-data-horizontal/tabs:min-h-9 [&_button]:bg-transparent data-[variant=line]:rounded-none group/tabs-list flex w-fit items-center justify-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
    variants: {
        variant: {
            default:
                "bg-muted [&_button]:data-[state=active]:bg-primary [&_button]:data-active:text-primary-foreground [&_button]:data-active:border-primary",
            contained:
                "bg-muted [&_button]:data-[state=active]:bg-primary [&_button]:data-[state=active]:text-primary-foreground rounded-md border p-1 w-fit [&_button]:rounded-md [&_button]:px-4 [&_button]:h-10",
            line: "gap-1 w-full bg-transparent [&_button]:flex-1 [&_button]:rounded-none [&_button]:border-0 [&_button]:border-b-2 [&_button]:border-border [&_button]:data-active:border-b-primary [&_button]:data-active:text-primary [&_button]:border-b-solid",
        },
    },
    defaultVariants: {
        variant: "default",
    },
});
