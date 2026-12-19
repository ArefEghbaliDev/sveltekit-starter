<script lang="ts">
    import { AUTH_URL } from "$app/env/public";
    import {
        CheckmarkBadge01Icon,
        ChevronLeftIcon,
        Edit02Icon,
        InformationCircleIcon,
        Logout03Icon,
        User02Icon,
    } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Avatar, AvatarFallback, AvatarImage, Badge, Button, Skeleton } from "@fitness/ui";

    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import { getTraineeProfileFn } from "#lib/features/profile/data.remote.ts";
    import { EditProfileDrawer } from "#lib/features/profile/index.ts";
    import { AddCoach } from "#lib/features/coach-connection/index.ts";
    import AvatarUpload from "#lib/components/shared/avatar-upload.svelte";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { coachRankLabel } from "#lib/coach-rank.ts";

    let editOpen = $state(false);
    let addCoachOpen = $state(false);

    const memberSinceFormatter = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" });

    const signOut = () => window.location.assign(`${AUTH_URL}/logout`);
</script>

<svelte:head><title>حساب من | GymLab</title></svelte:head>

<header class="flex items-center justify-center p-4 relative">
    <BackButton />
    <p class="prose prose-lg font-medium text-foreground">پروفایل</p>
</header>
<main class="p-4 pb-24 flex flex-col gap-5 min-h-dvh">
    <svelte:boundary>
        {@const profile = await getTraineeProfileFn()}
        <section
            class="rounded-xl border border-border bg-linear-to-br from-secondary to-card p-4 flex items-center gap-3 shadow-2xs"
            aria-labelledby="profile-identity-title"
        >
            <AvatarUpload
                src={profile.image}
                name={profile.name}
                size="md"
                onuploaded={() => void getTraineeProfileFn().refresh()}
            />
            <div class="flex flex-col gap-1 min-w-0 flex-1">
                <div class="flex items-center gap-2 min-w-0">
                    <h2 id="profile-identity-title" class="prose prose-lg font-bold text-foreground truncate">
                        {profile.name}
                    </h2>
                    <Badge>ورزشکار</Badge>
                </div>
                <p class="prose prose-sm text-muted-foreground truncate">
                    <span dir="ltr">{profile.phoneNumber ?? "—"}</span>
                </p>
                <p class="prose prose-sm text-muted-foreground truncate">
                    {profile.province} · {profile.city}
                </p>
            </div>
            <Button
                type="button"
                variant="secondary"
                size="icon"
                class="min-h-11 min-w-11 shrink-0"
                aria-label="ویرایش پروفایل"
                onclick={() => (editOpen = true)}
            >
                <HugeiconsIcon icon={Edit02Icon} size={18} />
            </Button>
        </section>
        <p class="prose prose-sm text-muted-foreground px-1">
            عضو از {memberSinceFormatter.format(profile.createdAt)}
        </p>
        <section class="flex flex-col gap-2" aria-labelledby="profile-measurements-title">
            <div class="flex items-center justify-between gap-2">
                <h2 id="profile-measurements-title" class="prose prose-lg font-medium text-foreground">اندازه‌های بدن</h2>
                <Button type="button" variant="link" size="sm" class="min-h-11" onclick={() => (editOpen = true)}>ویرایش</Button>
            </div>
            <dl class="grid grid-cols-2 gap-3">
                <div class="rounded-lg bg-card border border-border p-3 flex flex-col gap-1">
                    <dt class="prose prose-sm text-muted-foreground">قد</dt>
                    <dd class="flex items-center gap-1">
                        <span class="prose prose-xl font-bold text-foreground tabular-nums">
                            {profile.height !== null ? profile.height.toLocaleString("fa-IR") : "—"}
                        </span>
                        <span class="prose prose-sm text-muted-foreground">سانتی‌متر</span>
                    </dd>
                </div>
                <div class="rounded-lg bg-card border border-border p-3 flex flex-col gap-1">
                    <dt class="prose prose-sm text-muted-foreground">وزن</dt>
                    <dd class="flex items-center gap-1">
                        <span class="prose prose-xl font-bold text-foreground tabular-nums">
                            {profile.weight !== null ? profile.weight.toLocaleString("fa-IR") : "—"}
                        </span>
                        <span class="prose prose-sm text-muted-foreground">کیلوگرم</span>
                    </dd>
                </div>
            </dl>
        </section>
        <section class="flex flex-col gap-2" aria-labelledby="profile-coach-title">
            <h2 id="profile-coach-title" class="prose prose-lg font-medium text-foreground">مربی تو</h2>
            {#if profile.coach}
                {@const coachRank = coachRankLabel(profile.coach.rank)}
                <a
                    href="/coach"
                    class="rounded-lg bg-card border border-border p-3 flex items-center gap-3 shadow-2xs active:translate-y-px"
                    aria-label={`مشاهده اطلاعات ${profile.coach.name}`}
                >
                    <Avatar class="w-11 h-11">
                        <AvatarFallback>
                            <HugeiconsIcon icon={User02Icon} size={20} />
                        </AvatarFallback>
                        <AvatarImage src={profile.coach.image ?? undefined} alt={profile.coach.name} />
                    </Avatar>
                    <div class="flex flex-col min-w-0 flex-1">
                        <div class="flex items-center gap-2 min-w-0">
                            <p class="prose text-foreground font-medium truncate">
                                {profile.coach.name}
                            </p>
                            {#if coachRank}
                                <Badge variant="primary" class="shrink-0">{coachRank}</Badge>
                            {/if}
                        </div>
                        <p class="prose prose-sm text-primary flex items-center gap-1">
                            <HugeiconsIcon icon={CheckmarkBadge01Icon} size={14} />
                            وصل شده
                        </p>
                    </div>
                    <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-muted-foreground shrink-0" />
                </a>
            {:else}
                <div
                    class="rounded-lg bg-card border border-border border-dashed p-4 flex flex-col items-center gap-4 text-center"
                >
                    <span
                        class="w-11 h-11 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center"
                        aria-hidden="true"
                    >
                        <HugeiconsIcon icon={User02Icon} size={20} />
                    </span>
                    <p class="prose text-foreground font-medium">هنوز به مربی وصل نشدی</p>
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        کد مربی را وارد کنید یا مربیان شهر خود را پیدا کنید و درخواست اتصال بفرستید.
                    </p>
                    <Button type="button" class="w-full" aria-label="اضافه کردن مربی" onclick={() => (addCoachOpen = true)}>
                        انتخاب مربی
                    </Button>
                </div>
            {/if}
        </section>
        <section class="rounded-lg bg-card border border-border flex items-center gap-3 p-3" aria-label="درباره اپلیکیشن">
            <span
                class="w-9 h-9 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center shrink-0"
                aria-hidden="true"
            >
                <HugeiconsIcon icon={InformationCircleIcon} size={18} />
            </span>
            <p class="prose text-foreground flex-1">درباره اپلیکیشن</p>
            <span class="rounded-full bg-muted text-muted-foreground text-xs px-2 py-0.5">نسخه ۱.۰.۰</span>
        </section>
        <EditProfileDrawer bind:open={editOpen} {profile} />
        {#snippet pending()}
            <div class="flex flex-col gap-5" aria-busy="true">
                <span class="sr-only" role="status">در حال بارگذاری پروفایل</span>
                <div class="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
                    <Skeleton class="w-14 h-14 rounded-full" />
                    <div class="flex flex-col gap-2 flex-1">
                        <Skeleton class="w-32 h-5" />
                        <Skeleton class="w-24 h-4" />
                        <Skeleton class="w-28 h-4" />
                    </div>
                </div>
                <div class="rounded-xl border border-primary border-dashed bg-card p-4 flex flex-col gap-3">
                    <Skeleton class="w-20 h-4" />
                    <Skeleton class="w-40 h-8" />
                    <Skeleton class="w-full h-4" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <Skeleton class="h-24 rounded-lg" />
                    <Skeleton class="h-24 rounded-lg" />
                </div>
                <div class="rounded-lg border border-border bg-card p-3 flex items-center gap-3">
                    <Skeleton class="w-11 h-11 rounded-full" />
                    <Skeleton class="w-24 h-4" />
                </div>
            </div>
        {/snippet}
        {#snippet failed(_, reset)}
            <div class="rounded-lg border border-border bg-card p-4 flex flex-col items-center gap-2 text-center" role="alert">
                <h2 class="prose prose-lg font-bold text-foreground">پروفایل بارگذاری نشد</h2>
                <p class="prose prose-sm text-muted-foreground leading-5">اتصال یا سرور مشکل داشت؛ یک بار دیگر امتحان کن.</p>
                <Button
                    type="button"
                    variant="outline"
                    class="min-h-11"
                    onclick={() => void getTraineeProfileFn().refresh().finally(reset)}
                >
                    تلاش دوباره
                </Button>
            </div>
        {/snippet}
        <AddCoach bind:open={addCoachOpen} city={profile.city} />
    </svelte:boundary>
    <div class="mt-auto flex flex-col gap-2">
        <Button type="button" variant="destructive" class="w-full min-h-11" onclick={signOut}>
            <HugeiconsIcon icon={Logout03Icon} size={20} />
            خروج از حساب
        </Button>
    </div>
    <BottomNavbar />
</main>
