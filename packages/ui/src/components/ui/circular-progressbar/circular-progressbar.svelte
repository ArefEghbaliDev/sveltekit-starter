<script lang="ts">
    interface Props {
        value?: number;
        info?: string;
        color?: string;
        trackColor?: string;
        textColor?: string;
        thickness?: string;
        checkable?: boolean;
        checked?: boolean;
        decimals?: boolean;
        "aria-label"?: string;
    }
    let {
        value = 0,
        info = "",
        color,
        trackColor,
        textColor,
        thickness = "5%",
        checkable = false,
        checked = $bindable(false),
        decimals = false,
        "aria-label": ariaLabel,
        ...restProps
    }: Props = $props();

    let rootWidth = $state(0);
    const max = 100;
    const discScale = 80;

    const border = $derived.by(() => {
        const isPercent = thickness.slice(-1) === "%";
        const breadth = Number.parseInt(thickness, 10) || 5;
        return isPercent ? (breadth / 100) * rootWidth : breadth;
    });
    const radius = $derived((rootWidth - border * 2) / 2);
    const radiusBtn = $derived((radius - border) * (discScale / 100));
    const dashValue = $derived(Math.round(2 * Math.PI * radius));
    const newValue = $derived.by(() => {
        const clamped = Math.min(Math.max(value, 0), max) || 0;
        return decimals ? Math.round((clamped + Number.EPSILON) * 100) / 100 : Math.round(clamped);
    });
    const dashOffset = $derived(dashValue - (dashValue * newValue) / 100);
    const varsStyle = $derived(
        [
            color && `--def-circlebar-color: ${color}`,
            trackColor && `--def-circlebar-track: ${trackColor}`,
            textColor && `--def-circlebar-text: ${textColor}`,
        ]
            .filter(Boolean)
            .join("; "),
    );
    const valueSize = $derived(Math.max(radius / 2, 12) + "px");
    const percentSize = $derived(Math.max(radius / 6, 10) + "px");
    const infoSize = $derived(Math.max(radius / 4, 6) + "px");
</script>

<section bind:clientWidth={rootWidth} {...restProps} class="circle" style={varsStyle}>
    <div class="container">
        <svg>
            <circle
                class="track"
                cx={Math.abs(radius)}
                cy={Math.abs(radius)}
                r={Math.abs(radius)}
                style:stroke-width="{border}px"
                style:stroke-dasharray={dashValue}
                style:stroke-dashoffset={dashValue}
                style:transform="translate({border}px, {border}px)"
            ></circle>
            <circle
                class="bar"
                cx={Math.abs(radius)}
                cy={Math.abs(radius)}
                r={Math.abs(radius)}
                style:stroke-width="{border}px"
                style:stroke-dasharray={dashValue}
                style:stroke-dashoffset={dashOffset}
                style:transform="translate({border}px, {border}px)"
            ></circle>
        </svg>
        {#if checkable}
            <button
                type="button"
                class={["toggle", { sel: checked }]}
                aria-pressed={checked}
                aria-label={ariaLabel ?? (info || "toggle")}
                onclick={() => (checked = !checked)}
                style:width="{2 * radiusBtn}px"
                style:height="{2 * radiusBtn}px"
            ></button>
        {:else}
            <div class="info">
                <b class="value" style:font-size={valueSize}>{newValue}</b>
                <b class="percent" style:font-size={percentSize}>%</b>
                {#if info}
                    <br />
                    <div class="text" style:font-size={infoSize}>{info}</div>
                {/if}
            </div>
        {/if}
    </div>
</section>

<style>
    section {
        position: relative;
        display: flex;
        justify-content: center;
        align-items: center;
        width: 100%;
        height: 100%;
        --def-circlebar-color: #dc143c;
        --def-circlebar-track: #223;
        --def-circlebar-text: #999;
    }
    div.container {
        width: 100%;
        height: 0;
        padding-bottom: 100%;
    }
    svg {
        box-sizing: border-box;
        transform: rotate(270deg);
        position: absolute;
        width: 100%;
        height: 100%;
        top: 0;
        left: 0;
    }
    svg > circle {
        width: 100%;
        height: 100%;
        fill: transparent;
        stroke: var(--circlebar-track, var(--def-circlebar-track));
        transition: all 0.2s ease;
    }
    svg > circle.bar {
        stroke: var(--circlebar-color, var(--def-circlebar-color));
    }
    .toggle {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        appearance: none;
        padding: 0;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        background: var(--circlebar-track, var(--def-circlebar-track));
        transition: all 0.2s ease;
    }
    .toggle.sel {
        background: var(--circlebar-color, var(--def-circlebar-color));
    }
    .toggle:focus-visible {
        outline: 2px solid var(--circlebar-color, var(--def-circlebar-color));
        outline-offset: 2px;
    }
    .info {
        position: absolute;
        font-weight: bold;
        color: var(--circlebar-text, var(--def-circlebar-text));
        text-transform: uppercase;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        white-space: pre-line;
        text-align: center;
    }
    .info .text {
        font-weight: normal;
        width: 90%;
        margin: auto;
    }
</style>
