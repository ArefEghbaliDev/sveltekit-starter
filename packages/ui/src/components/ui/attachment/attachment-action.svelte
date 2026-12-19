<script lang="ts">
    import Button from "../button/button.svelte";
    import { cn } from "../../../utils.ts";
    import type { ComponentProps } from "svelte";

    type ButtonProps = ComponentProps<typeof Button>;

    let { ref = $bindable(null), class: className, variant = "ghost", size = "icon-xs", ...restProps }: ButtonProps = $props();
</script>

<Button bind:ref data-slot="attachment-action" {variant} {size} class={cn(className)} {...restProps} />
