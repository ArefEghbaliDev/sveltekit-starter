<script lang="ts" module>
    import { tv, type VariantProps } from "tailwind-variants";

    export const itemVariants = tv({
        base: "[a]:hover:bg-muted [button]:hover:bg-muted [button]:active:bg-muted [button]:cursor-pointer rounded-md border text-sm text-start group/item flex w-full flex-wrap items-center transition-colors duration-100 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [a]:transition-colors",
        variants: {
            variant: {
                default: "border-transparent",
                outline: "border-border",
                muted: "bg-muted/50 border-transparent",
            },
            size: {
                default: "gap-3.5 px-4 py-3.5",
                sm: "gap-2.5 px-3 py-2.5",
                xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    });

    export type ItemSize = VariantProps<typeof itemVariants>["size"];
    export type ItemVariant = VariantProps<typeof itemVariants>["variant"];
</script>

<script lang="ts">
    import { cn, type WithElementRef } from "#ui/utils.js";
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        child,
        variant,
        size,
        as = "div",
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLElement>> & {
        child?: Snippet<[{ props: Record<string, unknown> }]>;
        variant?: ItemVariant;
        size?: ItemSize;
        as?: "div" | "button";
        type?: "button" | "submit" | "reset";
    } = $props();

    const mergedProps = $derived({
        class: cn(itemVariants({ variant, size }), className),
        "data-slot": "item",
        "data-variant": variant,
        "data-size": size,
        ...restProps,
    });
</script>

{#if child}
    {@render child({ props: mergedProps })}
{:else if as === "button"}
    <button type="button" bind:this={ref} {...mergedProps}>
        {@render mergedProps.children?.()}
    </button>
{:else}
    <div bind:this={ref} {...mergedProps}>
        {@render mergedProps.children?.()}
    </div>
{/if}
