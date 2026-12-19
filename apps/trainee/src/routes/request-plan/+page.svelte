<script lang="ts">
    import { Badge, Button, Skeleton } from "@fitness/ui";
    import { getMyPlanRequest } from "#lib/features/request-plan/data.remote.ts";
    import { RequestForm } from "#lib/features/request-plan/index.ts";
    import { AddCoach } from "#lib/features/coach-connection/index.ts";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import type { PageProps } from "./$types";

    const { data }: PageProps = $props();
    let addCoachOpen = $state(false);
</script>

<svelte:head>
    <title>درخواست برنامه | GymLab</title>
</svelte:head>

<main class="min-h-dvh flex flex-col">
    <header class="flex items-center justify-center p-4 relative">
        <BackButton />
        <p class="prose prose-lg font-medium text-foreground">درخواست برنامه</p>
    </header>

    {#if !data.hasCoach}
        <section class="p-4 flex flex-col gap-4">
            <div class="rounded-lg border bg-secondary p-4 flex flex-col gap-3 text-center">
                <h2 class="prose prose-lg font-medium text-foreground">مربی نداری</h2>
                <p class="prose prose-sm text-muted-foreground leading-5">
                    برای درخواست برنامه، اول به یک مربی نیاز داری، یا کد مربی رو وارد کن یا از لیست مربی های شهرت انتخاب کن
                </p>
            </div>
            <Button type="button" size="lg" class="w-full" onclick={() => (addCoachOpen = true)}>اضافه کردن مربی</Button>
        </section>
        <AddCoach bind:open={addCoachOpen} city={data.city} />
    {:else}
        <svelte:boundary>
            {@const pendingReq = await getMyPlanRequest()}
            {#if pendingReq}
                <section class="p-4 flex flex-col gap-4 flex-1">
                    <div class="rounded-lg border bg-card p-4 flex flex-col gap-3">
                        <div class="flex items-center justify-between gap-2">
                            <h2 class="prose prose-lg font-medium text-foreground">درخواستت ثبت شد</h2>
                            <Badge variant={pendingReq.type === "workout" ? "default" : "primary"}>
                                {pendingReq.type === "workout" ? "تمرینی" : "غذایی"}
                            </Badge>
                        </div>
                        <p class="prose prose-sm text-muted-foreground">
                            مربی‌ت در حال بررسی درخواستته؛ به‌زودی برنامه‌ات رو اینجا می‌بینی.
                        </p>
                        {#if pendingReq.notes}
                            <p class="prose prose-sm text-foreground leading-6">
                                {pendingReq.notes}
                            </p>
                        {/if}
                        {#if pendingReq.audioUrl}
                            <audio class="w-full" controls src={pendingReq.audioUrl}></audio>
                        {/if}
                        {#if pendingReq.imageUrls.length}
                            <div class="grid grid-cols-3 gap-2">
                                {#each pendingReq.imageUrls as url, index (index)}
                                    <div class="aspect-square overflow-hidden rounded-md border bg-secondary">
                                        <img src={url} alt="فیزیک {index + 1}" class="h-full w-full object-cover" />
                                    </div>
                                {/each}
                            </div>
                        {/if}
                    </div>
                    <Button href="/" class="mt-auto">بازگشت</Button>
                </section>
            {:else}
                <RequestForm inline hasCoach={data.hasCoach} activePlanTypes={data.activePlanTypes} />
            {/if}
            {#snippet pending()}
                <div class="p-4 flex flex-col gap-3">
                    <Skeleton class="w-full h-8" />
                    <Skeleton class="w-full h-32" />
                    <Skeleton class="w-full h-11" />
                </div>
            {/snippet}
            {#snippet failed()}
                <div class="p-4">
                    <p class="prose prose-sm text-destructive">بارگذاری درخواست ناموفق بود.</p>
                </div>
            {/snippet}
        </svelte:boundary>
    {/if}
</main>
