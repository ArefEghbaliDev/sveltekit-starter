<script lang="ts">
    import { Badge, Button, Separator } from "@fitness/ui";
    import { ArrowRight02Icon, Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PageProps } from "./$types";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";

    const { data }: PageProps = $props();
    const { request } = data;
</script>

<svelte:head>
    <title>بررسی درخواست | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1 pb-28">
    <header class="flex items-center justify-between gap-2 py-2 px-4">
        <Button type="button" variant="outline" size="icon" aria-label="بازگشت" href="/plan-requests">
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        </Button>
        <p class="prose prose-lg text-foreground font-medium">بررسی درخواست</p>
        <NotificationBell />
    </header>

    <div class="p-4 flex flex-col gap-4">
        <div class="rounded-lg bg-card border border-border p-4 flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
                <h2 class="prose prose-lg font-medium text-foreground">{request.traineeName}</h2>
                <Badge variant={request.type === "workout" ? "default" : "primary"}>
                    <HugeiconsIcon icon={request.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={14} />
                    {request.type === "workout" ? "تمرینی" : "غذایی"}
                </Badge>
            </div>
            <Separator data-horizontal />
            {#if request.notes}
                <p class="prose prose-sm text-foreground leading-6">{request.notes}</p>
            {/if}
            {#if data.audioUrl}
                <div class="flex flex-col gap-1">
                    <p class="prose prose-sm text-muted-foreground">وویس ورزشکار</p>
                    <audio class="w-full" controls src={data.audioUrl}></audio>
                </div>
            {/if}
            {#if data.imageUrls.length}
                <div class="flex flex-col gap-1">
                    <p class="prose prose-sm text-muted-foreground">عکس‌های فیزیک</p>
                    <div class="grid grid-cols-3 gap-2">
                        {#each data.imageUrls as url, index (index)}
                            <div class="aspect-square overflow-hidden rounded-md border bg-secondary">
                                <img src={url} alt="فیزیک {index + 1}" class="h-full w-full object-cover" />
                            </div>
                        {/each}
                    </div>
                </div>
            {/if}
        </div>
    </div>

    <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex flex-col gap-2">
        <Button href={`/plans/create?requestId=${request.id}&traineeId=${request.traineeId}`} size="lg" class="w-full">
            ساخت برنامه برای این درخواست
        </Button>
    </div>
</main>
