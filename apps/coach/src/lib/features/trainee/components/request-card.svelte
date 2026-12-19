<script lang="ts">
    import { CheckmarkBadge01Icon, ChevronLeftIcon, Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button, Separator } from "@fitness/ui";
    import type { PlanRequest, PlanRequestDetail } from "@fitness/schema";

    type RequestWithName = PlanRequest & { traineeName?: string };

    type Props = {
        request: RequestWithName;
        onclick?: () => void;
    };

    let { request, onclick }: Props = $props();

    function handleClick(event: MouseEvent) {
        if (onclick) {
            event.preventDefault();
            onclick();
        }
    }

    function handleKeyDown(event: KeyboardEvent) {
        if ((event.key === "Enter" || event.key === " ") && onclick) {
            event.preventDefault();
            onclick();
        }
    }
</script>

<button
    type="button"
    class="rounded-lg bg-card border border-border flex flex-col shadow-2xs w-full text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-[transform,background-color] duration-150 active:scale-[0.99] active:bg-accent/50"
    onclick={handleClick}
    onkeydown={handleKeyDown}
    aria-label={request.traineeName ? `مشاهده درخواست ${request.traineeName}` : "مشاهده درخواست"}
>
    <div class="flex items-center justify-start gap-2 px-4 py-2">
        <div class="flex flex-col flex-1">
            <div class="flex items-center justify-start gap-2">
                <p class="prose text-foreground truncate">{request.traineeName ?? "ورزشکار"}</p>
                {#if request.status === "pending"}
                    <span class="rounded-full bg-primary/10 text-primary text-xs px-2 py-0.5 shrink-0">جدید</span>
                {:else}
                    <span
                        class="rounded-full bg-secondary text-secondary-foreground text-xs px-2 py-0.5 flex items-center gap-1 shrink-0"
                    >
                        <HugeiconsIcon icon={CheckmarkBadge01Icon} size={14} />
                        ساخته شد
                    </span>
                {/if}
            </div>
            <p class="prose prose-sm text-muted-foreground flex items-center justify-start gap-1">
                <HugeiconsIcon icon={request.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={14} />
                {request.type === "workout" ? "برنامه تمرینی" : "برنامه غذایی"}
            </p>
        </div>
        <span class="text-muted-foreground shrink-0" aria-hidden="true">
            <HugeiconsIcon icon={ChevronLeftIcon} size={20} />
        </span>
    </div>
    <Separator data-horizontal />
    <div class="flex items-center justify-start gap-6 py-2 px-4">
        <p class="prose prose-sm text-muted-foreground">2 ساعت پیش</p>
        <p class="prose prose-sm text-muted-foreground">4 روز / هفته</p>
        <p class="prose prose-sm text-muted-foreground">حرفه ای</p>
    </div>
</button>
