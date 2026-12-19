export type PageMotion = "fade" | "forward" | "back";

type PageTransitionNavigation = {
    type: string;
    from: { url: { pathname: string } } | null;
    to: { url: { pathname: string } } | null;
    complete: Promise<unknown>;
};

type PageTransitionOptions = {
    /** Paths that are top-level tabs; switching between them crossfades. */
    tabs: string[];
    /** Paths that should navigate without a page transition. */
    skip?: string[];
};

type ViewTransitionDocument = Document & {
    startViewTransition?: (callback: () => Promise<void> | void) => { finished: Promise<void> };
};

function normalize(pathname: string): string {
    return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function getPageMotion(from: string, to: string, type: string, { tabs }: Pick<PageTransitionOptions, "tabs">): PageMotion {
    const fromPath = normalize(from);
    const toPath = normalize(to);
    const tabsSet = new Set(tabs.map(normalize));

    if (tabsSet.has(fromPath) && tabsSet.has(toPath)) return "fade";
    if (type === "popstate") return "back";
    return "forward";
}

export function handlePageTransition(navigation: PageTransitionNavigation, options: PageTransitionOptions): Promise<void> | void {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const from = navigation.from?.url.pathname;
    const to = navigation.to?.url.pathname;
    if (!from || !to || normalize(from) === normalize(to)) return;

    const skip = new Set((options.skip ?? []).map(normalize));
    if (skip.has(normalize(from)) || skip.has(normalize(to))) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const viewDocument = document as ViewTransitionDocument;
    if (typeof viewDocument.startViewTransition !== "function") return;

    const root = document.documentElement;
    root.dataset.motion = getPageMotion(from, to, navigation.type, options);

    return new Promise<void>((resolve) => {
        const transition = viewDocument.startViewTransition!(async () => {
            resolve();
            await navigation.complete;
        });
        const cleanup = () => {
            delete root.dataset.motion;
        };
        transition.finished.then(cleanup, cleanup);
    });
}
