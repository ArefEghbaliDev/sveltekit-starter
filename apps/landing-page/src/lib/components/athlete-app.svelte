<script lang="ts">
    import { reveal } from "#lib/reveal.ts";

    const steps = [
        {
            n: "۰۱",
            title: "هدفت را مشخص کن",
            text: "از عضله‌سازی تا تناسب اندام، مسیرت را انتخاب کن.",
        },
        {
            n: "۰۲",
            title: "برنامه‌ات را دنبال کن",
            text: "تمرین و تغذیه را در یک فضای منظم کنار هم داشته باش.",
        },
        {
            n: "۰۳",
            title: "پیشرفتت را ببین",
            text: "عملکردت را ثبت کن و قدم بعدی را آگاهانه بردار.",
        },
    ];
</script>

<section
    id="athletes"
    class="relative grid scroll-mt-24 items-center gap-10 overflow-hidden rounded-xl bg-card p-6 sm:p-10 lg:min-h-180 lg:grid-cols-2 lg:p-16"
    aria-labelledby="athlete-title"
>
    <div class="relative">
        <p class="text-sm font-medium text-primary" use:reveal>برنامه مخصوص هدفت</p>
        <h2 id="athlete-title" class="mt-3 text-4xl leading-[1.5] font-bold lg:text-[44px]" use:reveal={{ delay: 80 }}>
            یک برنامه برای تو؛<br />نه برای همه.
        </h2>
        <p class="mt-5 max-w-lg text-base leading-8 lg:text-[19px] lg:leading-[35px]" use:reveal={{ delay: 160 }}>
            برنامه تمرینی یا رژیمی تنظیم‌شده فقط برای تو؛ با دسترسی ساده به جزئیات هر روز و ثبت روند پیشرفت.
        </p>
        <ol class="mt-8 flex flex-col gap-6">
            {#each steps as s, i}
                <li class="flex items-start gap-4" use:reveal={{ delay: 220 + i * 80 }}>
                    <span class="pt-0.5 text-sm font-medium text-primary">{s.n}</span>
                    <div>
                        <h3 class="text-lg leading-[30px] font-bold">{s.title}</h3>
                        <p class="text-sm leading-6">{s.text}</p>
                    </div>
                </li>
            {/each}
        </ol>
    </div>

    <div class="relative mx-auto flex w-full max-w-xl items-start justify-center gap-4 pb-12 sm:gap-6">
        <img
            src="/images/lime-glow.svg"
            alt=""
            aria-hidden="true"
            class="pointer-events-none absolute top-1/2 left-1/2 size-[120%] max-w-none -translate-x-1/2 -translate-y-1/2"
        />
        <img
            src="/images/athlete-dashboard.png"
            alt="داشبورد ورزشکار در اپلیکیشن"
            class="relative w-[44%] max-w-61 rounded-[22px]"
            loading="lazy"
            use:reveal={{ delay: 150 }}
        />
        <img
            src="/images/personal-plan.png"
            alt="برنامه شخصی در اپلیکیشن"
            class="relative mt-16 w-[44%] max-w-61 rounded-[22px]"
            loading="lazy"
            use:reveal={{ delay: 260 }}
        />
    </div>
</section>
