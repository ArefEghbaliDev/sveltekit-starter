<script lang="ts">
    import {
        ArrowRight02Icon,
        ChevronLeftIcon,
        Dumbbell01Icon,
        InformationCircleIcon,
        Restaurant01Icon,
        UserMinus02Icon,
    } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Avatar, AvatarFallback, AvatarImage, Button, CircularProgressbar, Skeleton } from "@fitness/ui";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import PageHeader from "#lib/components/shared/page-header.svelte";
    import { page } from "$app/state";
    import { getTraineeDetailFn, getPlanRequestsForTraineeFn } from "#lib/features/trainee/data.remote.ts";
    import { progressPercent, currentSessionNumber } from "#lib/features/plan/index.ts";
    import { formatFaDate } from "#lib/utils.js";
    import { RemoveTrainee, SuspendTrainee, UnbanTrainee } from "#lib/features/trainee/index.ts";
    import PlanRequestDrawer from "#lib/features/plan/components/composer/plan-request-drawer.svelte";
    import type { PlanRequestDetail } from "@fitness/schema";

    const traineeId = page.params.traineeId as string;

    const traineeDetailP = $derived(getTraineeDetailFn({ traineeId }));
    const planRequestsP = $derived(getPlanRequestsForTraineeFn(traineeId));

    const isSuspended = $derived(traineeDetailP.current?.trainee.is_suspended ?? false);
    const traineeName = $derived(traineeDetailP.current?.trainee.name ?? "");

    const typeLabels = { workout: "تمرینی", diet: "غذایی" } as const;

    function avatarFallback(name: string) {
        return (
            name
                .trim()
                .split(" ")
                .map((w) => w[0])
                .filter(Boolean)
                .slice(0, 2)
                .join(" ") || "ش"
        );
    }

    let drawerOpen = $state(false);
    let selectedRequest = $state<PlanRequestDetail | null>(null);

    function openRequestDetail(request: PlanRequestDetail) {
        selectedRequest = request;
        drawerOpen = true;
    }
</script>

<svelte:head>
    <title>پروفایل ورزشکار | GymLab</title>
</svelte:head>

{#if traineeDetailP.loading === false && traineeDetailP.current === null}
    <main class="min-h-dvh p-4 flex flex-col">
        <EmptyState title="این کاربر دیگه ورزشکار تو نیست" icon={UserMinus02Icon} className="my-auto">
            <Button type="button" variant="outline" onclick={() => history.back()}>
                <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
                بازگشت
            </Button>
        </EmptyState>
    </main>
{:else}
    <main class="flex flex-col flex-1">
        <PageHeader title="پروفایل ورزشکار" href="/trainees" />
        {#if traineeDetailP.error}
            <div class="p-4 pt-10">
                <EmptyState
                    icon={InformationCircleIcon}
                    title="ورزشکار پیدا نشد"
                    description="ورزشکاری که دنبالش بودی وجود ندارد یا به تو تعلق ندارد"
                />
            </div>
        {:else if traineeDetailP.loading}
            <div class="flex flex-col gap-3 p-4 pt-0">
                <Skeleton class="w-full h-24 rounded-lg" />
                <Skeleton class="w-full h-20 rounded-lg" />
                <Skeleton class="w-full h-16 rounded-lg" />
                <Skeleton class="w-full h-16 rounded-lg" />
            </div>
        {:else}
            {@const detail = traineeDetailP.current!}
            <section class="px-4" aria-label="اطلاعات ورزشکار">
                <div class="rounded-xl bg-card border border-border p-4 flex flex-col gap-4 shadow-2xs">
                    <div class="flex items-center justify-start gap-2">
                        <Avatar class="w-16 h-16 shrink-0">
                            <AvatarImage src={detail.trainee.image ?? undefined} alt={detail.trainee.name} />
                            <AvatarFallback>{avatarFallback(detail.trainee.name)}</AvatarFallback>
                        </Avatar>
                        <div class="flex flex-col min-w-0 flex-1">
                            <p class="prose prose-lg text-foreground font-bold truncate">
                                {detail.trainee.name}
                            </p>
                            <p class="prose prose-sm text-muted-foreground truncate">
                                {detail.trainee.province} · {detail.trainee.city}
                            </p>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        {#if traineeDetailP.current}
                            {#if isSuspended}
                                <UnbanTrainee name={traineeName} />
                            {:else}
                                <SuspendTrainee />
                            {/if}
                            <RemoveTrainee />
                        {/if}
                    </div>
                </div>
            </section>
            {#if detail.currentPlan}
                <section class="p-4" aria-label="برنامه فعلی">
                    <h3 class="prose prose-lg text-foreground font-medium mb-2">برنامه فعلی</h3>
                    <div class="rounded-xl bg-secondary border border-border p-4 flex items-start justify-between gap-4">
                        <div class="flex flex-col min-w-0 flex-1">
                            <p class="prose prose-sm text-muted-foreground">
                                {typeLabels[detail.currentPlan.type]}
                            </p>
                            <p class="prose prose-lg text-foreground font-bold truncate">
                                {detail.currentPlan.title}
                            </p>
                            {#if detail.currentPlan.type === "workout"}
                                <p class="prose prose-sm text-muted-foreground mt-1 select-none">
                                    {#if currentSessionNumber(detail.currentPlan)}
                                        جلسه {currentSessionNumber(detail.currentPlan)} از
                                        {detail.currentPlan.totalSessions}
                                    {:else}
                                        همه جلسات تمام شده
                                    {/if}
                                </p>
                            {/if}
                        </div>
                        {#if detail.currentPlan.type === "workout"}
                            <div class="w-24 h-24 shrink-0">
                                <CircularProgressbar
                                    value={progressPercent(detail.currentPlan)}
                                    info="پیشرفت"
                                    trackColor="var(--accent)"
                                    color="var(--primary)"
                                    thickness="8"
                                />
                            </div>
                        {/if}
                    </div>
                </section>
            {:else}
                <section class="p-4 pt-2">
                    <EmptyState
                        icon={Dumbbell01Icon}
                        title="برنامه فعلی ندارد"
                        description="وقتی برنامه‌ای به این ورزشکار اختصاص دهی، پیشرفتش اینجا نمایش داده می‌شود"
                    />
                </section>
            {/if}
            <section class="px-4 pb-6" aria-label="درخواست‌های برنامه">
                <h3 class="prose prose-lg text-foreground font-medium mb-2">درخواست‌های برنامه</h3>
                {#if planRequestsP.error}
                    <EmptyState
                        icon={InformationCircleIcon}
                        title="خطا در بارگذاری"
                        description="امکان دریافت درخواست‌ها وجود ندارد"
                    />
                {:else if planRequestsP.loading}
                    <div class="flex flex-col gap-2">
                        <Skeleton class="w-full h-20 rounded-lg" />
                        <Skeleton class="w-full h-20 rounded-lg" />
                    </div>
                {:else if planRequestsP.current && planRequestsP.current.length > 0}
                    <div class="flex flex-col gap-2">
                        {#each planRequestsP.current as request (request.id)}
                            <button
                                type="button"
                                class="rounded-lg bg-card border border-border p-3 flex items-center justify-start gap-3 shadow-2xs active:translate-y-px text-right w-full"
                                onclick={() => openRequestDetail(request)}
                            >
                                <span
                                    class="rounded-lg w-12 h-12 bg-accent text-primary flex items-center justify-center shrink-0"
                                >
                                    <HugeiconsIcon
                                        icon={request.type === "workout" ? Dumbbell01Icon : Restaurant01Icon}
                                        size={20}
                                    />
                                </span>
                                <div class="flex flex-col min-w-0 flex-1">
                                    <p class="prose prose-sm text-foreground truncate font-medium">
                                        {request.type === "workout" ? "برنامه تمرینی" : "برنامه غذایی"}
                                    </p>
                                    <p class="prose prose-sm text-muted-foreground truncate">
                                        {request.status === "pending" ? "در انتظار بررسی" : "بررسی شده"}
                                        ·
                                        {formatFaDate(request.createdAt)}
                                    </p>
                                </div>
                                <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground shrink-0" />
                            </button>
                        {/each}
                    </div>
                {:else}
                    <EmptyState
                        icon={Dumbbell01Icon}
                        title="درخواست برنامه‌ای وجود ندارد"
                        description="این ورزشکار هنوز درخواست برنامه نداده است"
                    />
                {/if}
            </section>
            <section class="px-4 pb-6" aria-label="تاریخچه برنامه‌ها">
                <h3 class="prose prose-lg text-foreground font-medium mb-2">تاریخچه برنامه‌ها</h3>
                {#if detail.history.length === 0}
                    <EmptyState
                        icon={Dumbbell01Icon}
                        title="برنامه‌ای ساخته نشده"
                        description="هیچ برنامه‌ای برای این ورزشکار ثبت نشده است"
                    />
                {:else}
                    <div class="flex flex-col gap-2">
                        {#each detail.history as plan (plan.id)}
                            <a
                                href={`/plans/${plan.id}`}
                                class="rounded-lg bg-card border border-border p-3 flex items-center justify-start gap-3 shadow-2xs active:translate-y-px"
                                aria-label={`مشاهده برنامه ${plan.title}`}
                            >
                                <span
                                    class="rounded-lg w-12 h-12 bg-accent text-primary flex items-center justify-center shrink-0"
                                >
                                    <HugeiconsIcon icon={plan.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={20} />
                                </span>
                                <div class="flex flex-col min-w-0 flex-1">
                                    <p class="prose prose-sm text-foreground truncate font-medium">
                                        {plan.title}
                                    </p>
                                    <p class="prose prose-sm text-muted-foreground truncate">
                                        {typeLabels[plan.type]}
                                        ·
                                        {formatFaDate(plan.createdAt)}
                                    </p>
                                </div>
                                <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground shrink-0" />
                            </a>
                        {/each}
                    </div>
                {/if}
            </section>
        {/if}
    </main>

    <PlanRequestDrawer bind:open={drawerOpen} request={selectedRequest} />
{/if}
