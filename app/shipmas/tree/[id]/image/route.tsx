import { ImageResponse } from "next/og";
import art from "../../../share-art.json";
import { getSharedTree } from "../shared-tree";

const { px, top } = art.preview;
const [width, height] = art.cell.map((side) => side * px);

// The picture in link previews: the member's own tree, built from the share art.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const tree = await getSharedTree((await params).id);
  if (!tree) return new Response("Not found", { status: 404 });

  const share = `${new URL(request.url).origin}/shipmas/share`;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
        <img src={`${share}/preview-tree.png`} width={1200} height={630} />
        {tree.gifts.map(({ run, ornament }) => {
          const [x, y] = art.at[run - 1];
          return (
            <div
              key={run}
              style={{ display: "flex", position: "absolute", overflow: "hidden", left: x * px, top: (y - top) * px, width, height }}
            >
              <img
                src={`${share}/preview-run-${run}.png`}
                width={width * art.kinds.length}
                height={height}
                style={{ position: "absolute", top: 0, left: -art.kinds.indexOf(ornament) * width }}
              />
            </div>
          );
        })}
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300" } },
  );
}
