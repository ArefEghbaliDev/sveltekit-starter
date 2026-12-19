<script lang="ts">
    import type { PageProps } from "./$types";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import { Badge, Button } from "@fitness/ui";
    import { Award01Icon, Calendar04Icon, CheckIcon, Dumbbell01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";

    const { data }: PageProps = $props();
</script>

<svelte:head>
    <title>پایان برنامه | GymLab</title>
</svelte:head>

<main class="p-4 flex flex-col gap-6 min-h-dvh">
    <div class="rounded-xl bg-linear-to-br from-primary/50 to-primary p-5 flex flex-col gap-4">
        <span
            class="pop-in w-14 h-14 rounded-lg bg-primary-foreground flex items-center justify-center text-primary"
            aria-hidden="true"
        >
            <HugeiconsIcon icon={Award01Icon} size={28} strokeWidth={2} />
        </span>
        <div class="flex flex-col gap-2">
            <Badge class="self-start">
                <HugeiconsIcon icon={CheckIcon} size={16} />
                برنامه تکمیل شد
            </Badge>
            <h1 class="prose prose-2xl text-primary-foreground font-bold">
                {data.plan.title}
            </h1>
            <p class="prose prose-sm text-primary-foreground/80">
                {`${data.plan.weeks} هفته تمرین منظم و پیشرفت`}
            </p>
        </div>
    </div>
    <section class="flex flex-col gap-2" aria-label="جمع بندی برنامه">
        <div class="flex flex-col">
            <p class="prose prose-sm text-muted-foreground">نتایج تو</p>
            <h2 class="prose prose-lg font-medium text-foreground">جمع بندی برنامه</h2>
        </div>
        <div class="grid grid-cols-2 gap-2">
            <div class="rounded-lg border bg-secondary p-3 flex flex-col gap-1">
                <span class="text-primary" aria-hidden="true">
                    <HugeiconsIcon icon={Calendar04Icon} size={20} />
                </span>
                <p class="prose prose-lg text-foreground tabular-nums">
                    {data.stats.totalSessions}
                </p>
                <p class="prose prose-sm text-muted-foreground">جلسه تکمیل شده</p>
            </div>
            <div class="rounded-lg border bg-secondary p-3 flex flex-col gap-1">
                <span class="text-primary" aria-hidden="true">
                    <HugeiconsIcon icon={Dumbbell01Icon} size={20} />
                </span>
                <p class="prose prose-lg text-foreground tabular-nums">
                    {data.stats.totalMovements}
                </p>
                <p class="prose prose-sm text-muted-foreground">حرکت انجام شده</p>
            </div>
        </div>
    </section>
    <p class="prose prose-sm text-muted-foreground text-center">
        برنامه‌ات به‌صورت خودکار تکمیل شد. حالا می‌تونی از مربیت برنامه جدید بگیری.
    </p>
    <div class="mt-auto sticky bottom-20 z-10 bg-background/95 backdrop-blur pt-2">
        <Button href="/plan" size="lg" class="w-full">بازگشت به برنامه</Button>
    </div>
    <BottomNavbar />
</main>
