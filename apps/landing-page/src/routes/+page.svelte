<script lang="ts">
    import Navbar from "#lib/components/navbar.svelte";
    import Hero from "#lib/components/hero.svelte";
    import Benefits from "#lib/components/benefits.svelte";
    import Programs from "#lib/components/programs.svelte";
    import AthleteApp from "#lib/components/athlete-app.svelte";
    import CoachMonitor from "#lib/components/coach-monitor.svelte";
    import PlanBuilder from "#lib/components/plan-builder.svelte";
    import ClosingCta from "#lib/components/closing-cta.svelte";
    import Footer from "#lib/components/footer.svelte";
    import { page } from "$app/state";

    const title = "پلتفرم اختصاصی مربیان و ورزشکاران | GymLab";
    const description = "برنامه تمرین و تغذیه مخصوص تو، ارتباط با مربی و پیگیری پیشرفت؛ همه در یک مسیر منظم و یک‌جا.";
    const image = $derived(`${page.url.origin}/images/og_tag.png`);
    const url = $derived(`${page.url.origin}${page.url.pathname}`);
</script>

<svelte:head>
    <title>{title}</title>
    <meta name="description" content={description} />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="GymLab" />
    <meta property="og:locale" content="fa_IR" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={url} />
    <meta property="og:image" content={image} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="GymLab — اتصال مربیان و ورزشکاران" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={image} />
</svelte:head>

<div class="mx-auto flex w-full max-w-360 flex-col gap-12 px-4 pb-10 sm:px-8 lg:gap-10 lg:px-20">
    <Navbar />
    <main class="flex flex-col gap-16 lg:gap-24">
        <Hero />
        <Benefits />
        <Programs />
        <AthleteApp />
        <CoachMonitor />
        <PlanBuilder />
        <ClosingCta />
    </main>
    <Footer />
</div>
