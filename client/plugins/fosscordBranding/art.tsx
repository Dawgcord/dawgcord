import { React } from "@webpack/common";

export const MEOWCORD_HEAD = "M12 4.5C16 4.5 18 7 18 11L18 14C18 18 15.5 20.5 12 20.5C8.5 20.5 6 18 6 14L6 11C6 7 8 4.5 12 4.5Z";
export const MEOWCORD_EAR_LEFT = "M7.5 5.2C5 4.8 2.6 6.5 2.4 10C2.3 13 3.5 15.5 5.6 15.5C7.2 15.5 7.8 13 7.8 10.5L7.8 6Z";
export const MEOWCORD_EAR_RIGHT = "M16.5 5.2C19 4.8 21.4 6.5 21.6 10C21.7 13 20.5 15.5 18.4 15.5C16.8 15.5 16.2 13 16.2 10.5L16.2 6Z";
export const MEOWCORD_MOUTH = "M12 15.3V16.6M12 16.6C11 17.6 9.8 17.4 9.4 16.6M12 16.6C13 17.6 14.2 17.4 14.6 16.6";
export const MEOWCORD_SPINNER_CSS =
    "@keyframes meowcord-spinner-flip{0%{transform:perspective(500px) translateY(0) rotateY(0) scale(1)}18%{transform:perspective(500px) translateY(2px) rotateY(0) scale(1.12,.86)}50%{transform:perspective(500px) translateY(-18px) rotateY(180deg) scale(.96,1.06)}78%{transform:perspective(500px) translateY(0) rotateY(360deg) scale(1.1,.9)}90%,100%{transform:perspective(500px) translateY(0) rotateY(360deg) scale(1)}}@keyframes meowcord-spinner-flap-l{0%,22%,80%,100%{transform:rotate(0)}50%{transform:rotate(24deg)}}@keyframes meowcord-spinner-flap-r{0%,22%,80%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}.meowcord-spinner>svg{overflow:visible;animation:meowcord-spinner-flip 1.1s cubic-bezier(.5,0,.3,1) infinite;transform-origin:50% 75%}.meowcord-spinner .ear-l,.meowcord-spinner .ear-r{transform-box:fill-box}.meowcord-spinner .ear-l{transform-origin:100% 0%;animation:meowcord-spinner-flap-l 1.1s ease-in-out infinite}.meowcord-spinner .ear-r{transform-origin:0% 0%;animation:meowcord-spinner-flap-r 1.1s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.meowcord-spinner>svg,.meowcord-spinner .ear-l,.meowcord-spinner .ear-r{animation:none}}";

const Features = () => (
    <>
        <circle cx="9.2" cy="11" r="1.2" fill="#000" />
        <circle cx="14.8" cy="11" r="1.2" fill="#000" />
        <ellipse cx="12" cy="14.2" rx="1.6" ry="1.1" fill="#000" />
        <path fill="none" stroke="#000" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" d={MEOWCORD_MOUTH} />
    </>
);

export const MeowcordPaths = ({ fill = "currentColor", className }: { fill?: string; className?: string }) => {
    const id = `meowcord-dog-${React.useId().replace(/:/g, "")}`;
    return (
        <g className={className} fill={fill}>
            <defs>
                <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                    <path fill="#fff" d={MEOWCORD_HEAD} />
                    <path fill="#fff" stroke="#000" strokeWidth="0.9" strokeLinejoin="round" d={MEOWCORD_EAR_LEFT} />
                    <path fill="#fff" stroke="#000" strokeWidth="0.9" strokeLinejoin="round" d={MEOWCORD_EAR_RIGHT} />
                    <Features />
                </mask>
            </defs>
            <rect width="24" height="24" mask={`url(#${id})`} />
        </g>
    );
};

export function MeowcordSpinner({ className, onReady, setRef }: { className?: string; onReady?: () => void; setRef?: (element: HTMLElement | null) => void }) {
    React.useEffect(() => void onReady?.(), []);
    return (
        <div
            ref={setRef}
            className={`meowcord-spinner ${className ?? ""}`}
            role="progressbar"
            aria-label="Loading"
            data-testid="app-spinner"
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 200,
                height: 200,
                margin: "0 auto",
                color: "var(--text-strong,var(--header-primary,black))",
            }}
        >
            <style>{MEOWCORD_SPINNER_CSS}</style>
            <svg width="80" height="80" viewBox="0 0 24 24" aria-hidden="true">
                <defs>
                    <mask id="meowcord-spinner-head" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                        <path fill="#fff" d={MEOWCORD_HEAD} />
                        <path fill="none" stroke="#000" strokeWidth="1.4" strokeLinejoin="round" d={MEOWCORD_EAR_LEFT} />
                        <path fill="none" stroke="#000" strokeWidth="1.4" strokeLinejoin="round" d={MEOWCORD_EAR_RIGHT} />
                        <Features />
                    </mask>
                </defs>
                <rect width="24" height="24" fill="currentColor" mask="url(#meowcord-spinner-head)" />
                <path className="ear-l" fill="currentColor" d={MEOWCORD_EAR_LEFT} />
                <path className="ear-r" fill="currentColor" d={MEOWCORD_EAR_RIGHT} />
            </svg>
        </div>
    );
}