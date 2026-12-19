<script lang="ts">
    import { reveal } from "#lib/reveal.ts";

    const items = [
        { n: "۰۱", title: "همراه در مسیر پیشرفت", text: "از اولین تمرین تا قدم بعدی" },
        { n: "۰۲", title: "برنامه‌ای برای خودت", text: "متناسب با هدف و شرایط تو" },
        { n: "۰۳", title: "همه‌چیز در یک‌جا", text: "تمرین، تغذیه و ارتباط با مربی" },
    ];
</script>

<section aria-label="مزایای پلتفرم" class="-mt-4 border-b border-border pb-10 lg:mt-0">
    <ul class="grid gap-8 md:grid-cols-3 justify-items-center">
        {#each items as item, i}
            <li class="flex items-start gap-4" use:reveal={{ delay: i * 80 }}>
                <span class="pt-1 text-sm font-medium text-primary">{item.n}</span>
                <div>
                    <h3 class="text-xl leading-9 font-bold lg:text-[21px]">{item.title}</h3>
                    <p class="mt-2 text-base leading-6.5">{item.text}</p>
                </div>
            </li>
        {/each}
    </ul>
</section>
