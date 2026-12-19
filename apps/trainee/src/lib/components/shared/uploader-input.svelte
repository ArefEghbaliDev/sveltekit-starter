<script lang="ts">
    import { Upload01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";

    type Props = {
        className?: string;
        accept?: string;
        title: string;
        description: string;
    };

    let { className, accept, title, description }: Props = $props();
</script>

<div class={cn("rounded-md border bg-secondary px-2 py-4 flex flex-col items-center justify-center", className)}>
    <HugeiconsIcon icon={Upload01Icon} size={24} class="text-foreground" />
    <h4 class="prose font-medium text-foreground py-2 select-none">{title}</h4>
    <p class="prose prose-sm text-muted-foreground select-none">{description}</p>
    <input type="file" class="hidden" {accept} />
</div>
