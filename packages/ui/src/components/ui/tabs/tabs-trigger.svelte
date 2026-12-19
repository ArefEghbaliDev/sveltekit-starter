<script lang="ts">
    import { Tabs as TabsPrimitive } from "bits-ui";
    import { cn } from "cn";

    let { ref = $bindable(null), class: className, ...restProps }: TabsPrimitive.TriggerProps = $props();
</script>

<TabsPrimitive.Trigger
    bind:ref
    data-slot="tabs-trigger"
    class={cn("rounded-full prose prose-sm max-w-none min-w-10 text-muted-foreground h-8 border px-2", className)}
    {...restProps}
/>
