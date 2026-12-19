<script lang="ts">
    import PageHeader from "#lib/components/shared/page-header.svelte";
    import { getMovementById } from "#lib/features/movement/data.remote.ts";
    import { page } from "$app/state";
    import { Badge, Button, MovementVideo, Progress } from "@fitness/ui";
    import { Edit02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";

    const { movementId } = page.params;
    const movement = $derived(await getMovementById(movementId!));

    const isPublicVideo = $derived(movement.videoUrl?.startsWith("public/") ?? false);
    const videoId = $derived(isPublicVideo ? null : movement.videoUrl?.split("/")[0]);
    const streamSrc = $derived(
        isPublicVideo ? `/api/movements/${movement.id}/stream` : videoId ? `/api/videos/${videoId}/stream` : "",
    );
</script>

<svelte:head>
    <title>جزئیات حرکت | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1">
    <PageHeader title="جزئیات حرکت" href="/movements" />
    <div class="flex flex-col gap-3 px-4">
        {#if movement}
            {#if movement.videoStatus === "ready"}
                <MovementVideo src={streamSrc} label="ویدیوی حرکتی" className="pt-0" />
            {:else if movement.videoStatus === "failed"}
                <div
                    class="rounded-lg aspect-video bg-destructive/10 border border-destructive/40 flex flex-col items-center justify-center gap-2 p-4"
                >
                    <p class="prose text-destructive font-medium">پردازش ویدیو ناموفق بود</p>
                    <p class="prose prose-sm text-muted-foreground text-center">
                        از صفحه ویرایش حرکت، ویدیو را دوباره بارگذاری کنید
                    </p>
                </div>
            {:else if movement.videoStatus}
                <div
                    class="rounded-lg aspect-video bg-muted border border-dashed border-border flex flex-col items-center justify-center gap-3 p-4"
                >
                    <Progress class="w-24" />
                    <p class="prose text-muted-foreground" role="status" aria-live="polite">
                        {movement.videoStatus === "pending" ? "ویدیو در صف پردازش است" : "ویدیو در حال پردازش است"}
                    </p>
                </div>
            {:else}
                <MovementVideo label="ویدیوی حرکتی" className="pt-0" />
            {/if}
        {:else}
            <p class="prose text-muted-foreground">این حرکت پیدا نشد</p>
        {/if}
        <div class="flex items-center justify-start gap-1">
            {#each movement.categories as category (category.id)}
                <Badge>{category.name}</Badge>
            {/each}
        </div>
        <h2 class="prose prose-2xl text-foreground font-bold">{movement.name}</h2>
        <p class="prose text-foreground">{movement.description}</p>
    </div>
    <div class="mt-auto p-4">
        <Button type="button" variant="secondary" class="w-full" href={`/movements/${movementId}/edit`}>
            <HugeiconsIcon icon={Edit02Icon} size={16} />
            ویرایش حرکت
        </Button>
    </div>
</main>
