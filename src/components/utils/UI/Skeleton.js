/** One shimmering placeholder block. Size and shape come from className. */
export function Sk({ className = '', style }) {
    return <span aria-hidden="true" className={`gr-sk block ${className}`} style={style} />;
}
