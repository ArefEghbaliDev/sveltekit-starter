const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

type AdherenceInput = {
    planCreatedAt: Date;
    duration: number;
    sessions: { id: string; position: number }[];
    history: { sessionId: string; completedAt: Date }[]; // oldest first
    now?: Date;
};

/**
 * Whole-plan perfect adherence: every completion follows the expected session
 * order, lands in its expected plan week, and the trainee is not behind schedule.
 */
export function hasPerfectAdherence({ planCreatedAt, duration, sessions, history, now = new Date() }: AdherenceInput): boolean {
    const sessionsPerWeek = sessions.length;

    if (!sessionsPerWeek || !history.length) return false;

    const totalNeeded = sessionsPerWeek * duration;

    // Replays leave extra completions behind, which no longer match the plan.
    if (history.length > totalNeeded) return false;

    const positionBySession = new Map(sessions.map((session) => [session.id, session.position]));

    for (const [index, entry] of history.entries()) {
        const expectedPosition = (index % sessionsPerWeek) + 1;

        if (positionBySession.get(entry.sessionId) !== expectedPosition) return false;

        const expectedWeek = Math.floor(index / sessionsPerWeek) + 1;
        const actualWeek = Math.floor((entry.completedAt.getTime() - planCreatedAt.getTime()) / WEEK_MS) + 1;

        if (actualWeek !== expectedWeek) return false;
    }

    // By the end of each fully elapsed week, that week's sessions must be done.
    const fullWeeks = Math.max(0, Math.floor((now.getTime() - planCreatedAt.getTime()) / WEEK_MS));
    const expectedDone = Math.min(fullWeeks * sessionsPerWeek, totalNeeded);

    return history.length >= expectedDone;
}
