/** The location pin used on JMS maps. Its point stands on 0,0 of the group it is placed in. */
export function OfficePin({ size = 1 }: { size?: number }) {
  return (
    <g transform={`scale(${size})`}>
      <circle r={15} className="office-ping fill-[#E5383B]" opacity={0.35} />
      <ellipse rx={9} ry={3.5} className="fill-navy-950" opacity={0.35} />
      <path
        d="M0 0 C-15 -19 -19 -28 -19 -38 A19 19 0 1 1 19 -38 C19 -28 15 -19 0 0Z"
        className="fill-[#E5383B] stroke-white"
        strokeWidth={3}
      />
      <circle cy={-38} r={7.5} className="fill-white" />
    </g>
  );
}
