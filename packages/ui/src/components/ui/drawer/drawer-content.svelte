<script lang="ts">
    import { Drawer as DrawerPrimitive } from "vaul-svelte";
    import { cn } from "../../../utils.ts";
    import type { WithoutChildrenOrChild } from "../../../utils.ts";
    import DrawerOverlay from "./drawer-overlay.svelte";
    import DrawerPortal from "./drawer-portal.svelte";
    import type { ComponentProps } from "svelte";

    let {
        ref = $bindable(null),
        class: className,
        portalProps,
        children,
        ...restProps
    }: DrawerPrimitive.ContentProps & {
        portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DrawerPortal>>;
    } = $props();
</script>

<DrawerPortal {...portalProps}>
    <DrawerOverlay />
    <DrawerPrimitive.Content
        bind:ref
        data-slot="drawer-content"
        class={cn(
            "bg-card text-popover-foreground flex h-auto flex-col text-sm data-[vaul-drawer-direction=bottom]:rounded-t-xl data-[vaul-drawer-direction=bottom]:h-[80dvh] data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=left]:rounded-r-xl data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=right]:rounded-l-xl data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=top]:rounded-b-xl data-[vaul-drawer-direction=top]:border-b group/drawer-content fixed z-50 data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80vh] data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:inset-s-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:inset-e-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=left]:sm:max-w-sm data-[vaul-drawer-direction=right]:sm:max-w-sm",
            className,
        )}
        {...restProps}
    >
        <div
            aria-hidden="true"
            class="mx-auto hidden h-8 w-25 shrink-0 touch-none cursor-grab items-center justify-center active:cursor-grabbing group-data-[vaul-drawer-direction=bottom]/drawer-content:flex"
        >
            <div class="bg-muted h-1.5 w-full rounded-full"></div>
        </div>
        <div data-vaul-no-drag class="contents">
            {@render children?.()}
        </div>
    </DrawerPrimitive.Content>
</DrawerPortal>
