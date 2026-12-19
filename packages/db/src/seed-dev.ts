import { and, eq, inArray, or, type SQL } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getDb, requireEnv } from "./client.ts";
import { assertDevDatabaseUrl } from "./dev-seed-guard.ts";
import { account, user } from "./auth-schema.ts";
import {
    category,
    coach,
    coachSubscription,
    coachTraineeRequest,
    movement,
    movementCategory,
    plan,
    planMeal,
    planMovement,
    planRequest,
    planSession,
    planSessionHistory,
    subscriptionPlan,
    trainee,
} from "./schema.ts";

const COACH_PASSWORD = "CoachPass123!";
const TRAINEE_PASSWORD = "TraineePass123!";

type PlanDuration = "trial" | "one_month" | "three_months" | "one_year";

type CoachSeed = {
    phone: string;
    name: string;
    code: string;
    province: string;
    city: string;
    description: string | null;
    isOnboarded: boolean;
    scenario: string;
    subscription?: {
        duration: PlanDuration;
        status: "active" | "pending" | "expired";
        startsAt: Date | null;
        endsAt: Date | null;
    };
};

type TraineeSeed = {
    phone: string;
    name: string;
    gender: string;
    province: string;
    city: string;
    experience: "beginner" | "intermediate" | "professional" | null;
    availability: string | null;
    goal: string | null;
    height: number | null;
    weight: number | null;
    coachPhone: string | null;
    scenario: string;
    isOnboarded?: boolean;
    suspensionReason?: string;
};

const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * 86_400_000);
const daysAhead = (days: number) => new Date(now + days * 86_400_000);

const coachSeeds: CoachSeed[] = [
    {
        phone: "09120000101",
        name: "علی رضایی",
        code: "coach2",
        province: "تهران",
        city: "تهران",
        description: "مربی بدنسازی با ۱۰ سال سابقه کار با ورزشکاران آماتور و حرفه‌ای.",
        isOnboarded: true,
        scenario: "اشتراک فعال یک‌ماهه، ۳ ورزشکار، کتابخانه حرکات با سوپرست",
        subscription: {
            duration: "one_month" as PlanDuration,
            status: "active" as const,
            startsAt: daysAgo(12),
            endsAt: daysAhead(18),
        },
    },
    {
        phone: "09120000102",
        name: "مریم کریمی",
        code: "coach3",
        province: "فارس",
        city: "شیراز",
        description: "مربی تخصصی تناسب اندام بانوان و برنامه‌های رژیمی.",
        isOnboarded: true,
        scenario: "اشتراک فعال سه‌ماهه، ۲ ورزشکار، یک درخواست اتصال",
        subscription: {
            duration: "three_months" as PlanDuration,
            status: "active" as const,
            startsAt: daysAgo(45),
            endsAt: daysAhead(45),
        },
    },
    {
        phone: "09120000103",
        name: "رضا محمدی",
        code: "coach4",
        province: "خراسان رضوی",
        city: "مشهد",
        description: "مربی حرکات اصلاحی و تمرینات قدرتی برای مبتدیان.",
        isOnboarded: true,
        scenario: "اشتراک منقضی‌شده (بدون ورزشکار)",
        subscription: {
            duration: "one_month" as PlanDuration,
            status: "expired" as const,
            startsAt: daysAgo(40),
            endsAt: daysAgo(10),
        },
    },
    {
        phone: "09120000104",
        name: "حسن کریمی",
        code: "coach5",
        province: "تهران",
        city: "کرج",
        description: null,
        isOnboarded: false,
        scenario: "ثبت‌نام ناتمام (هدایت به صفحه آنبوردینگ)",
    },
];

const traineeSeeds: TraineeSeed[] = [
    {
        phone: "09120000201",
        name: "سارا احمدی",
        gender: "female",
        province: "تهران",
        city: "تهران",
        experience: "intermediate" as const,
        availability: "سه روز در هفته",
        goal: "کاهش وزن و فرم‌دهی",
        height: 165,
        weight: 62,
        coachPhone: "09120000101",
        scenario: "برنامه تمرینی فعال (هفته ۲ از ۴) + برنامه غذایی",
    },
    {
        phone: "09120000202",
        name: "نازنین موسوی",
        gender: "female",
        province: "تهران",
        city: "تهران",
        experience: "beginner" as const,
        availability: "دو روز در هفته",
        goal: "افزایش حجم",
        height: 170,
        weight: 55,
        coachPhone: "09120000101",
        scenario: "درخواست رژیم در انتظار بررسی",
    },
    {
        phone: "09120000203",
        name: "امیر حسینی",
        gender: "male",
        province: "تهران",
        city: "تهران",
        experience: "professional" as const,
        availability: "پنج روز در هفته",
        goal: "افزایش قدرت",
        height: 182,
        weight: 84,
        coachPhone: "09120000101",
        scenario: "برنامه تمرینی تکمیل‌شده",
    },
    {
        phone: "09120000204",
        name: "محمد قاسمی",
        gender: "male",
        province: "فارس",
        city: "شیراز",
        experience: "beginner" as const,
        availability: "سه روز در هفته",
        goal: "افزایش وزن",
        height: 178,
        weight: 68,
        coachPhone: "09120000102",
        scenario: "یک درخواست در انتظار و یک درخواست رد‌شده",
    },
    {
        phone: "09120000205",
        name: "زهرا نوری",
        gender: "female",
        province: "فارس",
        city: "شیراز",
        experience: null,
        availability: null,
        goal: "تناسب اندام",
        height: 160,
        weight: 58,
        coachPhone: "09120000102",
        scenario: "ورزشکار تعلیق‌شده",
        suspensionReason: "عدم پاسخگویی به پیام‌های مربی",
    },
    {
        phone: "09120000206",
        name: "سینا رستمی",
        gender: "male",
        province: "فارس",
        city: "شیراز",
        experience: "beginner" as const,
        availability: "چهار روز در هفته",
        goal: "افزایش حجم",
        height: 175,
        weight: 70,
        coachPhone: null,
        scenario: "بدون مربی (آماده جستجوی مربی)",
    },
    {
        phone: "09120000207",
        name: "پرستو صادقی",
        gender: "female",
        province: "اصفهان",
        city: "اصفهان",
        experience: null,
        availability: "سه روز در هفته",
        goal: "کاهش وزن",
        height: 168,
        weight: 74,
        coachPhone: null,
        scenario: "درخواست اتصال در انتظار تأیید مربی",
    },
    {
        phone: "09120000208",
        name: "آرش اکبری",
        gender: "male",
        province: "تهران",
        city: "تهران",
        experience: null,
        availability: null,
        goal: null,
        height: null,
        weight: null,
        coachPhone: null,
        isOnboarded: false,
        scenario: "ثبت‌نام ناتمام (هدایت به آنبوردینگ)",
    },
    {
        phone: "09120000209",
        name: "کیان مرادی",
        gender: "male",
        province: "تهران",
        city: "تهران",
        experience: "intermediate" as const,
        availability: "سه روز در هفته",
        goal: "کاهش وزن",
        height: 178,
        weight: 82,
        coachPhone: "09120000101",
        scenario: "برنامه غذایی فعال (بدون برنامه تمرینی)",
    },
    {
        phone: "09120000210",
        name: "لیلا فرهادی",
        gender: "female",
        province: "تهران",
        city: "تهران",
        experience: "beginner" as const,
        availability: "دو روز در هفته",
        goal: "فرم‌دهی بدن",
        height: 167,
        weight: 64,
        coachPhone: "09120000101",
        scenario: "برنامه تمرینی فعال + رژیم تکمیل‌شده در تاریخچه",
    },
    {
        phone: "09120000211",
        name: "داریوش منصوری",
        gender: "male",
        province: "فارس",
        city: "شیراز",
        experience: "professional" as const,
        availability: "پنج روز در هفته",
        goal: "افزایش حجم",
        height: 184,
        weight: 88,
        coachPhone: "09120000102",
        scenario: "رژیم فعال از مریم کریمی + تاریخچه برنامه‌های علی رضایی (قطع ارتباط)",
    },
];

const movementSeeds = [
    { name: "پرس سینه", category: "سینه", description: "پرس سینه با هالتر" },
    { name: "قفسه سینه دمبل", category: "سینه", description: "قفسه سینه با دمبل" },
    { name: "لت پول‌داون", category: "پشت", description: "لت پول‌داون سیم‌کش" },
    { name: "زیربغل سیم‌کش", category: "پشت", description: "زیربغل سیم‌کش از بالا" },
    { name: "پرس سرشانه دمبل", category: "سرشانه", description: "پرس سرشانه نشسته" },
    { name: "جلوبازو دمبل", category: "جلو بازو", description: "جلوبازو ایستاده با دمبل" },
    { name: "پشت بازو سیم‌کش", category: "پشت بازو", description: "پشت بازو با سیم‌کش" },
    { name: "اسکات", category: "چهارسر ران", description: "اسکات با هالتر" },
    { name: "ددلیفت رومانیایی", category: "همسترینگ", description: "ددلیفت رومانیایی با هالتر" },
    { name: "ساق پا ایستاده", category: "ساق پا", description: "ساق پا ایستاده با دستگاه" },
    { name: "کرانچ", category: "شکم", description: "کرانچ روی زمین" },
    { name: "هایپراکستنشن", category: "فیله کمر", description: "هایپراکستنشن با دستگاه" },
];

type SessionSeed = {
    name: string;
    movements: Array<{
        name: string;
        sets: number;
        reps: number;
        supersetGroup?: number;
    }>;
};

assertDevDatabaseUrl(requireEnv("DATABASE_URL"));

const db = getDb();

const [categoryRows, subscriptionRows] = await Promise.all([
    db.select({ id: category.id, name: category.name }).from(category),
    db.select({ id: subscriptionPlan.id, duration: subscriptionPlan.duration }).from(subscriptionPlan),
]);

if (categoryRows.length === 0 || subscriptionRows.length === 0) {
    console.error("Reference data is missing. Run `vp run db:seed` first.");
    process.exit(1);
}

const categoryIdByName = new Map(categoryRows.map((row) => [row.name, row.id]));
const subscriptionPlanIdByDuration = new Map(subscriptionRows.map((row) => [row.duration, row.id]));

const seedPhones = [...coachSeeds.map((spec) => spec.phone), ...traineeSeeds.map((spec) => spec.phone)];

const existingUsers = await db
    .select({ id: user.id, phoneNumber: user.phoneNumber })
    .from(user)
    .where(inArray(user.phoneNumber, seedPhones));

const idByPhone = new Map(
    existingUsers
        .filter((row): row is { id: string; phoneNumber: string } => row.phoneNumber !== null)
        .map((row) => [row.phoneNumber, row.id]),
);

const existingCoachIds = coachSeeds.map((spec) => idByPhone.get(spec.phone)).filter((id): id is string => id !== undefined);
const existingTraineeIds = traineeSeeds.map((spec) => idByPhone.get(spec.phone)).filter((id): id is string => id !== undefined);

function scope(...conditions: SQL[]): SQL | undefined {
    return conditions.length ? or(...conditions) : undefined;
}

// Wipe only the seeded users' content so re-runs are idempotent. Plans cascade
// to sessions, movements, history and meals.
const planScope = scope(
    ...(existingCoachIds.length ? [inArray(plan.coachId, existingCoachIds)] : []),
    ...(existingTraineeIds.length ? [inArray(plan.traineeId, existingTraineeIds)] : []),
);
if (planScope) await db.delete(plan).where(planScope);

const requestScope = scope(
    ...(existingCoachIds.length ? [inArray(planRequest.coachId, existingCoachIds)] : []),
    ...(existingTraineeIds.length ? [inArray(planRequest.traineeId, existingTraineeIds)] : []),
);
if (requestScope) await db.delete(planRequest).where(requestScope);

const connectionScope = scope(
    ...(existingCoachIds.length ? [inArray(coachTraineeRequest.coachId, existingCoachIds)] : []),
    ...(existingTraineeIds.length ? [inArray(coachTraineeRequest.traineeId, existingTraineeIds)] : []),
);
if (connectionScope) await db.delete(coachTraineeRequest).where(connectionScope);

if (existingCoachIds.length) {
    await Promise.all([
        db.delete(coachSubscription).where(inArray(coachSubscription.coachId, existingCoachIds)),
        db.delete(movement).where(inArray(movement.coachId, existingCoachIds)),
    ]);
}

async function upsertUser(role: "coach" | "trainee", spec: { phone: string; name: string }): Promise<string> {
    const id = idByPhone.get(spec.phone) ?? crypto.randomUUID();
    const email = `${spec.phone}@user.invalid`;

    await db
        .insert(user)
        .values({
            id,
            name: spec.name,
            email,
            emailVerified: true,
            phoneNumber: spec.phone,
            phoneNumberVerified: true,
        })
        .onConflictDoUpdate({
            target: user.phoneNumber,
            set: {
                name: spec.name,
                email,
                emailVerified: true,
                phoneNumberVerified: true,
                updatedAt: new Date(),
            },
        });

    await db.delete(account).where(and(eq(account.userId, id), eq(account.providerId, "credential")));
    await db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: await hashPassword(role === "coach" ? COACH_PASSWORD : TRAINEE_PASSWORD),
    });

    return id;
}

const coachIdByPhone = new Map<string, string>();
for (const spec of coachSeeds) {
    const id = await upsertUser("coach", spec);
    coachIdByPhone.set(spec.phone, id);

    await db
        .insert(coach)
        .values({
            id,
            code: spec.code,
            province: spec.province,
            city: spec.city,
            is_onboarded: spec.isOnboarded,
            description: spec.description,
        })
        .onConflictDoUpdate({
            target: coach.id,
            set: {
                code: spec.code,
                province: spec.province,
                city: spec.city,
                is_onboarded: spec.isOnboarded,
                description: spec.description,
            },
        });

    if (!spec.subscription) continue;

    const planId = subscriptionPlanIdByDuration.get(spec.subscription.duration);
    if (!planId) {
        console.error(`Subscription plan "${spec.subscription.duration}" is missing. Run \`vp run db:seed\`.`);
        process.exit(1);
    }

    await db.insert(coachSubscription).values({
        coachId: id,
        planId,
        status: spec.subscription.status,
        startsAt: spec.subscription.startsAt,
        endsAt: spec.subscription.endsAt,
    });
}

const traineeIdByPhone = new Map<string, string>();
for (const spec of traineeSeeds) {
    const id = await upsertUser("trainee", spec);
    traineeIdByPhone.set(spec.phone, id);
    const coachId = spec.coachPhone ? (coachIdByPhone.get(spec.coachPhone) ?? null) : null;

    await db
        .insert(trainee)
        .values({
            id,
            coachId,
            gender: spec.gender,
            province: spec.province,
            city: spec.city,
            experience: spec.experience,
            availability: spec.availability,
            goal: spec.goal,
            height: spec.height,
            weight: spec.weight,
            is_onboarded: spec.isOnboarded ?? true,
            is_suspended: spec.suspensionReason !== undefined,
            suspension_reason: spec.suspensionReason ?? null,
        })
        .onConflictDoUpdate({
            target: trainee.id,
            set: {
                coachId,
                gender: spec.gender,
                province: spec.province,
                city: spec.city,
                experience: spec.experience,
                availability: spec.availability,
                goal: spec.goal,
                height: spec.height,
                weight: spec.weight,
                is_onboarded: spec.isOnboarded ?? true,
                is_suspended: spec.suspensionReason !== undefined,
                suspension_reason: spec.suspensionReason ?? null,
            },
        });
}

const coachOneId = coachIdByPhone.get("09120000101")!;
const coachTwoId = coachIdByPhone.get("09120000102")!;

const insertedMovements = await db
    .insert(movement)
    .values(
        movementSeeds.map((seed) => ({
            coachId: coachOneId,
            name: seed.name,
            description: seed.description,
        })),
    )
    .returning({ id: movement.id, name: movement.name });

const movementIdByName = new Map(insertedMovements.map((row) => [row.name, row.id]));

const movementCategoryRows = movementSeeds.flatMap((seed) => {
    const movementId = movementIdByName.get(seed.name);
    const categoryId = categoryIdByName.get(seed.category);
    if (!movementId || !categoryId) {
        console.error(`Missing category "${seed.category}" for movement "${seed.name}". Run \`vp run db:seed\`.`);
        process.exit(1);
    }
    return [{ movementId, categoryId }];
});
await db.insert(movementCategory).values(movementCategoryRows);

function movementId(name: string): string {
    const id = movementIdByName.get(name);
    if (!id) throw new Error(`Unknown seeded movement: ${name}`);
    return id;
}

async function createWorkoutPlan(input: {
    coachId: string;
    traineeId: string;
    requestId?: string;
    title: string;
    description: string;
    duration: number;
    createdAt: Date;
    completedAt?: Date;
    endedReason?: "coach_removed" | "trainee_left";
    sessions: SessionSeed[];
}) {
    const [planRow] = await db
        .insert(plan)
        .values({
            coachId: input.coachId,
            traineeId: input.traineeId,
            requestId: input.requestId ?? null,
            title: input.title,
            description: input.description,
            type: "workout",
            duration: input.duration,
            createdAt: input.createdAt,
            completedAt: input.completedAt ?? null,
            endedReason: input.endedReason ?? null,
        })
        .returning();

    const sessions = [];
    for (const [index, session] of input.sessions.entries()) {
        const [sessionRow] = await db
            .insert(planSession)
            .values({ planId: planRow.id, position: index + 1, name: session.name })
            .returning();

        const movementRows = await db
            .insert(planMovement)
            .values(
                session.movements.map((item, movementIndex) => ({
                    sessionId: sessionRow.id,
                    movementId: movementId(item.name),
                    position: movementIndex + 1,
                    sets: item.sets,
                    reps: item.reps,
                    supersetGroup: item.supersetGroup ?? null,
                })),
            )
            .returning();

        sessions.push({ session: sessionRow, movements: movementRows });
    }

    return { plan: planRow, sessions };
}

async function createDietPlan(input: {
    coachId: string;
    traineeId: string;
    requestId?: string;
    title: string;
    description: string;
    duration: number;
    createdAt: Date;
    completedAt?: Date;
    endedReason?: "coach_removed" | "trainee_left";
    meals: Array<{
        dayOfWeek: number;
        name: string;
        description?: string | null;
        calories?: number | null;
    }>;
}) {
    const [planRow] = await db
        .insert(plan)
        .values({
            coachId: input.coachId,
            traineeId: input.traineeId,
            requestId: input.requestId ?? null,
            title: input.title,
            description: input.description,
            type: "diet",
            duration: input.duration,
            createdAt: input.createdAt,
            completedAt: input.completedAt ?? null,
            endedReason: input.endedReason ?? null,
        })
        .returning();

    // Meals are ordered within their own day.
    const dayCounters = new Map<number, number>();
    await db.insert(planMeal).values(
        input.meals.map((meal) => {
            const position = (dayCounters.get(meal.dayOfWeek) ?? 0) + 1;
            dayCounters.set(meal.dayOfWeek, position);
            return {
                planId: planRow.id,
                dayOfWeek: meal.dayOfWeek,
                position,
                name: meal.name,
                description: meal.description ?? null,
                calories: meal.calories ?? null,
            };
        }),
    );

    return planRow;
}

async function createPlanRequest(input: {
    coachId: string;
    traineeId: string;
    type: "workout" | "diet";
    notes: string;
    status: "pending" | "fulfilled" | "rejected";
    createdAt: Date;
}) {
    const [row] = await db
        .insert(planRequest)
        .values({
            coachId: input.coachId,
            traineeId: input.traineeId,
            type: input.type,
            notes: input.notes,
            status: input.status,
            createdAt: input.createdAt,
        })
        .returning();

    return row;
}

// ── Trainee 1: active workout plan (week 2 of 4) + diet plan ────────────────

const saraId = traineeIdByPhone.get("09120000201")!;

const saraWorkoutRequest = await createPlanRequest({
    coachId: coachOneId,
    traineeId: saraId,
    type: "workout",
    notes: "برای شروع، یک برنامه حجم و فرم‌دهی می‌خواهم.",
    status: "fulfilled",
    createdAt: daysAgo(24),
});
const saraDietRequest = await createPlanRequest({
    coachId: coachOneId,
    traineeId: saraId,
    type: "diet",
    notes: "رژیم با حدود ۱۸۰۰ کالری در روز.",
    status: "fulfilled",
    createdAt: daysAgo(23),
});

const saraWorkout = await createWorkoutPlan({
    coachId: coachOneId,
    traineeId: saraId,
    requestId: saraWorkoutRequest.id,
    title: "برنامه فرم‌دهی ۴ هفته‌ای",
    description: "سه جلسه در هفته؛ بالاتنه، پایین‌تنه و شکم و کمر.",
    duration: 4,
    createdAt: daysAgo(22),
    sessions: [
        {
            name: "بالاتنه",
            movements: [
                { name: "پرس سینه", sets: 4, reps: 10, supersetGroup: 1 },
                { name: "زیربغل سیم‌کش", sets: 4, reps: 12, supersetGroup: 1 },
                { name: "پرس سرشانه دمبل", sets: 3, reps: 10 },
                { name: "جلوبازو دمبل", sets: 3, reps: 12 },
                { name: "پشت بازو سیم‌کش", sets: 3, reps: 12 },
            ],
        },
        {
            name: "پایین‌تنه",
            movements: [
                { name: "اسکات", sets: 4, reps: 8 },
                { name: "ددلیفت رومانیایی", sets: 3, reps: 10 },
                { name: "ساق پا ایستاده", sets: 4, reps: 15 },
            ],
        },
        {
            name: "شکم و کمر",
            movements: [
                { name: "کرانچ", sets: 3, reps: 20 },
                { name: "هایپراکستنشن", sets: 3, reps: 15 },
            ],
        },
    ],
});

// Four completed sessions out of twelve -> week 2, next session is "پایین‌تنه".
await db.insert(planSessionHistory).values(
    [0, 1, 2, 0].map((sessionIndex, index) => ({
        planId: saraWorkout.plan.id,
        sessionId: saraWorkout.sessions[sessionIndex].session.id,
        completedAt: daysAgo(15 - index * 2),
        durationSec: [2650, 2380, 1920, 2710][index],
        archived: false,
    })),
);

const mealNames = ["صبحانه", "میان‌وعده", "ناهار", "شام"];
const mealCalories = [420, 220, 650, 520];
const mealsByDay = [
    [
        "جو دوسر با موز و کره بادام‌زمینی",
        "ماست یونانی با گردو",
        "سینه مرغ گریل با برنج قهوه‌ای و سالاد",
        "ماهی قزل‌آلا با سبزیجات بخارپز",
    ],
    ["املت اسفناج با نان سنگک", "سیب و بادام", "خوراک عدس با نان سبوس‌دار", "سینه بوقلمون با کینوا"],
    ["نان تست با تخم‌مرغ آب‌پز", "شیر و خرما", "ماهی سالمون با سیب‌زمینی شیرین", "سالاد مرغ و کاهو"],
    ["بلغور با شیر و دارچین", "پنیر کم‌چرب و خیار", "لوبیا چیتی با برنج قهوه‌ای", "استیک کم‌چرب با سالاد"],
    ["پنکیک جو با عسل", "میوه فصل", "مرغ با پاستا سبوس‌دار", "سوپ سبزیجات و نان تست"],
    ["اُملت قارچ و پنیر", "کره بادام‌زمینی و نان", "ماهی تن با سالاد سیب‌زمینی", "تخم‌مرغ آب‌پز و سالاد"],
    ["جو دوسر با توت‌فرنگی", "ماست و مغزها", "کباب مرغ با برنج", "سالاد تن ماهی"],
];

await createDietPlan({
    coachId: coachOneId,
    traineeId: saraId,
    requestId: saraDietRequest.id,
    title: "رژیم ۱۸۰۰ کالری",
    description: "چهار وعده در روز؛ پروتئین بالا و کربوهیدرات کنترل‌شده.",
    duration: 4,
    createdAt: daysAgo(21),
    meals: mealsByDay.flatMap((meals, dayIndex) =>
        meals.map((description, position) => ({
            dayOfWeek: dayIndex + 1,
            name: mealNames[position],
            description,
            calories: mealCalories[position],
        })),
    ),
});

// ── Trainee 2: pending diet request ─────────────────────────────────────────

await createPlanRequest({
    coachId: coachOneId,
    traineeId: traineeIdByPhone.get("09120000202")!,
    type: "diet",
    notes: "برای افزایش حجم، یک رژیم پرکالری می‌خواهم.",
    status: "pending",
    createdAt: daysAgo(1),
});

// ── Trainee 3: completed workout plan ───────────────────────────────────────

const amirId = traineeIdByPhone.get("09120000203")!;
const amirWorkout = await createWorkoutPlan({
    coachId: coachOneId,
    traineeId: amirId,
    title: "برنامه قدرت یک‌ماهه",
    description: "دو جلسه در هفته؛ سینه و پشت، سپس پا.",
    duration: 1,
    createdAt: daysAgo(35),
    completedAt: daysAgo(9),
    sessions: [
        {
            name: "سینه و پشت",
            movements: [
                { name: "پرس سینه", sets: 5, reps: 5 },
                { name: "لت پول‌داون", sets: 5, reps: 8 },
            ],
        },
        {
            name: "پا",
            movements: [
                { name: "اسکات", sets: 5, reps: 5 },
                { name: "ددلیفت رومانیایی", sets: 3, reps: 8 },
            ],
        },
    ],
});

await db.insert(planSessionHistory).values(
    amirWorkout.sessions.map((session, index) => ({
        planId: amirWorkout.plan.id,
        sessionId: session.session.id,
        completedAt: daysAgo(11 - index * 2),
        durationSec: [3180, 2940][index],
        archived: false,
    })),
);

for (const [index, session] of amirWorkout.sessions.entries()) {
    const completedAt = daysAgo(11 - index * 2);
    await db
        .update(planMovement)
        .set({
            status: "completed",
            startedAt: new Date(completedAt.getTime() - 20 * 60_000),
            completedAt,
            durationSec: 1200,
        })
        .where(eq(planMovement.sessionId, session.session.id));
    await db
        .update(planSession)
        .set({
            startDate: new Date(completedAt.getTime() - 45 * 60_000),
            endDate: completedAt,
            durationSec: [3180, 2940][index],
        })
        .where(eq(planSession.id, session.session.id));
}

// ── Trainee 4: pending + rejected requests (coach 2) ────────────────────────

const mohammadId = traineeIdByPhone.get("09120000204")!;
await createPlanRequest({
    coachId: coachTwoId,
    traineeId: mohammadId,
    type: "workout",
    notes: "می‌خواهم از این هفته تمرین را شروع کنم.",
    status: "pending",
    createdAt: daysAgo(2),
});
await createPlanRequest({
    coachId: coachTwoId,
    traineeId: mohammadId,
    type: "diet",
    notes: "رژیم بدون لبنیات.",
    status: "rejected",
    createdAt: daysAgo(6),
});

// ── Trainee 7: pending connection request to coach 2 ────────────────────────

await db.insert(coachTraineeRequest).values({
    coachId: coachTwoId,
    traineeId: traineeIdByPhone.get("09120000207")!,
    status: "pending",
    createdAt: daysAgo(2),
});

// ── Trainee 8: diet-only active plan (partial week, sparse meals) ────────────

const kianId = traineeIdByPhone.get("09120000209")!;
const kianDietRequest = await createPlanRequest({
    coachId: coachOneId,
    traineeId: kianId,
    type: "diet",
    notes: "برای کاهش وزن به یک رژیم کم‌کالری نیاز دارم.",
    status: "fulfilled",
    createdAt: daysAgo(10),
});
await createDietPlan({
    coachId: coachOneId,
    traineeId: kianId,
    requestId: kianDietRequest.id,
    title: "رژیم کاهش وزن ۱۶۰۰ کالری",
    description: "سه روز در هفته؛ پروتئین بالا و حذف قندهای ساده.",
    duration: 6,
    createdAt: daysAgo(9),
    meals: [
        {
            dayOfWeek: 1,
            name: "صبحانه",
            description: "جو دوسر با شیر کم‌چرب و دارچین",
            calories: 350,
        },
        { dayOfWeek: 1, name: "ناهار", calories: 550 },
        { dayOfWeek: 1, name: "شام", description: "سوپ سبزیجات با نان تست", calories: null },
        { dayOfWeek: 3, name: "صبحانه", description: "املت دو تخم‌مرغ با اسفناج", calories: 380 },
        { dayOfWeek: 3, name: "ناهار", description: "مرغ گریل با برنج و سالاد کاهو", calories: 620 },
        { dayOfWeek: 3, name: "میان‌وعده", calories: 180 },
        {
            dayOfWeek: 5,
            name: "صبحانه",
            description: "نان تست سبوس‌دار با تخم‌مرغ آب‌پز",
            calories: 360,
        },
        {
            dayOfWeek: 5,
            name: "ناهار",
            description: "خوراک لوبیا چیتی با برنج قهوه‌ای",
            calories: 600,
        },
        { dayOfWeek: 5, name: "شام", description: "سالاد تن ماهی با نان تست", calories: 480 },
    ],
});

// ── Trainee 9: active workout plan + completed diet in history ──────────────

const leilaId = traineeIdByPhone.get("09120000210")!;
const leilaWorkoutRequest = await createPlanRequest({
    coachId: coachOneId,
    traineeId: leilaId,
    type: "workout",
    notes: "برای شروع، یک برنامه تمام‌بدن می‌خواهم.",
    status: "fulfilled",
    createdAt: daysAgo(8),
});
await createWorkoutPlan({
    coachId: coachOneId,
    traineeId: leilaId,
    requestId: leilaWorkoutRequest.id,
    title: "برنامه شروع فرم‌دهی",
    description: "دو جلسه در هفته؛ تمرین تمام بدن.",
    duration: 4,
    createdAt: daysAgo(7),
    sessions: [
        {
            name: "جلسه اول",
            movements: [
                { name: "پرس سینه", sets: 3, reps: 10 },
                { name: "اسکات", sets: 3, reps: 8 },
            ],
        },
        {
            name: "جلسه دوم",
            movements: [
                { name: "زیربغل سیم‌کش", sets: 3, reps: 12 },
                { name: "ددلیفت رومانیایی", sets: 3, reps: 10 },
            ],
        },
    ],
});
const leilaDietMealNames = ["صبحانه", "ناهار", "شام"];
const leilaDietMealCalories = [400, 750, 500];
const leilaDietMealsByDay = [
    ["نان سنگک با پنیر و گردو", "برنج با مرغ و سالاد", "سوپ عدس با نان تست"],
    ["املت گوجه با نان سنگک", "خوراک عدس با برنج", "سالاد مرغ و کاهو"],
    ["جو دوسر با موز", "ماهی قزل‌آلا با برنج قهوه‌ای", "تخم‌مرغ آب‌پز و سبزیجات"],
    ["نان تست با کره بادام‌زمینی", "مرغ با پاستا سبوس‌دار", "سوپ سبزیجات و نان تست"],
    ["ماست یونانی با عسل و گردو", "لوبیا چیتی با برنج", "سالاد تن ماهی"],
    ["املت قارچ و پنیر", "استیک کم‌چرب با سیب‌زمینی", "کدو و سبزیجات بخارپز با نان"],
    ["بلغور با شیر و دارچین", "کباب مرغ با برنج", "سوپ جو با مرغ"],
];
await createDietPlan({
    coachId: coachOneId,
    traineeId: leilaId,
    title: "رژیم قبلی ۲۰۰۰ کالری",
    description: "رژیم قبلی که کامل شد.",
    duration: 4,
    createdAt: daysAgo(40),
    completedAt: daysAgo(12),
    meals: leilaDietMealsByDay.flatMap((meals, dayIndex) =>
        meals.map((description, position) => ({
            dayOfWeek: dayIndex + 1,
            name: leilaDietMealNames[position],
            description,
            calories: leilaDietMealCalories[position],
        })),
    ),
});

// ── Trainee 10: active diet from coach 2 + ended plans from coach 1 ─────────

const dariushId = traineeIdByPhone.get("09120000211")!;
await createWorkoutPlan({
    coachId: coachOneId,
    traineeId: dariushId,
    title: "برنامه تمرینی قدیمی",
    description: "برنامه‌ای که با قطع ارتباط به پایان رسید.",
    duration: 4,
    createdAt: daysAgo(60),
    completedAt: daysAgo(20),
    endedReason: "trainee_left",
    sessions: [
        {
            name: "جلسه اول",
            movements: [
                { name: "پرس سینه", sets: 4, reps: 10 },
                { name: "لت پول‌داون", sets: 4, reps: 10 },
            ],
        },
        {
            name: "جلسه دوم",
            movements: [{ name: "اسکات", sets: 4, reps: 8 }],
        },
    ],
});
await createDietPlan({
    coachId: coachOneId,
    traineeId: dariushId,
    title: "رژیم قدیمی",
    description: "رژیمی که با قطع ارتباط به پایان رسید.",
    duration: 4,
    createdAt: daysAgo(55),
    completedAt: daysAgo(20),
    endedReason: "trainee_left",
    meals: [1, 2, 3, 4, 5, 6, 7].flatMap((dayOfWeek) => [
        { dayOfWeek, name: "صبحانه", description: "جو دوسر با موز و شیر", calories: 450 },
        { dayOfWeek, name: "ناهار", description: "برنج با مرغ و سالاد", calories: 800 },
        { dayOfWeek, name: "شام", description: "ماهی با سبزیجات بخارپز", calories: 600 },
    ]),
});
const dariushDietRequest = await createPlanRequest({
    coachId: coachTwoId,
    traineeId: dariushId,
    type: "diet",
    notes: "برای حجم تمیز به یک رژیم پرکالری نیاز دارم.",
    status: "fulfilled",
    createdAt: daysAgo(5),
});
const dariushDietMealNames = ["صبحانه", "میان‌وعده", "ناهار", "شام"];
const dariushDietMealCalories = [600, 400, 900, 700];
const dariushDietMealsByDay = [
    ["املت سه تخم‌مرغ با نان سنگک", "ماست یونانی با عسل و گردو", "برنج با مرغ و ماست", "استیک کم‌چرب با سیب‌زمینی"],
    ["پنکیک جو با موز و کره بادام‌زمینی", "شیر و خرما", "پاستا با سینه مرغ", "ماهی سالمون با کینوا"],
    ["جو دوسر با شیر و توت‌فرنگی", "میوه فصل با بادام", "کباب مرغ با برنج", "سوپ عدس با نان تست"],
    ["نان تست با تخم‌مرغ و آووکادو", "پنیر و گردو با نان", "ماهی قزل‌آلا با برنج قهوه‌ای", "سالاد مرغ با نان سبوس‌دار"],
    ["املت اسفناج و پنیر", "ماست و مغزها", "خوراک گوشت با برنج", "سالاد تن ماهی با نان"],
    ["بلغور با شیر و عسل", "سیب و کره بادام‌زمینی", "مرغ با سیب‌زمینی شیرین", "تخم‌مرغ آب‌پز و سبزیجات"],
    ["جو دوسر با موز و دارچین", "اسموتی شیر و موز", "استیک با پاستا", "سوپ سبزیجات با مرغ"],
];
await createDietPlan({
    coachId: coachTwoId,
    traineeId: dariushId,
    requestId: dariushDietRequest.id,
    title: "رژیم حجم ۲۸۰۰ کالری",
    description: "چهار وعده در روز؛ کالری بالا با پروتئین کافی.",
    duration: 8,
    createdAt: daysAgo(4),
    meals: dariushDietMealsByDay.flatMap((meals, dayIndex) =>
        meals.map((description, position) => ({
            dayOfWeek: dayIndex + 1,
            name: dariushDietMealNames[position],
            description,
            calories: dariushDietMealCalories[position],
        })),
    ),
});

console.log("Dev seed complete. Sign in through the landing page with:");
console.log("");
console.log(`Coaches — password: ${COACH_PASSWORD}`);
for (const spec of coachSeeds) {
    console.log(`  ${spec.phone}  ${spec.name}  (کد مربی: ${spec.code}) — ${spec.scenario}`);
}
console.log("");
console.log(`Trainees — password: ${TRAINEE_PASSWORD}`);
for (const spec of traineeSeeds) {
    console.log(`  ${spec.phone}  ${spec.name} — ${spec.scenario}`);
}

process.exit(0);
