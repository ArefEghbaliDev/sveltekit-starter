<script lang="ts">
    import { reveal } from "#lib/reveal.ts";

    const programs = [
        {
            badge: "تمرین قدرتی",
            label: "قدرت و عضله‌سازی",
            title: "هر جلسه، یک قدم جلوتر",
            text: "برنامه تمرین قدرتی متناسب با سطح تو، با امکان ثبت و پیگیری عملکرد.",
            img: "/images/hero-gym-training.png",
        },
        {
            badge: "آمادگی جسمانی",
            label: "تناسب اندام",
            title: "قوی‌تر، با ریتم خودت",
            text: "تمرین‌های هدفمند برای بهبود آمادگی جسمانی و ساختن یک روتین پایدار.",
            img: "/images/program-fitness.png",
        },
        {
            badge: "تغذیه متعادل",
            label: "تغذیه و سبک زندگی",
            title: "عادت‌های بهتر، هر روز",
            text: "رژیم غذایی متناسب با هدفت، در کنار یک برنامه تمرینی منظم.",
            img: "/images/program-nutrition.png",
        },
    ];
</script>

<section id="programs" class="scroll-mt-24" aria-labelledby="programs-title">
    <p class="text-sm font-medium text-primary" use:reveal>برای ورزشکاران</p>
    <h2
        id="programs-title"
        class="mt-2 text-3xl leading-snug font-bold lg:text-[38px] lg:leading-[1.65]"
        use:reveal={{ delay: 80 }}
    >
        برای هر هدفی، یک برنامه اختصاصی
    </h2>
    <p class="mt-3 max-w-2xl text-base leading-8 lg:text-lg" use:reveal={{ delay: 160 }}>
        هدفت را انتخاب کن؛ مسیرت را با برنامه تمرین و تغذیه مناسب ادامه بده.
    </p>
    <ul class="mt-8 grid gap-5 md:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-5.5">
        {#each programs as p, i}
            <li
                class="group flex flex-col overflow-hidden rounded-lg border border-border bg-card"
                use:reveal={{ delay: i * 100 }}
            >
                <div class="relative h-56 overflow-hidden lg:h-62">
                    <img
                        src={p.img}
                        alt=""
                        class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        loading="lazy"
                    />
                    <span class="absolute inset-s-4 top-4 rounded-full bg-background px-4 py-1 text-[13px] font-medium"
                        >{p.badge}</span
                    >
                </div>
                <div class="flex flex-1 flex-col gap-2 p-5 lg:p-6">
                    <p class="text-sm font-medium text-primary">{p.label}</p>
                    <h3 class="text-2xl leading-[1.6] font-bold lg:text-[25px]">{p.title}</h3>
                    <p class="text-base leading-7.5">{p.text}</p>
                </div>
            </li>
        {/each}
    </ul>
</section>
