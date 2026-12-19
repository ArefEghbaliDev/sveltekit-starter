<script lang="ts" module>
    import { badgeVariants } from "./badge-variants.ts";
</script>

<script lang="ts">
    import { cn, type WithElementRef } from "../../../utils.ts";
    import type { HTMLAttributes } from "svelte/elements";
    import type { VariantProps } from "tailwind-variants";

    export type BadgeProps = WithElementRef<HTMLAttributes<HTMLSpanElement>> & VariantProps<typeof badgeVariants>;

    let { ref = $bindable(null), class: className, variant, children, ...restProps }: BadgeProps = $props();
</script>

<span bind:this={ref} data-slot="badge" class={cn(badgeVariants({ variant }), className)} {...restProps}>
    {@render children?.()}
</span>
