<script lang="ts">
    import { cn } from "cn";

    type Props = {
        current: "trainee" | "info" | "build";
    };

    let { current }: Props = $props();
</script>

{#snippet StepItem(
    stepNumber: number,
    label: string,
    currentStep: "trainee" | "info" | "build",
    step: "trainee" | "info" | "build",
)}
    <div class="flex items-center justify-start gap-1 flex-1">
        <span
            class={cn(
                "min-w-7 h-7 rounded-full flex items-center justify-center bg-transparent border prose text-[12px] text-muted-foreground",
                {
                    "bg-primary border-primary text-primary-foreground": currentStep === step,
                },
            )}>{String(stepNumber).padStart(2, "0")}</span
        >
        <p
            class={cn("prose prose-sm text-muted-foreground", {
                "text-foreground": currentStep === step,
            })}
        >
            {label}
        </p>
        <span
            class={cn("w-full h-px bg-border", {
                "bg-primary": currentStep < step,
                hidden: step === "build",
            })}
        ></span>
    </div>
{/snippet}

<div class="flex items-center justify-start gap-1 p-4">
    {@render StepItem(1, "ورزشکار", current, "trainee")}
    {@render StepItem(2, "جزئیات", current, "info")}
    {@render StepItem(3, "جلسات", current, "build")}
</div>
