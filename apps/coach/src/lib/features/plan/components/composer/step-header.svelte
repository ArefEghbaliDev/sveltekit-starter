<script lang="ts">
    type Props = {
        title: string;
        description: string;
        step: string;
    };

    let { title, description, step }: Props = $props();
</script>

<div class="flex flex-col p-4">
    <span class="prose prose-sm text-primary">قدم {step} / 03</span>
    <h2 class="prose prose-2xl font-bold text-foreground">{title}</h2>
    <p class="prose prose-sm text-muted-foreground">{description}</p>
</div>
