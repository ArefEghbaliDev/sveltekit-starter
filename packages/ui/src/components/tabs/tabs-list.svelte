<script lang="ts">
    import { Tabs as TabsPrimitive } from "bits-ui";
    import { cn } from "../../../utils.ts";
    import type { VariantProps } from "tailwind-variants";
    import { tabsListVariants } from "./tabs-variants.ts";

    let {
        ref = $bindable(null),
        variant = "default",
        class: className,
        ...restProps
    }: TabsPrimitive.ListProps & VariantProps<typeof tabsListVariants> = $props();
</script>

<TabsPrimitive.List
    bind:ref
    data-slot="tabs-list"
    data-variant={variant}
    class={cn(tabsListVariants({ variant }), className)}
    {...restProps}
/>
