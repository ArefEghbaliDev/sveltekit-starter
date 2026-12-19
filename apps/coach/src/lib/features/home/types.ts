import z from "zod/v4";

export const adherenceStatsSchema = z.object({
    followed: z.number(),
    total: z.number(),
    percent: z.number(),
});
export type AdherenceStats = z.infer<typeof adherenceStatsSchema>;

export const overviewStatsSchema = z.object({
    traineeCount: z.number(),
    plansCount: z.number(),
    traineeTrend: z.number(),
    planTrend: z.number(),
    adherence: adherenceStatsSchema,
});
export type OverviewStats = z.infer<typeof overviewStatsSchema>;
