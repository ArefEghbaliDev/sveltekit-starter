/** Badge text for a coach's global rank; only the top three are shown. */
export function coachRankLabel(rank: number | null): string | null {
    if (rank === 1) return "مربی برتر";
    if (rank === 2 || rank === 3) return `مربی رتبه ${rank.toLocaleString("fa-IR")}`;

    return null;
}
