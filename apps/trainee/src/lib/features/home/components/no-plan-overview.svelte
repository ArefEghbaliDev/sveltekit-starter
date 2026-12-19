<script lang="ts">
    import { Button } from "@fitness/ui";
    import { ChevronLeftIcon, PlusIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
</script>

{#snippet StepCard(stepNumber: string, title: string, description: string)}
    <div class="rounded-lg border bg-secondary p-2 flex items-center justify-start gap-2">
        <span class="bg-muted w-8 h-8 rounded-lg flex items-center justify-center text-primary prose prose-sm font-medium">
            {stepNumber}
        </span>
        <div class="flex flex-col">
            <p class="prose text-foreground">{title}</p>
            <p class="prose prose-sm text-muted-foreground">{description}</p>
        </div>
    </div>
{/snippet}

<div class="rounded-lg border border-accent bg-secondary relative overflow-clip p-4 flex flex-col">
    <div class="rounded-full w-60 h-60 bg-primary/11 absolute -top-20 -left-20 blur-[23px]"></div>
    <span class="w-14 h-14 rounded-lg border border-primary/25 bg-primary/8 flex items-center justify-center text-primary">
        <HugeiconsIcon icon={PlusIcon} size={24} />
    </span>
    <div class="flex flex-col gap-1 py-8">
        <p class="prose prose-sm text-muted-foreground">هرموقع آماده بودی</p>
        <h2 class="prose prose-2xl font-bold text-foreground leading-8">
            یک برنامه مناسب <br /> برای هدف هات بگیر
        </h2>
        <p class="prose prose-sm text-muted-foreground">
            یک برنامه فعال نداری هنوز، از مربی ت درخواست یک برنامه کن و ما بقیه راه رو بهت نشون میدیم
        </p>
    </div>
    <Button type="button" size="lg" href="/request-plan">
        درخواست برنامه
        <HugeiconsIcon icon={ChevronLeftIcon} size={20} />
    </Button>
</div>
<section class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
        <h4 class="prose prose-lg text-foreground font-medium">چطور کار میکنه؟</h4>
        <p class="prose text-muted-foreground">3 قدم ساده</p>
    </div>
    <div class="flex flex-col gap-2">
        {@render StepCard("01", "نوع برنامه رو انتخاب کن", "برنامه تمرینی یا رژیمی")}
        {@render StepCard("02", "شرایطت رو مشخص کن", "سختی تمرین، زمان و هدفت")}
        {@render StepCard("03", "طبق برنامه تمرین کن", "پیشرفتت رو هم خودت هم مربی ت میتونید چک کنید")}
    </div>
</section>
