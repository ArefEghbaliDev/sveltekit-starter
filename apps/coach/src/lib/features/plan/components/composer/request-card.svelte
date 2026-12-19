<script lang="ts">
    import { Badge } from "@fitness/ui";
    import type { PlanRequestDetail } from "@fitness/schema";

    type Props = {
        request: PlanRequestDetail | null;
    };

    let { request }: Props = $props();
</script>

{#if request}
    <div class="rounded-lg bg-card border border-border p-3 flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
            <p class="prose text-foreground">در پاسخ به درخواست</p>
            <Badge variant={request.type === "workout" ? "default" : "primary"}>
                {request.type === "workout" ? "تمرینی" : "غذایی"}
            </Badge>
        </div>
        <p class="prose prose-sm text-muted-foreground">{request.traineeName}</p>
        {#if request.notes}
            <p class="prose prose-sm text-muted-foreground leading-5">{request.notes}</p>
        {/if}
    </div>
{/if}
