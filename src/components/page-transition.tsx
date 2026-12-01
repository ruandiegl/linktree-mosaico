import {
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useOutlet } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Loading } from "@/components/common";

gsap.registerPlugin(useGSAP);

function Ready({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useGSAP(
    () => {
      if (!reduced)
        gsap.fromTo(
          root.current,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.22,
            ease: "power2.out",
            clearProps: "opacity,transform",
          },
        );
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );
  return <div ref={root}>{children}</div>;
}

// Key this boundary by account so authorization changes never retain an outgoing private page.
export function PageTransition() {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const [displayed, setDisplayed] = useState(pathname);
  const previous = useRef(outlet);
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const current = displayed === pathname;
  useLayoutEffect(() => {
    if (current) previous.current = outlet;
  }, [current, outlet]);
  useGSAP(
    () => {
      if (current) return;
      if (reduced) {
        setDisplayed(pathname);
        return;
      }
      const target = root.current;
      if (!target) return;
      gsap.to(target, {
        opacity: 0,
        y: -6,
        duration: 0.12,
        ease: "power1.in",
        onComplete: () => {
          if (target.isConnected) {
            setDisplayed(pathname);
            document.getElementById("main")?.focus({ preventScroll: true });
            window.scrollTo({ top: 0 });
          }
        },
      });
    },
    {
      scope: root,
      dependencies: [pathname, displayed, reduced],
      revertOnUpdate: true,
    },
  );
  return (
    <div
      ref={root}
      inert={!current || undefined}
      className="route-content"
      data-route-home={displayed === "/"}
    >
      <Suspense fallback={<Loading />}>
        <Ready key={displayed}>{current ? outlet : previous.current}</Ready>
      </Suspense>
    </div>
  );
}

export function EditTransition({
  editing,
  children,
}: {
  editing: boolean;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const previousMode = useRef(editing);
  const reduced = useReducedMotion();
  useGSAP(
    () => {
      const target = root.current;
      if (!target) return;
      const changed = previousMode.current !== editing;
      previousMode.current = editing;
      if (reduced || !changed) {
        gsap.set(target, {
          height: editing ? "auto" : 0,
          opacity: editing ? 1 : 0,
        });
        return;
      }
      gsap.fromTo(
        target,
        { height: editing ? 0 : "auto", opacity: editing ? 0 : 1 },
        {
          height: editing ? "auto" : 0,
          opacity: editing ? 1 : 0,
          duration: 0.22,
          ease: "power2.inOut",
        },
      );
    },
    { scope: root, dependencies: [editing, reduced], revertOnUpdate: true },
  );
  return (
    <div
      ref={root}
      className="edit-tools-transition"
      inert={!editing || undefined}
      aria-hidden={!editing}
    >
      {children}
    </div>
  );
}
