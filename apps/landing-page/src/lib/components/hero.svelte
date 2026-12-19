<script lang="ts">
    import { Button } from "@fitness/ui";
    import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { reveal } from "#lib/reveal.ts";

    const highlights = [
        { title: "تمرین هدفمند", text: "برنامه شخصی‌سازی‌شده" },
        { title: "تغذیه متعادل", text: "در کنار برنامه تمرین" },
        { title: "پیشرفت مداوم", text: "ثبت و بررسی عملکرد" },
    ];
</script>

<section class="grid overflow-hidden rounded-xl bg-card lg:min-h-176 lg:grid-cols-2" aria-labelledby="hero-title">
    <div class="flex flex-col gap-5 p-6 sm:p-10 lg:p-14">
        <p class="text-sm font-medium text-primary" use:reveal>مسیری روشن برای قوی‌تر شدن</p>
        <h1
            id="hero-title"
            class="text-4xl leading-normal font-bold sm:text-5xl lg:text-[54px] lg:leading-normal"
            use:reveal={{ delay: 80 }}
        >
            پلتفرم اختصاصی<br />مربیان و ورزشکاران
        </h1>
        <p class="max-w-lg text-base leading-8 sm:text-xl sm:leading-[1.85]" use:reveal={{ delay: 160 }}>
            برنامه تمرین و تغذیه مخصوص تو، ارتباط با مربی و پیگیری پیشرفت؛ همه در یک مسیر منظم و یک‌جا.
        </p>

        <div class="mt-2 flex flex-col gap-3 sm:flex-row" use:reveal={{ delay: 240 }}>
            <Button href="/login" class="group h-14 px-6 text-lg font-bold sm:min-w-52 lg:h-19 lg:min-w-79 lg:text-[19px]">
                شروع مسیر من
                <HugeiconsIcon icon={ArrowLeft02Icon} size={20} class="transition-transform group-hover:-translate-x-0.5" />
            </Button>
            <Button
                href="/coach"
                variant="outline"
                class="h-14 border-border bg-card px-6 text-lg font-bold sm:min-w-40 lg:h-19 lg:text-[19px]">من مربی هستم</Button
            >
        </div>

        <p class="text-sm font-medium" use:reveal={{ delay: 320 }}>متناسب با هدف تو • همراه با مربی • قابل پیگیری</p>
        <hr class="border-border" />

        <dl class="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {#each highlights as item, i}
                <div use:reveal={{ delay: 380 + i * 60 }}>
                    <dt class="text-[17px] leading-7 font-bold">{item.title}</dt>
                    <dd class="mt-1 text-[13px] leading-5">{item.text}</dd>
                </div>
            {/each}
        </dl>
    </div>
    <div class="relative order-first min-h-80 lg:order-0 lg:min-h-0">
        <img
            src="/images/hero-gym-training.png"
            alt=""
            class="hero-image absolute inset-0 size-full object-cover"
            loading="eager"
            fetchpriority="high"
        />
        <div class="absolute inset-0 bg-linear-to-b from-transparent to-black/90" aria-hidden="true"></div>
        <p class="absolute inset-s-6 top-6 text-sm font-medium" dir="ltr">GYMLAB&nbsp; /&nbsp; TRAIN WITH PURPOSE</p>
        <div
            class="absolute inset-x-4 bottom-4 rounded-lg border border-border bg-background p-5 sm:inset-x-8 sm:bottom-8 lg:inset-e-8 lg:inset-s-8 lg:max-w-88"
            use:reveal={{ delay: 300 }}
        >
            <p class="text-sm font-medium text-primary">برنامه امروز</p>
            <p class="mt-2 text-[19px] leading-8 font-bold">قدرت، با تمرکز روی پیشرفت</p>
            <p class="mt-1 text-sm">تمرین قدرتی / بالاتنه</p>
            <div
                class="mt-4 h-1.5 rounded-xs bg-border"
                role="progressbar"
                aria-valuenow="50"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="پیشرفت برنامه امروز"
            >
                <div class="hero-progress h-full w-1/2 rounded-xs bg-primary"></div>
            </div>
        </div>
    </div>
</section>

<style>
    .hero-image {
        animation: hero-zoom 900ms var(--motion-ease-out) both;
    }

    .hero-progress {
        transform-origin: right;
        animation: progress-fill 900ms var(--motion-ease-out) 450ms both;
    }

    @keyframes hero-zoom {
        from {
            transform: scale(1.06);
        }
        to {
            transform: scale(1);
        }
    }

    @keyframes progress-fill {
        from {
            transform: scaleX(0);
        }
        to {
            transform: scaleX(1);
        }
    }
</style>
