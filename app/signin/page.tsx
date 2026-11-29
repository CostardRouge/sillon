import { redirect } from "next/navigation";
import { SesameButton } from "@/components/SesameButton";
import { sesameSettings } from "@/lib/sesame";
import { isSesameError, SESAME_ERRORS } from "@/lib/sesameErrors";
import { safeNext } from "@/lib/sesameGate";

// The one page between Sillon and Sésame (the house's pattern A, Sésame's
// docs/sign-in-button.md): a visit goes straight to Sésame (proxy.ts), and
// only a round trip that came back badly lands here, saying why under the
// house's « Sign in with Sésame », which starts it again. Outside the gate
// (gatePublic), so it shows nothing of anyone's library.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ sesame?: string; next?: string }> };

export default async function SigninPage({ searchParams }: Props) {
  const { sesame, next } = await searchParams;
  // No Sésame on this instance: there is no gate, so nothing to say here.
  if (!sesameSettings()) redirect("/");
  const target = safeNext(next ?? null);
  return (
    <div className="center-screen">
      <div className="card signin">
        <span className="mark" aria-hidden="true" />
        <h1>sillon</h1>
        <p className="catch">Your records, day by day.</p>
        {isSesameError(sesame) ? (
          <p className="err" role="alert">
            {SESAME_ERRORS[sesame]}
          </p>
        ) : (
          <p>This instance opens through Sésame, then your own Spotify account.</p>
        )}
        <SesameButton href={`/api/auth/sesame/login?next=${encodeURIComponent(target)}`} size="lg" wide />
      </div>
    </div>
  );
}
