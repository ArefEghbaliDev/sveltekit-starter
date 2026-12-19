<script lang="ts">
    import {
        ArrowRight02Icon,
        BellIcon,
        BookOpen01Icon,
        CheckIcon,
        Copy01Icon,
        Edit02Icon,
        InformationCircleIcon,
        Logout03Icon,
        Settings01Icon,
        XIcon,
    } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Badge, Button, Skeleton } from "@fitness/ui";
    import { EditProfileDrawer } from "#lib/features/profile/index.ts";
    import AvatarUpload from "#lib/components/shared/avatar-upload.svelte";
    import { getCoachProfileFn } from "#lib/features/profile/data.remote.ts";
    import { planDurationMeta } from "#lib/features/onboarding/types.ts";
    import { differenceInCalendarDays } from "date-fns-jalali";
    import { AUTH_URL } from "$app/env/public";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";
    import { onDestroy } from "svelte";

    let editOpen = $state(false);
    let copyState = $state<"idle" | "copied" | "error">("idle");
    let copyResetTimer: ReturnType<typeof setTimeout> | undefined;

    async function copyCode(code: string) {
        try {
            await navigator.clipboard.writeText(code);
            copyState = "copied";
        } catch {
            copyState = "error";
        }
        clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => (copyState = "idle"), 2500);
    }

    onDestroy(() => clearTimeout(copyResetTimer));

    const getProfileP = getCoachProfileFn();

    const subscription = $derived(getProfileP.current?.subscription ?? null);
    const planDuration = $derived(subscription?.plan?.duration ?? null);
    const endsAt = $derived(subscription?.endsAt ?? null);

    const planTitle = $derived(
        subscription ? (planDuration ? planDurationMeta[planDuration].title : "اشتراک فعال") : "اشتراک فعالی نداری",
    );

    const planStatus = $derived.by(() => {
        if (!subscription) {
            return { text: "برای ادامه یک پلن انتخاب کن", muted: true } as const;
        }

        if (!endsAt) {
            return { text: "در انتظار فعال‌سازی", muted: true } as const;
        }

        const daysLeft = differenceInCalendarDays(endsAt, new Date());

        if (daysLeft > 0) {
            return {
                text: `${daysLeft.toLocaleString("fa-IR")} روز باقی مانده`,
                muted: false,
            } as const;
        }

        if (daysLeft === 0) {
            return { text: "امروز آخرین روز اشتراک است", muted: false } as const;
        }

        return { text: "اشتراک به پایان رسیده", muted: true } as const;
    });

    const rank = $derived(getProfileP.current?.rank ?? null);
    const rankLabel = $derived(rank === null ? null : rank === 1 ? "مربی برتر" : `رتبه ${rank.toLocaleString("fa-IR")}`);

    const signOut = () => window.location.assign(`${AUTH_URL}/logout`);
</script>

<svelte:head>
    <title>حساب مربی | GymLab</title>
</svelte:head>

<main class="pb-10 flex-1 p-4 flex flex-col gap-4">
    <div class="flex items-center justify-between">
        <Button type="button" variant="outline" size="icon" href="/">
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        </Button>
        <p class="prose prose-lg text-foreground font-medium">حساب مربی</p>
        <NotificationBell />
    </div>
    {#if getProfileP.error}
        <div></div>
    {:else if getProfileP.loading}
        <div class="rounded-lg bg-card border border-border p-4 flex items-center gap-3 shadow-2xs">
            <Skeleton class="w-8 h-8" />
            <div class="flex flex-col gap-1 min-w-0 flex-1">
                <div class="flex items-center gap-2">
                    <Skeleton class="w-20 h-5" />
                </div>
                <Skeleton class="w-20 h-5" />
                <Badge class="w-fit">مربی</Badge>
            </div>
        </div>
    {:else}
        <div class="rounded-lg bg-card border border-border p-4 flex items-center gap-3 shadow-2xs">
            <AvatarUpload
                src={getProfileP.current?.user.avatar}
                name={getProfileP.current?.user.name ?? ""}
                size="md"
                onuploaded={() => void getProfileP.refresh()}
            />
            <div class="flex flex-col min-w-0 flex-1">
                <div class="flex items-center gap-2">
                    <p class="prose-lg text-foreground font-medium truncate">
                        {getProfileP.current?.user.name}
                    </p>
                </div>
                <p class="prose prose-sm text-muted-foreground truncate" dir="ltr">
                    {getProfileP.current?.user.phoneNumber}
                </p>
                <div class="flex items-center gap-2">
                    <Badge class="w-fit">مربی</Badge>
                    {#if rankLabel}
                        <Badge variant="primary" class="w-fit">{rankLabel}</Badge>
                    {/if}
                </div>
            </div>
            <Button type="button" variant="secondary" size="icon" aria-label="ویرایش پروفایل" onclick={() => (editOpen = true)}>
                <HugeiconsIcon icon={Edit02Icon} size={18} />
            </Button>
        </div>
        {#if getProfileP.current?.code}
            {@const coachCode = getProfileP.current.code}
            <section
                class="rounded-lg border border-primary border-dashed bg-linear-to-br from-accent to-primary/10 p-4 flex flex-col gap-3"
                aria-labelledby="coach-code-title"
            >
                <h2 id="coach-code-title" class="prose prose-sm text-muted-foreground">کد مربی</h2>
                <div class="flex items-center justify-start gap-3">
                    <p class="prose prose-2xl font-bold text-foreground uppercase tracking-[0.3em] break-all" dir="ltr">
                        {coachCode}
                    </p>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        aria-label="کپی کد مربی"
                        onclick={() => copyCode(coachCode)}
                    >
                        {#if copyState === "copied"}
                            <HugeiconsIcon icon={CheckIcon} size={20} />
                        {:else if copyState === "error"}
                            <HugeiconsIcon icon={XIcon} size={20} />
                        {:else}
                            <HugeiconsIcon icon={Copy01Icon} size={20} />
                        {/if}
                    </Button>
                </div>
                <p class="prose prose-sm text-muted-foreground leading-5">
                    این کد را به ورزشکارانت بده تا بتوانند به شما وصل شوند.
                </p>
            </section>
        {/if}
        {#if getProfileP.current?.telegramUsername || getProfileP.current?.whatsappPhone}
            {@const telegramUsername = getProfileP.current.telegramUsername}
            {@const whatsappPhone = getProfileP.current.whatsappPhone}
            <section
                class="rounded-lg border border-border bg-card p-4 flex flex-col gap-3 shadow-2xs"
                aria-labelledby="coach-socials-title"
            >
                <h2 id="coach-socials-title" class="prose prose-sm text-muted-foreground">راه‌های ارتباطی</h2>
                {#if telegramUsername}
                    <div class="flex items-center justify-between gap-2">
                        <span class="prose prose-sm text-muted-foreground">تلگرام</span>
                        <a
                            href={`https://t.me/${telegramUsername}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            dir="ltr"
                            class="prose prose-sm text-foreground font-medium"
                        >
                            @{telegramUsername}
                        </a>
                    </div>
                {/if}
                {#if whatsappPhone}
                    <div class="flex items-center justify-between gap-2">
                        <span class="prose prose-sm text-muted-foreground">واتساپ</span>
                        <a
                            href={`https://wa.me/${whatsappPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            dir="ltr"
                            class="prose prose-sm text-foreground font-medium"
                        >
                            +{whatsappPhone}
                        </a>
                    </div>
                {/if}
            </section>
        {/if}
    {/if}
    {#if getProfileP.error}
        <div></div>
    {:else if getProfileP.loading}
        <div
            class="rounded-md border border-primary border-dashed bg-linear-to-br from-accent to-primary/10 p-4 flex items-start justify-between h-30"
        >
            <div class="flex flex-col">
                <p class="prose prose-sm text-muted-foreground">پلن</p>
                <Skeleton class="w-30 h-5" />
                <Skeleton class="w-20 h-5" />
            </div>
        </div>
    {:else}
        <div
            class="rounded-md border border-primary border-dashed bg-linear-to-br from-accent to-primary/10 p-4 flex items-start justify-between h-30"
        >
            <div class="flex flex-col">
                <p class="prose prose-sm text-muted-foreground">پلن</p>
                <h4 class="prose text-foreground font-medium">{planTitle}</h4>
                <p class="prose text-foreground" class:text-muted-foreground={planStatus.muted}>
                    {planStatus.text}
                </p>
            </div>
            <Button type="button" size="sm" href="/subscription">ارتقاء</Button>
        </div>
    {/if}
    <div class="rounded-lg bg-card border border-border shadow-2xs flex flex-col overflow-hidden">
        <button type="button" class="flex items-center gap-3 p-3 border-b border-border text-right">
            <span class="rounded-full w-9 h-9 bg-secondary text-secondary-foreground flex items-center justify-center">
                <HugeiconsIcon icon={BellIcon} size={18} />
            </span>
            <span class="prose text-foreground flex-1">اعلان‌ها</span>
            <HugeiconsIcon icon={ArrowRight02Icon} size={16} class="text-muted-foreground rotate-180" />
        </button>
        <button type="button" class="flex items-center gap-3 p-3 border-b border-border text-right">
            <span class="rounded-full w-9 h-9 bg-secondary text-secondary-foreground flex items-center justify-center">
                <HugeiconsIcon icon={Settings01Icon} size={18} />
            </span>
            <span class="prose text-foreground flex-1">تنظیمات</span>
            <HugeiconsIcon icon={ArrowRight02Icon} size={16} class="text-muted-foreground rotate-180" />
        </button>
        <button type="button" class="flex items-center gap-3 p-3 border-b border-border text-right">
            <span class="rounded-full w-9 h-9 bg-secondary text-secondary-foreground flex items-center justify-center">
                <HugeiconsIcon icon={BookOpen01Icon} size={18} />
            </span>
            <span class="prose text-foreground flex-1">راهنما</span>
            <HugeiconsIcon icon={ArrowRight02Icon} size={16} class="text-muted-foreground rotate-180" />
        </button>
        <div class="flex items-center gap-3 p-3 text-right">
            <span class="rounded-full w-9 h-9 bg-secondary text-secondary-foreground flex items-center justify-center">
                <HugeiconsIcon icon={InformationCircleIcon} size={18} />
            </span>
            <span class="prose text-foreground flex-1">درباره اپلیکیشن</span>
            <span class="rounded-full bg-muted text-muted-foreground text-xs px-2 py-0.5">نسخه ۱.۰.۰</span>
        </div>
    </div>
    <Button type="button" variant="destructive" class="mt-auto" onclick={signOut}>
        <HugeiconsIcon icon={Logout03Icon} size={20} />
        خروج از حساب
    </Button>
</main>

<EditProfileDrawer bind:open={editOpen} />
