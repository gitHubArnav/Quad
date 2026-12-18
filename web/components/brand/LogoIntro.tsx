import { QuadMark } from "@/components/brand/QuadMark";

/** Full-page brand reveal on each fresh document load. */
export function LogoIntro() {
  return (
    <div className="quad-intro" aria-hidden="true">
      <div className="quad-intro-lockup">
        <div className="quad-intro-mark">
          <QuadMark size={240} title={null} />
          <span className="quad-intro-mask" />
          <span className="quad-intro-eye" />
        </div>
        <span className="quad-intro-word">quad</span>
      </div>
    </div>
  );
}
