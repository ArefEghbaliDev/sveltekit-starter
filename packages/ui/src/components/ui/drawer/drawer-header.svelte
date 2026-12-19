<script lang="ts">
    import { cn, type WithElementRef } from "../../../utils.ts";
    import type { HTMLAttributes } from "svelte/elements";
    import DrawerClose from "./drawer-close.svelte";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { XIcon } from "@hugeicons/core-free-icons";

    let {
        ref = $bindable(null),
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
    bind:this={ref}
    data-slot="drawer-header"
    class={cn(
        "gap-0.5 px-4 py-2 md:gap-1.5 md:text-left flex flex-col group-data-[vaul-drawer-direction=bottom]/drawer-content:text-right group-data-[vaul-drawer-direction=top]/drawer-content:text-right",
        className,
    )}
    {...restProps}
>
    <DrawerClose class="absolute left-4">
        <HugeiconsIcon icon={XIcon} size={20} />
    </DrawerClose>
    {@render children?.()}
</div>
