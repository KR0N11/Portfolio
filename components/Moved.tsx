/*
  The old site had /road/, /works/ and /profile/. Search engines still send
  people there, and a static host can't answer with a real redirect, so each
  old address is a tiny page that sends the browser on (meta refresh, with a
  plain link for anyone it doesn't move).
*/
import Link from "next/link";

export default function Moved({ to }: { to: string }) {
  return (
    <main className="lost">
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <link rel="canonical" href={`https://pingchunlui.ca${to.split("#")[0]}`} />
      <div className="lost-note">
        <h1>This page moved</h1>
        <p>Everything is on the machine now.</p>
        <Link href={to}>Go to the machine</Link>
      </div>
    </main>
  );
}
