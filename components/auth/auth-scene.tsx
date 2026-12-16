import type { Role } from "@/lib/mock-auth";

import { Agreement, BuyHouse, PropertyAgreement, SweetHome } from "./auth-art";

/*
 * Two illustrations either side of the sign-in card, standing on one faint horizon level with the
 * card's bottom edge (auth-art.tsx). What they show follows the role being signed in to: choosing a
 * home and moving in for borrowers, the handshake and the signed deed for brokers.
 *
 * Kept quiet on purpose: they rise onto the horizon once, a little smoke drifts, a deed floats. Hover
 * a house and its lights come on; sign in and every window lights up, one after another. Shown only
 * where there's room beside the card (see .auth-illo in globals.css).
 */

export function AuthScene({ role }: { role: Role }) {
  const broker = role === "broker";
  return (
    <div aria-hidden="true" className="auth-scene">
      <span className="auth-horizon" />
      <div className="auth-illo auth-illo-left">
        <div className="illo-rise" style={{ animationDelay: "520ms" }}>
          <div className="illo-stack">
            <div className="illo-swap" data-show={!broker}>
              <BuyHouse className="illo illo-buy-house" />
            </div>
            <div className="illo-swap" data-show={broker}>
              <Agreement className="illo illo-agreement" />
            </div>
          </div>
        </div>
      </div>
      <div className="auth-illo auth-illo-right">
        <div className="illo-rise" style={{ animationDelay: "640ms" }}>
          <div className="illo-stack">
            <div className="illo-swap" data-show={!broker}>
              <SweetHome className="illo illo-sweet-home" />
            </div>
            <div className="illo-swap" data-show={broker}>
              <PropertyAgreement className="illo illo-property" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
