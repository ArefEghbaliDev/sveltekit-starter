import z from "zod/v4";

export const planTypeSchema = z.enum(["diet", "workout"]);
export type PlanType = z.infer<typeof planTypeSchema>;

export const planEndedReasonSchema = z.enum(["coach_removed", "trainee_left"]);
export type PlanEndedReason = z.infer<typeof planEndedReasonSchema>;

export const planBaseSchema = z.object({
    id: z.string(),
    traineeId: z.string(),
    requestId: z.string().nullable(),
    title: z.string(),
    description: z.string().nullable(),
    type: planTypeSchema,
    duration: z.number().int(),
    completedAt: z.date().nullable(),
    endedReason: planEndedReasonSchema.nullable(),
    createdAt: z.date(),
    traineeName: z.string(),
});
export type Plan = z.infer<typeof planBaseSchema>;

export const planSessionSchema = z.object({
    id: z.string(),
    planId: z.string(),
    position: z.number(),
    name: z.string(),
    notes: z.string().nullable(),
    startDate: z.date().nullable(),
    endDate: z.date().nullable(),
});
export type PlanSession = z.infer<typeof planSessionSchema>;

export const planMovementSchema = z.object({
    id: z.string(),
    sessionId: z.string(),
    movementId: z.string(),
    position: z.number(),
    sets: z.number(),
    reps: z.number(),
});
export type planMovement = z.infer<typeof planMovementSchema>;

export const planMealSchema = z.object({
    id: z.string(),
    planId: z.string(),
    dayOfWeek: z.number(),
    position: z.number(),
    name: z.string(),
    description: z.string().nullable(),
    calories: z.number().nullable(),
});
export type PlanMeal = z.infer<typeof planMealSchema>;

// ---------- plan composer (create flow) ----------

export const planInsertSchema = planBaseSchema
    .pick({
        traineeId: true,
        requestId: true,
        title: true,
        description: true,
        type: true,
        duration: true,
    })
    .extend({
        traineeId: z.string().min(1, "ورزشکار را انتخاب کنید"),
        requestId: z.uuid().optional(),
        title: z.string().trim().min(1, "عنوان برنامه را بنویسید"),
        description: z.string().optional(),
        duration: z
            .number({ error: "مدت برنامه اجباری است" })
            .int({ error: "مدت برنامه باید عدد باشه" })
            .min(1, "حداقل یک هفته انتخاب کنید")
            .max(104, "حداکثر ۱۰۴ هفته"),
    });
export type PlanInsert = z.infer<typeof planInsertSchema>;

export const sessionDraftSchema = z
    .object({
        name: z.string().trim().min(1, "نام جلسه را بنویسید"),
        notes: z.string().trim().optional(),
        movements: z
            .array(
                z.object({
                    movementId: z.uuid(),
                    sets: z.number().int().min(1, "تعداد ست را درست وارد کنید"),
                    reps: z.number().int().min(1, "تعداد تکرار را درست وارد کنید"),
                    description: z.string().trim().optional(),
                    supersetGroup: z.number().int().min(1, "شماره گروه سوپرست را درست وارد کنید").optional(),
                }),
                { error: "حداقل یک حرکت انتخاب کنید" },
            )
            .min(1, "حداقل یک حرکت انتخاب کنید"),
    })
    .superRefine((data, ctx) => {
        // Superset groups are scoped to their own session, so the same number in
        // two sessions is two independent groups.
        const groups = new Map<number, number[]>();

        data.movements.forEach((movement, index) => {
            if (movement.supersetGroup === undefined) return;
            groups.set(movement.supersetGroup, [...(groups.get(movement.supersetGroup) ?? []), index]);
        });

        for (const indexes of groups.values()) {
            if (indexes.length < 2) {
                ctx.addIssue({
                    code: "custom",
                    path: ["movements", indexes[0], "supersetGroup"],
                    message: "هر گروه سوپرست باید حداقل دو حرکت داشته باشد",
                });
                continue;
            }

            const first = indexes[0];
            const last = indexes[indexes.length - 1];

            if (last - first + 1 !== indexes.length) {
                ctx.addIssue({
                    code: "custom",
                    path: ["movements", last, "supersetGroup"],
                    message: "حرکت‌های یک گروه سوپرست باید پشت سر هم باشند",
                });
            }
        }
    });
export type SessionDraft = z.infer<typeof sessionDraftSchema>;

export const mealDraftSchema = z.object({
    dayOfWeek: z.number().int().min(1).max(7),
    name: z.string().trim().min(1, "نام وعده را بنویسید"),
    description: z.string().optional(),
    calories: z.number().int().min(0, "کالری را درست وارد کنید").optional(),
});
export type MealDraft = z.infer<typeof mealDraftSchema>;

export const planComposeSchema = z
    .object({
        plan: planInsertSchema,
        sessions: z.array(sessionDraftSchema).default([]),
        meals: z.array(mealDraftSchema).default([]),
    })
    .superRefine((data, ctx) => {
        if (data.plan.type === "workout" && data.sessions.length === 0) {
            ctx.addIssue({
                code: "custom",
                path: ["sessions"],
                message: "حداقل یک جلسه اضافه کنید",
            });
        }

        if (data.plan.type === "diet" && data.meals.length === 0) {
            ctx.addIssue({
                code: "custom",
                path: ["meals"],
                message: "حداقل یک وعده اضافه کنید",
            });
        }
    });
export type PlanCompose = z.infer<typeof planComposeSchema>;

// ---------- plan editor (update flow) ----------
// Trainee and type are locked at creation: they are not part of the update
// payload and the server always derives them from the stored plan row.

export const planUpdateSchema = z.object({
    planId: z.uuid(),
    plan: planInsertSchema.pick({
        title: true,
        description: true,
        duration: true,
    }),
    sessions: z.array(sessionDraftSchema).default([]),
    meals: z.array(mealDraftSchema).default([]),
});
export type PlanUpdate = z.infer<typeof planUpdateSchema>;

export const planRequestStatusSchema = z.enum(["pending", "fulfilled", "rejected"]);
export type PlanRequestStatus = z.infer<typeof planRequestStatusSchema>;

export const planRequestSchema = z.object({
    id: z.string(),
    traineeId: z.string(),
    type: planTypeSchema,
    notes: z.string().nullable(),
    audio_note_url: z.string().nullable(),
    images: z.array(z.string()),
    status: planRequestStatusSchema,
    createdAt: z.date(),
});
export type PlanRequest = z.infer<typeof planRequestSchema>;

export const insertPlanRequestSchema = planRequestSchema
    .pick({
        traineeId: true,
        type: true,
        notes: true,
        audio_note_url: true,
        images: true,
    })
    .extend({
        coachId: z.string(),
    });
export type InsertPlanRequest = z.infer<typeof insertPlanRequestSchema>;

export const planRequestDetailSchema = planRequestSchema.extend({
    traineeName: z.string(),
});
export type PlanRequestDetail = z.infer<typeof planRequestDetailSchema>;

// ---------- plan progress (session based) ----------

// reachedSessions counts sessions the trainee has completed or is currently on
export const planProgressSchema = z.object({
    totalSessions: z.number(),
    reachedSessions: z.number(),
});
export type PlanProgress = z.infer<typeof planProgressSchema>;

// ---------- plan detail (coach view) ----------

export const planMovementDetailSchema = planMovementSchema.extend({
    name: z.string(), // movement name from the library
    description: z.string().nullable(),
    supersetGroup: z.number().nullable(),
    status: z.string(),
});
export type PlanMovementDetail = z.infer<typeof planMovementDetailSchema>;

export const planSessionDetailSchema = planSessionSchema.extend({
    movements: z.array(planMovementDetailSchema),
});
export type PlanSessionDetail = z.infer<typeof planSessionDetailSchema>;

export const planDetailSchema = z.object({
    plan: planBaseSchema.omit({
        traineeName: true,
    }),
    trainee: z.object({
        id: z.string(),
        name: z.string(),
        image: z.string().nullable(),
    }),
    progress: planProgressSchema,
    hasStarted: z.boolean(), // true once the trainee has started any session
    sessions: z.array(planSessionDetailSchema), // filled for workout plans
    meals: z.array(planMealSchema), // filled for diet plans
});
export type PlanDetail = z.infer<typeof planDetailSchema>;
