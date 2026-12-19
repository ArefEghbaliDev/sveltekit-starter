<script lang="ts">
    import { Button } from "@fitness/ui";
    import { reveal } from "#lib/reveal.ts";

    const checks = ["بررسی پیشرفت در برنامه", "مشاهده تمرین‌های تکمیل‌شده", "دریافت و مرور بازخورد برنامه"];
</script>

<section
    id="coaches"
    class="grid scroll-mt-24 items-center gap-10 overflow-hidden rounded-xl bg-primary p-6 text-primary-foreground sm:p-10 lg:min-h-182 lg:grid-cols-2 lg:p-14"
    aria-labelledby="coach-title"
>
    <div>
        <p class="text-sm font-medium" use:reveal>برای مربیان</p>
        <h2
            id="coach-title"
            class="mt-3 text-4xl leading-[1.6] font-bold lg:text-[44px] lg:leading-17.5"
            use:reveal={{ delay: 80 }}
        >
            پیشرفت ورزشکارهات رو<br />در لحظه ببین
        </h2>
        <p class="mt-5 max-w-lg text-base leading-8 lg:text-[19px] lg:leading-8.75" use:reveal={{ delay: 160 }}>
            یک نمای روشن از وضعیت هر ورزشکار؛ از برنامه فعال تا تمرین‌های تکمیل‌شده و بازخورد برنامه.
        </p>
        <ul class="mt-6 flex flex-col gap-3 text-base font-medium lg:text-lg">
            {#each checks as c, i}
                <li use:reveal={{ delay: 220 + i * 70 }}>{c} ✓</li>
            {/each}
        </ul>
        <div class="mt-8 w-full sm:w-75" use:reveal={{ delay: 420 }}>
            <Button
                href="/login"
                class="h-14 w-full bg-primary-foreground px-6 text-lg font-bold text-foreground hover:bg-primary-foreground/90 lg:h-17"
                >شروع مسیر مربیگری ←</Button
            >
        </div>
    </div>

    <div class="relative mx-auto flex w-full max-w-xl items-start justify-center gap-4 sm:gap-6">
        <img
            src="/images/coach-dashboard.png"
            alt="داشبورد مربی"
            class="w-[52%] max-w-69 rounded-[22px]"
            loading="lazy"
            use:reveal={{ delay: 150 }}
        />
        <img
            src="/images/student-progress.png"
            alt="پیشرفت ورزشکار"
            class="mt-20 w-[44%] max-w-58.5 rounded-[20px] sm:mt-28"
            loading="lazy"
            use:reveal={{ delay: 260 }}
        />
    </div>
</section>
