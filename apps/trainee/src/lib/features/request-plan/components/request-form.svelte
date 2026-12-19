<script lang="ts">
    import { onDestroy } from "svelte";
    import {
        Button,
        buttonVariants,
        Drawer,
        DrawerContent,
        DrawerDescription,
        DrawerFooter,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
        Field,
        FieldDescription,
        FieldError,
        FieldGroup,
        FieldLabel,
        Textarea,
    } from "@fitness/ui";
    import { Dumbbell01Icon, Mic01Icon, PlusIcon, Restaurant01Icon, Upload01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import { createPlanRequest } from "../data.remote.ts";
    import { requestPlanSchema, type RequestPlanType } from "../types.ts";

    type Props = {
        inline?: boolean;
        hasCoach?: boolean;
        activePlanTypes?: RequestPlanType[];
    };
    let { inline = false, hasCoach = true, activePlanTypes = [] }: Props = $props();

    const formKey = $derived(inline ? "request-plan-inline" : "request-plan-drawer");

    const form = $derived(createPlanRequest.for(formKey).preflight(requestPlanSchema));

    const type = $derived(form.fields.type.value() as RequestPlanType | null);

    const hasActivePlanOfType = $derived(type !== null && activePlanTypes.includes(type));

    const MAX_IMAGES = 3;

    let open = $state(false);
    let images = $state<{ key: string; url: string }[]>([]);
    let audio = $state<{ key: string; url: string } | null>(null);
    let uploading = $state(0);
    let submitError = $state<string | null>(null);

    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let chunks: Blob[] = [];
    let timer: ReturnType<typeof setInterval> | undefined;
    let recording = $state(false);
    let recordSeconds = $state(0);

    const typeOptions = [
        { id: "workout" as const, label: "تمرینی", icon: Dumbbell01Icon },
        { id: "diet" as const, label: "غذایی", icon: Restaurant01Icon },
    ];

    function formIssues(everything: readonly { message: string; path: Array<string | number> }[] | undefined) {
        return (everything ?? []).filter((issue) => issue.path.length === 0);
    }

    async function uploadFile(file: File) {
        uploading += 1;
        try {
            const body = new FormData();
            body.append("file", file);
            const res = await fetch("/api/request-plan/upload", { method: "POST", body });
            const data = (await res.json().catch(() => ({}))) as {
                error?: string;
                key?: string;
                url?: string;
                kind?: "image" | "audio";
            };
            if (!res.ok || !data.key || !data.url) {
                throw new Error(data.error ?? "آپلود ناموفق بود");
            }
            return data as { key: string; url: string; kind: "image" | "audio" };
        } finally {
            uploading -= 1;
        }
    }

    async function onPickImages(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        const files = Array.from(input.files ?? []);
        input.value = "";
        submitError = null;

        for (const file of files) {
            if (images.length >= MAX_IMAGES) break;
            try {
                const data = await uploadFile(file);
                if (data.kind !== "image") continue;
                images = [...images, { key: data.key, url: data.url }];
            } catch (err) {
                submitError = (err as Error).message;
            }
        }
    }

    function removeImage(index: number) {
        images = images.filter((_, i) => i !== index);
    }

    function stopStream() {
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
    }

    async function startRecording() {
        submitError = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            chunks = [];
            recorder = new MediaRecorder(stream);
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data);
            };
            recorder.onstop = async () => {
                stopStream();
                clearInterval(timer);
                recording = false;
                const type = recorder?.mimeType || "audio/webm";
                const blob = new Blob(chunks, { type });
                if (blob.size === 0) return;
                try {
                    const data = await uploadFile(new File([blob], `note.${type.includes("ogg") ? "ogg" : "webm"}`, { type }));
                    if (data.kind === "audio") audio = { key: data.key, url: data.url };
                } catch (err) {
                    submitError = (err as Error).message;
                }
            };
            recorder.start();
            recording = true;
            recordSeconds = 0;
            timer = setInterval(() => (recordSeconds += 1), 1000);
        } catch {
            submitError = "دسترسی به میکروفون ممکن نشد";
        }
    }

    function stopRecording() {
        recorder?.stop();
    }

    function toggleRecording() {
        if (recording) stopRecording();
        else void startRecording();
    }

    function removeAudio() {
        audio = null;
    }

    function resetForm() {
        images = [];
        audio = null;
        submitError = null;
    }

    onDestroy(() => {
        clearInterval(timer);
        stopStream();
    });
</script>

{#snippet formBody()}
    <form
        class={cn("flex flex-col gap-4 pb-6 flex-1 h-[calc(80dvh-86px)]", {
            "h-full": inline,
        })}
        {...form.enhance(async (submitted) => {
            submitError = null;

            if (!type) {
                submitError = "نوع برنامه را انتخاب کن";
                return;
            }
            if (!form.fields.notes.value()?.trim() && !audio) {
                submitError = "حداقل یک توضیح یا یک وویس لازم است";
                return;
            }

            try {
                const ok = await submitted.submit();
                if (ok) {
                    resetForm();
                    submitted.element.reset();
                    open = false;
                }
            } catch {
                submitError = "ثبت درخواست ناموفق بود، دوباره تلاش کن";
            }
        })}
    >
        <input aria-hidden="true" {...form.fields.audioKey.as("hidden", audio?.key ?? "")} />
        {#each images as image, index (image.key)}
            <input aria-hidden="true" {...form.fields.imageKeys[index].as("hidden", image.key)} />
        {/each}
        <div class="flex-1 overflow-y-auto space-y-4 p-4">
            <FieldGroup>
                <Field>
                    <FieldLabel required={true}>نوع برنامه</FieldLabel>
                    <div class="grid grid-cols-2 gap-3">
                        {#each typeOptions as option (option.id)}
                            <label
                                class="rounded-lg bg-card border border-border p-4 flex flex-col items-center gap-2 text-center cursor-pointer active:translate-y-px has-checked:border-primary has-checked:bg-primary/5"
                            >
                                <input class="sr-only" {...form.fields.type.as("radio", option.id, type === option.id)} />
                                <span class="rounded-full w-12 h-12 bg-primary/10 text-primary flex items-center justify-center">
                                    <HugeiconsIcon icon={option.icon} size={22} />
                                </span>
                                <p class="prose text-foreground font-medium">{option.label}</p>
                            </label>
                        {/each}
                    </div>
                    {#if hasActivePlanOfType}
                        <p class="prose prose-sm text-destructive" role="status">
                            برای این نوع برنامه یک برنامه فعال داری. اگر برنامه فعلی‌ات تموم نشده، برنامه جدید جایگزین برنامه الان
                            ت میشه
                        </p>
                    {/if}
                    <FieldError errors={form.fields.type.issues()} />
                </Field>
                <Field data-invalid={!!form.fields.notes.issues()}>
                    <FieldLabel for="request-notes">توضیح هدف و انتظارت</FieldLabel>
                    <Textarea
                        {...form.fields.notes.as("text")}
                        id="request-notes"
                        placeholder="از هدفت از برنامه بنویس یا یه وویس ضبط کن"
                        class="min-h-28"
                    />
                    <FieldError errors={form.fields.notes.issues()} />
                </Field>
                <Field>
                    <FieldLabel>وویس</FieldLabel>
                    {#if audio}
                        <div class="flex flex-col gap-2">
                            <audio class="w-full" controls src={audio.url}></audio>
                            <div class="flex gap-2">
                                <Button type="button" variant="outline" size="sm" class="flex-1" onclick={toggleRecording}>
                                    ضبط مجدد
                                </Button>
                                <Button type="button" variant="ghost" size="sm" class="flex-1" onclick={removeAudio}>حذف</Button>
                            </div>
                        </div>
                    {:else}
                        <button
                            type="button"
                            class={cn(
                                "rounded-md border bg-secondary px-2 py-4 flex flex-col items-center justify-center gap-2",
                                recording && "border-destructive",
                            )}
                            onclick={toggleRecording}
                        >
                            <span
                                class={cn(
                                    "w-12 h-12 rounded-full flex items-center justify-center",
                                    recording ? "bg-destructive text-destructive-foreground" : "bg-primary/10 text-primary",
                                )}
                            >
                                <HugeiconsIcon icon={Mic01Icon} size={22} />
                            </span>
                            <span class="prose font-medium text-foreground select-none">
                                {recording ? `در حال ضبط… ${recordSeconds} ثانیه` : "ضبط وویس"}
                            </span>
                            <span class="prose prose-sm text-muted-foreground select-none">
                                {recording ? "برای توقف دوباره بزن" : "حداکثر ۱۰ مگابایت"}
                            </span>
                        </button>
                    {/if}
                </Field>
                <Field>
                    <FieldLabel>عکس از فیزیکت</FieldLabel>
                    <FieldDescription>حداکثر ۳ عکس، هر کدام ۵ مگابایت</FieldDescription>
                    <div class="grid grid-cols-3 gap-2">
                        {#each images as image, index (image.key)}
                            <div class="relative aspect-square overflow-hidden rounded-md border bg-secondary">
                                <img src={image.url} alt="فیزیک {index + 1}" class="h-full w-full object-cover" />
                                <button
                                    type="button"
                                    aria-label="حذف عکس"
                                    class="absolute top-1 left-1 h-6 w-6 rounded-full bg-background/80 text-foreground text-sm leading-none"
                                    onclick={() => removeImage(index)}
                                >
                                    ×
                                </button>
                            </div>
                        {/each}
                        {#if images.length < MAX_IMAGES}
                            <label
                                class="aspect-square rounded-md border border-dashed bg-secondary flex flex-col items-center justify-center gap-1 cursor-pointer"
                            >
                                <HugeiconsIcon icon={Upload01Icon} size={20} class="text-foreground" />
                                <span class="prose prose-sm text-muted-foreground select-none">
                                    {uploading > 0 ? "…" : "افزودن"}
                                </span>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    multiple
                                    class="hidden"
                                    onchange={onPickImages}
                                />
                            </label>
                        {/if}
                    </div>
                </Field>
            </FieldGroup>
            {#each formIssues(form.fields.allIssues()) as issue (issue)}
                <p class="prose prose-sm text-destructive" role="alert">{issue.message}</p>
            {/each}
            {#if submitError}
                <p class="prose prose-sm text-destructive" role="alert">{submitError}</p>
            {/if}
        </div>
        <DrawerFooter class="p-0 px-4 pb-8 min-h-11">
            <Button type="submit" class="w-full" disabled={!!form.pending || uploading > 0}>
                {form.pending ? "در حال ارسال…" : "ارسال درخواست"}
            </Button>
        </DrawerFooter>
    </form>
{/snippet}

{#snippet noCoach()}
    <section class="p-4">
        <div class="rounded-lg border bg-secondary p-4 flex flex-col gap-3">
            <div class="flex flex-col gap-1">
                <h2 class="prose prose-lg font-medium text-foreground">مربی نداری</h2>
                <p class="prose prose-sm text-muted-foreground">
                    برای اینکه بتونی از مربی‌ت برنامه بخوای، اول باید یک مربی به تو وصل بشه.
                </p>
            </div>
            {#if inline}
                <Button href="/" size="lg">بازگشت به خانه</Button>
            {:else}
                <Button type="button" size="lg" onclick={() => (open = false)}>متوجه شدم</Button>
            {/if}
        </div>
    </section>
{/snippet}

{#if inline}
    {#if hasCoach}
        {@render formBody()}
    {:else}
        {@render noCoach()}
    {/if}
{:else}
    <Drawer bind:open>
        <DrawerTrigger class={cn(buttonVariants({ variant: "link", size: "icon" }), "absolute left-4")}>
            <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={2} />
        </DrawerTrigger>
        <DrawerContent>
            {#if hasCoach}
                <DrawerHeader>
                    <DrawerTitle>درخواست برنامه</DrawerTitle>
                    <DrawerDescription>هدفت از برنامه رو بگو تا مربی بر اساس اون برات بنویسه</DrawerDescription>
                </DrawerHeader>

                {@render formBody()}
            {:else}
                {@render noCoach()}
            {/if}
        </DrawerContent>
    </Drawer>
{/if}
