<script lang="ts">
    import { Cancel01Icon, ChevronDownIcon, Copy01Icon, Dumbbell01Icon, PlusIcon, TrashIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        Button,
        Checkbox,
        Collapsible,
        CollapsibleContent,
        CollapsibleTrigger,
        Field,
        FieldError,
        FieldGroup,
        FieldLabel,
        Input,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        InputGroupText,
        Separator,
        Textarea,
    } from "@fitness/ui";

    import { untrack } from "svelte";

    import { createPlan, updatePlan } from "../../data.remote.ts";
    import MovementPickerDrawer from "./movement-picker-drawer.svelte";

    type MovementRow = {
        key: string;
        movementId: string;
        name: string;
        sets: number | undefined;
        reps: number | undefined;
        description: string;
        isSuperset: boolean;
        supersetGroup: number | undefined;
    };

    type SessionRow = {
        key: string;
        name: string;
        notes: string;
        movements: MovementRow[];
    };

    type InitialSession = {
        name: string;
        notes: string;
        movements: {
            movementId: string;
            name: string;
            sets: number;
            reps: number;
            description: string;
            isSuperset: boolean;
            supersetGroup: number | undefined;
        }[];
    };

    type Props = {
        fields: typeof createPlan.fields.sessions | typeof updatePlan.fields.sessions;
        submitted?: boolean;
        initialSessions?: InitialSession[];
    };

    let { fields, submitted = false, initialSessions }: Props = $props();

    // crypto.randomUUID is missing outside secure contexts (plain HTTP).
    function createKey() {
        return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
    }

    // initialSessions only seeds the editor once, at mount.
    let rows = $state<SessionRow[]>(
        untrack(() =>
            initialSessions?.length
                ? initialSessions.map((session) => ({
                      key: createKey(),
                      name: session.name,
                      notes: session.notes,
                      movements: session.movements.map((movement) => ({
                          key: createKey(),
                          ...movement,
                      })),
                  }))
                : [
                      {
                          key: createKey(),
                          name: "جلسه ۱",
                          notes: "",
                          movements: [],
                      },
                  ],
        ),
    );
    let pickerOpen = $state(false);
    let pickerTargetKey = $state<string | null>(null);

    const pickerSelectedMovements = $derived(
        (rows.find((row) => row.key === pickerTargetKey)?.movements ?? []).map((movement) => ({
            id: movement.movementId,
            name: movement.name,
        })),
    );

    function addSession() {
        rows = [
            ...rows,
            {
                key: createKey(),
                name: `جلسه ${rows.length + 1}`,
                notes: "",
                movements: [],
            },
        ];
    }

    function removeSession(key: string) {
        rows = rows.filter((row) => row.key !== key);
    }

    function duplicateSession(key: string) {
        const index = rows.findIndex((row) => row.key === key);
        const source = rows[index];
        if (!source) return;
        const copy: SessionRow = {
            key: createKey(),
            name: source.name,
            notes: source.notes,
            movements: source.movements.map((movement) => ({
                key: createKey(),
                movementId: movement.movementId,
                name: movement.name,
                sets: movement.sets,
                reps: movement.reps,
                description: movement.description,
                isSuperset: movement.isSuperset,
                supersetGroup: movement.supersetGroup,
            })),
        };
        rows = [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)];
    }

    function toggleMovement(movement: { id: string; name: string }) {
        const row = rows.find((candidate) => candidate.key === pickerTargetKey);
        if (!row) return;

        const selected = row.movements.some((m) => m.movementId === movement.id);
        row.movements = selected
            ? row.movements.filter((m) => m.movementId !== movement.id)
            : [
                  ...row.movements,
                  {
                      key: createKey(),
                      movementId: movement.id,
                      name: movement.name,
                      sets: 3,
                      reps: 12,
                      description: "",
                      isSuperset: false,
                      supersetGroup: undefined,
                  },
              ];
    }

    function removeMovement(sessionKey: string, movementKey: string) {
        const row = rows.find((candidate) => candidate.key === sessionKey);
        if (!row) return;
        row.movements = row.movements.filter((movement) => movement.key !== movementKey);
    }

    /**
     * Movements picked one after another are usually the pair of a superset, so a
     * newly checked movement joins the group of the movement right above it.
     */
    function supersetGroupFor(row: SessionRow, movement: MovementRow) {
        const index = row.movements.findIndex((item) => item.key === movement.key);
        const previous = row.movements[index - 1];

        if (previous?.supersetGroup !== undefined) return previous.supersetGroup;

        const used = row.movements.flatMap((item) => (item.supersetGroup === undefined ? [] : item.supersetGroup));

        return used.length ? Math.max(...used) + 1 : 1;
    }

    function setSuperset(row: SessionRow, movement: MovementRow, checked: boolean) {
        movement.isSuperset = checked;
        movement.supersetGroup = checked ? supersetGroupFor(row, movement) : undefined;
    }
</script>

<div class="flex flex-col gap-3">
    {#each rows as row, sessionIndex (row.key)}
        {@const sessionName = fields[sessionIndex].name.as("text")}
        {@const sessionNotes = fields[sessionIndex].notes.as("text")}
        <Collapsible open class="rounded-lg bg-accent border border-border-accent flex flex-col gap-3">
            <div class="flex items-center justify-between border-b p-2">
                <div class="flex items-center justify-start gap-2">
                    <span
                        class="rounded-md w-10 h-10 flex items-center justify-center border border-border-accent bg-accent prose prose-sm text-primary"
                        >{String(sessionIndex + 1).padStart(2, "0")}</span
                    >
                    <div class="flex flex-col">
                        <p class="prose text-foreground leading-none">{row.name}</p>
                        <p class="prose prose-sm text-muted-foreground">
                            {row.movements.length} حرکت
                        </p>
                    </div>
                </div>
                <CollapsibleTrigger class="data-[state=open]:[&_svg]:rotate-180">
                    <HugeiconsIcon icon={ChevronDownIcon} size={20} strokeWidth={2} />
                </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
                <FieldGroup class="p-2">
                    <Field>
                        <Input
                            name={sessionName.name}
                            bind:value={row.name}
                            aria-invalid={!!fields[sessionIndex].name.issues()}
                            placeholder="نام جلسه؛ مثلاً سینه و پشت‌بازو"
                        />
                        <FieldError errors={fields[sessionIndex].name.issues()} />
                    </Field>
                    {#if row.movements.length}
                        <ul class="flex flex-col gap-1.5">
                            {#each row.movements as movement, movementIndex (movement.key)}
                                {@const movementIdField = fields[sessionIndex].movements[movementIndex].movementId.as(
                                    "hidden",
                                    movement.movementId,
                                )}
                                {@const setsField = fields[sessionIndex].movements[movementIndex].sets.as("number")}
                                {@const repsField = fields[sessionIndex].movements[movementIndex].reps.as("number")}
                                {@const descriptionField = fields[sessionIndex].movements[movementIndex].description.as("text")}
                                <li
                                    class="rounded-lg bg-secondary/40 border px-2.5 py-2 flex flex-col gap-2 {movement.isSuperset
                                        ? 'border-primary/40'
                                        : 'border-border'}"
                                >
                                    <input aria-hidden="true" {...movementIdField} />
                                    <div class="flex items-center justify-between gap-2">
                                        <p class="prose prose-sm text-foreground truncate">
                                            {movement.name}
                                        </p>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-xs"
                                            aria-label={`حذف ${movement.name}`}
                                            onclick={() => removeMovement(row.key, movement.key)}
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={16} class="text-destructive" />
                                        </Button>
                                    </div>
                                    <div class="grid grid-cols-2 gap-2">
                                        <Field>
                                            <InputGroup class="h-8">
                                                <InputGroupAddon>
                                                    <InputGroupText>ست</InputGroupText>
                                                </InputGroupAddon>
                                                <InputGroupInput
                                                    dir="ltr"
                                                    id={`sets-${movement.key}`}
                                                    name={setsField.name}
                                                    type="number"
                                                    bind:value={movement.sets}
                                                    aria-invalid={!!fields[sessionIndex].movements[movementIndex].sets.issues()}
                                                />
                                            </InputGroup>
                                            <FieldError errors={fields[sessionIndex].movements[movementIndex].sets.issues()} />
                                        </Field>
                                        <Field>
                                            <InputGroup class="h-8">
                                                <InputGroupAddon>
                                                    <InputGroupText>تکرار</InputGroupText>
                                                </InputGroupAddon>
                                                <InputGroupInput
                                                    dir="ltr"
                                                    id={`reps-${movement.key}`}
                                                    name={repsField.name}
                                                    type="number"
                                                    bind:value={movement.reps}
                                                    aria-invalid={!!fields[sessionIndex].movements[movementIndex].reps.issues()}
                                                />
                                            </InputGroup>
                                            <FieldError errors={fields[sessionIndex].movements[movementIndex].reps.issues()} />
                                        </Field>
                                    </div>
                                    <Field>
                                        <FieldLabel>توضیحات</FieldLabel>
                                        <Textarea
                                            name={descriptionField.name}
                                            bind:value={movement.description}
                                            aria-invalid={!!fields[sessionIndex].movements[movementIndex].description.issues()}
                                            placeholder="توضیحات این حرکت (اختیاری)"
                                            class="min-h-16"
                                        />
                                        <FieldError errors={fields[sessionIndex].movements[movementIndex].description.issues()} />
                                    </Field>
                                    <div class="flex items-center gap-2">
                                        <Checkbox
                                            id={`superset-${movement.key}`}
                                            checked={movement.isSuperset}
                                            onCheckedChange={(checked) => setSuperset(row, movement, checked)}
                                        />
                                        <label class="prose prose-sm text-foreground select-none" for={`superset-${movement.key}`}
                                            >سوپرست</label
                                        >
                                    </div>
                                    {#if movement.isSuperset}
                                        {@const supersetField =
                                            fields[sessionIndex].movements[movementIndex].supersetGroup.as("number")}
                                        <Field>
                                            <InputGroup class="h-8">
                                                <InputGroupAddon>
                                                    <InputGroupText>گروه سوپرست</InputGroupText>
                                                </InputGroupAddon>
                                                <InputGroupInput
                                                    id={`superset-group-${movement.key}`}
                                                    name={supersetField.name}
                                                    type="number"
                                                    min="1"
                                                    dir="ltr"
                                                    bind:value={movement.supersetGroup}
                                                    aria-invalid={!!fields[sessionIndex].movements[
                                                        movementIndex
                                                    ].supersetGroup.issues()}
                                                />
                                            </InputGroup>
                                            <FieldError
                                                errors={fields[sessionIndex].movements[movementIndex].supersetGroup.issues()}
                                            />
                                        </Field>
                                    {/if}
                                </li>
                            {/each}
                        </ul>
                    {:else}
                        <div class="flex flex-col items-center justify-center gap-2">
                            <span
                                class="rounded-lg w-12 h-12 border border-border border-dashed flex items-center justify-center text-muted-foreground"
                            >
                                <HugeiconsIcon icon={Dumbbell01Icon} size={20} />
                            </span>
                            <p class="prose text-foreground">یک شروع تازه</p>
                            <p class="prose prose-sm text-muted-foreground text-center w-2/3">
                                یک حرکت انتخاب کن بعد تعداد ست و تکرار ها رو تعیین کن
                            </p>
                        </div>
                        {#if submitted}
                            <FieldError errors={fields[sessionIndex].movements.issues()} />
                        {/if}
                    {/if}
                    <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        onclick={() => {
                            pickerTargetKey = row.key;
                            pickerOpen = true;
                        }}
                        class="w-full"
                    >
                        <HugeiconsIcon icon={PlusIcon} size={16} />
                        افزودن حرکت
                    </Button>
                    <Field>
                        <FieldLabel>توضیحات</FieldLabel>
                        <Textarea
                            name={sessionNotes.name}
                            bind:value={row.notes}
                            aria-invalid={!!fields[sessionIndex].notes.issues()}
                            placeholder="توضیحات بیشتر در مورد این جلسه"
                            class="min-h-20"
                        />
                        <FieldError errors={fields[sessionIndex].notes.issues()} />
                    </Field>
                    <Separator data-horizontal />
                    <div class="flex items-center justify-between">
                        <Button type="button" variant="ghost" size="xs" onclick={() => duplicateSession(row.key)}>
                            <HugeiconsIcon icon={Copy01Icon} size={16} />
                            تکرار
                        </Button>
                        <Button type="button" variant="ghost" size="xs" onclick={() => removeSession(row.key)}>
                            <HugeiconsIcon icon={TrashIcon} size={16} />
                            حذف
                        </Button>
                    </div>
                </FieldGroup>
            </CollapsibleContent>
        </Collapsible>
    {/each}
    <Button type="button" variant="dashed" onclick={addSession}>
        <HugeiconsIcon icon={PlusIcon} size={18} />
        افزودن جلسه
    </Button>
</div>

<MovementPickerDrawer
    bind:open={pickerOpen}
    title="انتخاب حرکت"
    selectedMovements={pickerSelectedMovements}
    onpick={toggleMovement}
/>
