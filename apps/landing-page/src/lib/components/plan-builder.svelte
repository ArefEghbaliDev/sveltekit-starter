<script lang="ts">
    import { reveal } from "#lib/reveal.ts";

    const features = [
        { tag: "۰۱ / برنامه تمرینی", text: "تمرین‌های هر ورزشکار،\nدر یک برنامه مشخص" },
        { tag: "۰۲ / برنامه رژیمی", text: "تغذیه و تمرین،\nدر کنار یکدیگر" },
    ];
</script>

<section class="grid items-center gap-10 lg:grid-cols-2" aria-labelledby="builder-title">
    <div>
        <p class="text-sm font-medium text-primary" use:reveal>مدیریت ساده‌تر، مربیگری متمرکزتر</p>
        <h2
            id="builder-title"
            class="mt-3 text-4xl leading-[1.6] font-bold lg:text-[42px] lg:leading-16.75"
            use:reveal={{ delay: 80 }}
        >
            برای ورزشکارهات<br />برنامه اختصاصی بنویس
        </h2>
        <p class="mt-5 max-w-xl text-base leading-8 lg:text-[19px] lg:leading-8.75" use:reveal={{ delay: 160 }}>
            برای هر ورزشکار، یک برنامه فعال تمرینی و یک برنامه فعال رژیمی داشته باش؛ منظم، در دسترس و متناسب با مسیر هر نفر.
        </p>
        <ul class="mt-8 grid gap-4 sm:grid-cols-2">
            {#each features as f, i}
                <li class="rounded-lg border border-border bg-card p-5 font-medium" use:reveal={{ delay: 220 + i * 80 }}>
                    <p class="text-sm text-primary">{f.tag}</p>
                    <p class="mt-3 text-[17px] leading-7 whitespace-pre-line">{f.text}</p>
                </li>
            {/each}
        </ul>
    </div>

    <div class="flex justify-center">
        <img
            src="/images/program-builder.png"
            alt="ابزار ساخت برنامه اختصاصی برای ورزشکار"
            class="w-full max-w-70 rounded-[22px]"
            loading="lazy"
            use:reveal={{ delay: 150 }}
        />
    </div>
</section>
