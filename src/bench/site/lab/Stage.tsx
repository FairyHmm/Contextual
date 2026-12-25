import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

// The 1280x720 stage. It is scaled down to fit while previewing, and always
// shown at 1:1 while measuring: a scaled iframe is rasterised differently, so
// its timings would not match the harness.

export const STAGE_W = 1280;
export const STAGE_H = 720;

export interface StageProps {
  frameRef: RefObject<HTMLIFrameElement | null>;
  previewUrl: string;
  measuring: boolean;
}

export function Stage(props: StageProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(STAGE_W);

  useEffect(() => {
    const el = box.current;
    if (el === null) return undefined;
    const watch = new ResizeObserver(() => {
      setWidth(el.clientWidth);
    });
    watch.observe(el);
    return () => {
      watch.disconnect();
    };
  }, []);

  useEffect(() => {
    const frame = props.frameRef.current;
    if (frame !== null && !props.measuring) frame.src = props.previewUrl;
  }, [props.previewUrl, props.measuring]);

  const scale = props.measuring ? 1 : Math.min(1, width / STAGE_W);
  return (
    <div ref={box} class="stagebox" style={{ height: `${STAGE_H * scale}px` }}>
      <iframe
        ref={props.frameRef}
        title="stage"
        width={STAGE_W}
        height={STAGE_H}
        style={{ transform: `scale(${scale})` }}
      />
    </div>
  );
}
