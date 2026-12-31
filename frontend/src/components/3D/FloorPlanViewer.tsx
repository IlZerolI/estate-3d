type PlanRoom = {
  id: string;
  name: string;
  type: string;
  width_m?: number | null;
  depth_m?: number | null;
  area_m2?: number | null;
};

type FloorPlan = {
  width: number;
  height: number;
  rooms: Array<{ id: string; x: number; y: number; width: number; height: number }>;
};

export function FloorPlanViewer({
  rooms,
  floorPlan,
  activeId,
  onSelect,
}: {
  rooms: PlanRoom[];
  floorPlan: FloorPlan | null;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  if (!floorPlan || floorPlan.rooms.length === 0) {
    return (
      <div className="rounded-md border border-line bg-white/70 p-6">
        <p className="font-semibold">Plan nije dostupan</p>
        <p className="mt-2 text-sm text-stone">
          Ovaj oglas nema geometriju plana u metapodacima modela. Možete pogledati popis soba ispod.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {rooms.map((room) => (
            <li key={room.id} className="flex items-center justify-between border-b border-line/70 py-2 last:border-0">
              <span>{room.name}</span>
              <span className="text-stone">
                {room.width_m && room.depth_m ? `${room.width_m} × ${room.depth_m} m` : "—"}
                {room.area_m2 ? ` · ${room.area_m2} m²` : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const maxX = Math.max(...floorPlan.rooms.map((room) => room.x + room.width), floorPlan.width);
  const maxY = Math.max(...floorPlan.rooms.map((room) => room.y + room.height), floorPlan.height);
  const scale = 42;
  const width = maxX * scale;
  const height = maxY * scale;

  return (
    <div className="overflow-auto rounded-md border border-line bg-white p-4">
      <svg width={Math.min(width, 900)} height={Math.min(height, 620)} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Interaktivan plan stanova">
        <rect x={0} y={0} width={maxX * scale} height={maxY * scale} fill="#f4efe6" stroke="#1c1b19" strokeWidth={2} />
        {floorPlan.rooms.map((cell) => {
          const room = rooms.find((item) => item.id === cell.id);
          const active = cell.id === activeId;
          return (
            <g key={cell.id}>
              <rect
                x={cell.x * scale}
                y={cell.y * scale}
                width={cell.width * scale}
                height={cell.height * scale}
                fill={active ? "#9a7b4f" : room?.type === "kitchen" ? "#e8dfd0" : room?.type === "bathroom" ? "#dbe2e0" : "#efe7da"}
                stroke={active ? "#1c1b19" : "#b9ad9b"}
                strokeWidth={active ? 3 : 1.5}
                style={{ cursor: "pointer" }}
                onClick={() => onSelect(cell.id)}
              />
              <text x={cell.x * scale + cell.width * scale / 2} y={cell.y * scale + cell.height * scale / 2 - 6} textAnchor="middle" fontSize={12} fill={active ? "#fffaf2" : "#2a2824"} fontFamily="Inter, sans-serif">
                {room?.name ?? cell.id}
              </text>
              <text x={cell.x * scale + cell.width * scale / 2} y={cell.y * scale + cell.height * scale / 2 + 12} textAnchor="middle" fontSize={10} fill={active ? "#fffaf2" : "#6f6a61"} fontFamily="Inter, sans-serif">
                {room?.width_m && room?.depth_m ? `${room.width_m} × ${room.depth_m} m` : `${cell.width} × ${cell.height} m`}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-3 text-xs text-stone">Kliknite na sobu za detalje. Dimenzije iz metapodataka modela.</p>
    </div>
  );
}