<script lang="ts">
    import { Avatar, AvatarFallback, AvatarImage, Badge, Button, Skeleton } from "@fitness/ui";
    import { User02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { getMyCoachFn } from "#lib/features/coach-connection/data.remote.ts";
    import { DisconnectCoach } from "#lib/features/coach-connection/index.ts";
    import { coachRankLabel } from "#lib/coach-rank.ts";
</script>

<svelte:head>
    <title>مربی من | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1 min-h-dvh">
    <header class="flex items-center justify-center relative p-4">
        <BackButton />
        <h1 class="prose prose-lg font-medium text-foreground">مربی من</h1>
    </header>
    <svelte:boundary>
        {@const coach = await getMyCoachFn()}
        {#if coach}
            {@const coachRank = coachRankLabel(coach.rank)}
            <section class="px-4" aria-label="اطلاعات مربی">
                <div class="rounded-lg bg-card border border-border p-4 flex items-center gap-3 shadow-2xs">
                    <Avatar class="w-16 h-16 shrink-0">
                        <AvatarImage src={coach.image ?? undefined} alt={coach.name} />
                        <AvatarFallback>
                            <HugeiconsIcon icon={User02Icon} size={24} />
                        </AvatarFallback>
                    </Avatar>
                    <div class="flex flex-col gap-1 min-w-0 flex-1">
                        <div class="flex items-center gap-2 min-w-0">
                            <h2 class="prose prose-lg font-bold text-foreground truncate">
                                {coach.name}
                            </h2>
                            <Badge>مربی</Badge>
                            {#if coachRank}
                                <Badge variant="primary">{coachRank}</Badge>
                            {/if}
                        </div>
                        <p class="prose prose-sm text-muted-foreground truncate">
                            {coach.province} · {coach.city}
                        </p>
                    </div>
                </div>
            </section>
            {#if coach.description}
                <section class="p-4 flex flex-col gap-2" aria-labelledby="coach-about-title">
                    <h2 id="coach-about-title" class="prose prose-lg font-medium text-foreground">درباره مربی</h2>
                    <p class="prose prose-sm text-muted-foreground leading-6">
                        {coach.description}
                    </p>
                </section>
            {/if}
            {#if coach.phoneNumber || coach.telegramUsername || coach.whatsappPhone}
                {@const phoneNumber = coach.phoneNumber}
                {@const telegramUsername = coach.telegramUsername}
                {@const whatsappPhone = coach.whatsappPhone}
                <section class="px-4 flex flex-col gap-2" aria-labelledby="coach-contact-title">
                    <h2 id="coach-contact-title" class="prose prose-lg font-medium text-foreground">تماس با مربی</h2>
                    <div
                        class="rounded-lg bg-card border border-border shadow-2xs flex flex-col divide-y divide-border overflow-hidden"
                    >
                        {#if phoneNumber}
                            <a href={`tel:${phoneNumber}`} class="flex items-center justify-between gap-2 px-4 min-h-11">
                                <span class="prose prose-sm text-muted-foreground">شماره تماس</span>
                                <span class="prose prose-sm text-foreground font-medium" dir="ltr">
                                    {phoneNumber}
                                </span>
                            </a>
                        {/if}
                        {#if telegramUsername}
                            <a
                                href={`https://t.me/${telegramUsername}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="flex items-center justify-between gap-2 px-4 min-h-11"
                            >
                                <span class="prose prose-sm text-muted-foreground">تلگرام</span>
                                <span class="prose prose-sm text-foreground font-medium" dir="ltr">
                                    @{telegramUsername}
                                </span>
                            </a>
                        {/if}
                        {#if whatsappPhone}
                            <a
                                href={`https://wa.me/${whatsappPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="flex items-center justify-between gap-2 px-4 min-h-11"
                            >
                                <span class="prose prose-sm text-muted-foreground">واتساپ</span>
                                <span class="prose prose-sm text-foreground font-medium" dir="ltr">
                                    +{whatsappPhone}
                                </span>
                            </a>
                        {/if}
                    </div>
                </section>
            {/if}
            <div class="mt-auto p-4">
                <DisconnectCoach coachName={coach.name} />
            </div>
        {:else}
            <div class="p-4">
                <div
                    class="rounded-lg bg-card border border-border border-dashed p-6 flex flex-col items-center gap-2 text-center"
                >
                    <span
                        class="w-11 h-11 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center"
                        aria-hidden="true"
                    >
                        <HugeiconsIcon icon={User02Icon} size={20} />
                    </span>
                    <p class="prose text-foreground font-medium">هنوز به مربی وصل نشدی</p>
                    <p class="prose prose-sm text-muted-foreground leading-5">برای انتخاب مربی به حساب من برو.</p>
                    <Button href="/profile" variant="outline" class="min-h-11">حساب من</Button>
                </div>
            </div>
        {/if}
        {#snippet pending()}
            <div class="px-4" aria-busy="true">
                <span class="sr-only" role="status">در حال بارگذاری اطلاعات مربی</span>
                <div class="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
                    <Skeleton class="w-16 h-16 rounded-full" />
                    <div class="flex flex-col gap-2 flex-1">
                        <Skeleton class="w-32 h-5" />
                        <Skeleton class="w-24 h-4" />
                    </div>
                </div>
            </div>
        {/snippet}
        {#snippet failed(_, reset)}
            <div class="p-4" role="alert">
                <div class="rounded-lg border border-border bg-card p-4 flex flex-col items-center gap-2 text-center">
                    <h2 class="prose prose-lg font-bold text-foreground">اطلاعات مربی بارگذاری نشد</h2>
                    <p class="prose prose-sm text-muted-foreground leading-5">اتصال یا سرور مشکل داشت؛ یک بار دیگر امتحان کن.</p>
                    <Button
                        type="button"
                        variant="outline"
                        class="min-h-11"
                        onclick={() => void getMyCoachFn().refresh().finally(reset)}
                    >
                        تلاش دوباره
                    </Button>
                </div>
            </div>
        {/snippet}
    </svelte:boundary>
</main>
