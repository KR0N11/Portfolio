import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Nothing here" };

/* A wrong turn: one notice and the way back. */
export default function NotFound() {
  return (
    <main className="lost">
      <div className="lost-note">
        <h1>
          Out of order <span lang="ja">· 故障中</span>
        </h1>
        <p>There&rsquo;s nothing at this address.</p>
        <Link href="/">Back to the machine</Link>
      </div>
    </main>
  );
}
