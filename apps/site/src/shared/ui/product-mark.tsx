const PIECES = [
  { hue: 'blue', shape: 'rounded-[30%]' },
  { hue: 'rust', shape: 'rounded-full' },
  { hue: 'pine', shape: 'rounded-[50%_50%_50%_14%]' },
  { hue: 'plum', shape: 'rounded-[14%_50%_14%_50%]' },
];

export function ProductMark() {
  return (
    <span aria-hidden="true" className="grid size-6 shrink-0 grid-cols-2 gap-[2px]">
      {PIECES.map(({ hue, shape }) => (
        <span key={hue} data-hue={hue} className={`bg-primary ${shape}`} />
      ))}
    </span>
  );
}
