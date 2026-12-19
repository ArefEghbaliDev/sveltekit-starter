<script lang="ts">
    import { cn } from "cn";
    import { Drawer as DrawerPrimitive } from "vaul-svelte";

    let { ref = $bindable(null), class: className, ...restProps }: DrawerPrimitive.TriggerProps = $props();
</script>

<DrawerPrimitive.Trigger
    bind:ref
    data-slot="drawer-trigger"
    type="button"
    class={cn(
        "rounded-md h-12 border bg-input flex items-center justify-between px-4 prose prose-sm text-muted-foreground disabled:opacity-50 disabled:cursor-not-allowed",
        className,
    )}
    {...restProps}
/>
