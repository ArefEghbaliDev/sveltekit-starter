<script lang="ts">
    import { Button } from "@fitness/ui";
    import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { reveal } from "#lib/reveal.ts";
</script>

<section
    class="flex flex-col items-start gap-8 rounded-xl border border-border bg-card p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:px-12 lg:py-16"
    aria-labelledby="cta-title"
    use:reveal
>
    <div>
        <p class="text-sm font-medium text-primary">قدم بعدی از همین‌جا شروع می‌شود</p>
        <h2 id="cta-title" class="mt-3 text-3xl leading-snug font-bold lg:text-4xl lg:leading-14.75">
            مسیر قوی‌تر شدنت را شروع کن.
        </h2>
        <p class="mt-3 text-base leading-7 lg:text-[17px]">چه ورزشکار باشی، چه مربی؛ اینجا برای قدم بعدی توست.</p>
    </div>
    <Button href="/login" class="group h-14 px-6 font-bold lg:shrink-0 w-full lg:w-fit">
        ساخت حساب و شروع مسیر
        <HugeiconsIcon icon={ArrowLeft02Icon} size={20} class="transition-transform group-hover:-translate-x-0.5" />
    </Button>
</section>
