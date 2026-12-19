<script lang="ts">
    import type { SignupInput } from "@fitness/schema";
    import { Button, RadioGroup, RadioGroupItem } from "@fitness/ui";
    import SignupDetailsStep from "./signup-details-step.svelte";
    import SignupOtpStep from "./signup-otp-step.svelte";
    import { cn } from "#lib/utils.ts";
    import { fly } from "svelte/transition";

    let { goBack }: { goBack: () => void } = $props();

    let formData: SignupInput & { email: string } = $state({
        first_name: "",
        last_name: "",
        phone_number: "",
        email: "",
        password: "",
        gender: "male",
        user_type: "trainee",
        city: "",
        province: "",
    });

    let method: "phone" | "email" = $state("phone");

    let step = $state<"type" | "details" | "otp">("type");

    function handleSelectType() {
        step = "details";
    }
</script>

{#snippet UserTypeCard({ type, selected }: { type: "coach" | "trainee"; selected: "coach" | "trainee" })}
    <label
        for={`type_${type}`}
        class={cn("rounded-lg bg-secondary border w-full h-full flex items-center justify-start gap-4 p-4", {
            "text-primary-foreground border-primary": selected === type,
        })}
    >
        <RadioGroupItem value={type} id={`type_${type}`} />
        <div class="flex flex-col">
            <p class="prose prose-lg text-foreground font-medium">
                {type === "coach" ? "مربی" : "ورزشکار"}
            </p>
            <p class="prose prose-sm text-foreground">
                {type === "coach"
                    ? "برنامه تمرینی و غذایی بنویس و پیشرفت ورزشکارهات رو مدیریت کن"
                    : "بهتر و با ثبات بیشتر تمرین کن و راحت تر برنامهت رو دنبال کن"}
            </p>
        </div>
    </label>
{/snippet}

{#key step}
    <div class="flex flex-col flex-1" in:fly={{ y: 12, duration: 200 }}>
        {#if step === "type"}
            <div class="flex flex-col mt-auto gap-6 pb-4">
                <div class="flex flex-col">
                    <p class="prose prose-sm text-foreground">از اینجا شروع کن</p>
                    <h2 class="prose prose-2xl font-bold text-foreground">بدن سالم تر و بهتری بساز</h2>
                    <p class="prose text-foreground">
                        انتخاب کن چجوری میخوای از اپ استفاده کنی تا بتونیم تجربه رو برات بهتر کنیم
                    </p>
                </div>
                <RadioGroup
                    value={formData.user_type}
                    onValueChange={(value: string) => (formData.user_type = value as "coach" | "trainee")}
                >
                    <div class="flex flex-col gap-2 flex-1">
                        {@render UserTypeCard({
                            type: "trainee",
                            selected: formData.user_type,
                        })}
                        {@render UserTypeCard({
                            type: "coach",
                            selected: formData.user_type,
                        })}
                    </div>
                </RadioGroup>
                <Button type="button" size="lg" class="w-full" onclick={handleSelectType}>ادامه</Button>
            </div>
        {:else if step === "details"}
            <SignupDetailsStep
                bind:formData
                {method}
                onMethodChange={(value) => (method = value)}
                {goBack}
                onSent={() => (step = "otp")}
            />
        {:else}
            <SignupOtpStep {formData} {method} goBack={() => (step = "details")} />
        {/if}
    </div>
{/key}
