/** Reveals an element with a fade + rise once it scrolls into view. */
export function reveal(node: HTMLElement, options: { delay?: number } = {}) {
    node.classList.add("reveal");
    if (options.delay) node.style.setProperty("--reveal-delay", `${options.delay}ms`);

    if (typeof IntersectionObserver === "undefined") {
        node.classList.add("reveal-visible");
        return;
    }

    const observer = new IntersectionObserver(
        ([entry]) => {
            if (!entry?.isIntersecting) return;
            node.classList.add("reveal-visible");
            observer.disconnect();
        },
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);

    return {
        destroy() {
            observer.disconnect();
        },
    };
}
