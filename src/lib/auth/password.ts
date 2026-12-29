/**
 * Password strength (Phase 2 rule 6). A small, dependency-free estimator: length and
 * variety build the score; common passwords, personal details, repeats and keyboard
 * or alphabet runs pull it down. The same function runs in the meter (client) and in
 * the Zod schema (server), so the server never accepts what the meter calls weak.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

// The most common passwords seen in breach lists, plus local favourites.
const COMMON = new Set(
  `password password1 password123 passw0rd p@ssw0rd 123456 1234567 12345678 123456789 1234567890 0123456789
  qwerty qwerty123 qwertyuiop asdfgh asdfghjkl zxcvbnm 111111 000000 123123 abc123 abcd1234 iloveyou admin
  admin123 welcome welcome1 letmein monkey dragon football baseball sunshine princess master shadow
  superman trustno1 changeme secret nigeria nigeria123 lagos lagos123 abuja ghana accra jesus jesus123
  godisgood blessed blessing chelsea arsenal manutd liverpool 08012345678 07012345678`.split(/\s+/),
);

const RUNS = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "asdfghjkl", "zxcvbnm"];

export type PasswordStrength = {
  /** 0 very weak … 4 strong */
  score: 0 | 1 | 2 | 3 | 4;
  label: "Very weak" | "Weak" | "Fair" | "Good" | "Strong";
  /** Short, actionable tips, most useful first. */
  feedback: string[];
  acceptable: boolean;
};

const LABELS = ["Very weak", "Weak", "Fair", "Good", "Strong"] as const;

function hasRun(pw: string, len = 4): boolean {
  const s = pw.toLowerCase();
  for (const run of RUNS) {
    for (let i = 0; i + len <= run.length; i++) {
      const piece = run.slice(i, i + len);
      if (s.includes(piece) || s.includes([...piece].reverse().join(""))) return true;
    }
  }
  return false;
}

/** Personal words worth refusing: email local part, name parts, the brand. */
function personalTokens(context: string[]): string[] {
  return context
    .flatMap((c) => c.toLowerCase().split(/[@\s._\-+]+/))
    .concat(["jms", "jmslogistics"])
    .filter((t) => t.length >= 3);
}

export function passwordStrength(password: string, context: string[] = []): PasswordStrength {
  const pw = password ?? "";
  const lower = pw.toLowerCase();
  const feedback: string[] = [];
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  const unique = new Set(pw).size;

  let points = 0;
  if (pw.length >= PASSWORD_MIN_LENGTH) points += 1;
  if (pw.length >= 12) points += 1;
  if (pw.length >= 16) points += 1;
  if (classes >= 3) points += 1;
  if (classes === 4 || pw.length >= 20) points += 1;

  if (pw.length < PASSWORD_MIN_LENGTH) feedback.push(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
  const stripped = lower.replace(/[^a-z0-9]/g, "");
  const base = stripped.replace(/\d+$/, "");
  if (COMMON.has(lower) || COMMON.has(stripped) || COMMON.has(base)) {
    points = 0;
    feedback.unshift("This is a very common password. Choose something unique.");
  }
  const personal = personalTokens(context).find((t) => lower.includes(t));
  if (personal) {
    points = Math.min(points, 1);
    feedback.push("Don't use your name, email or the company name.");
  }
  if (/(.)\1{2,}/.test(pw)) {
    points -= 1;
    feedback.push("Avoid repeated characters like “aaa”.");
  }
  if (hasRun(pw)) {
    points -= 1;
    feedback.push("Avoid sequences like “1234” or “qwerty”.");
  }
  if (unique < 5 && pw.length > 0) points = Math.min(points, 1);
  if (classes < 3 && pw.length < 16)
    feedback.push("Mix upper and lower case, numbers and symbols, or use a longer passphrase.");

  const score = Math.max(0, Math.min(4, points)) as PasswordStrength["score"];
  return {
    score,
    label: LABELS[score],
    feedback: [...new Set(feedback)].slice(0, 3),
    acceptable: score >= 3 && pw.length >= PASSWORD_MIN_LENGTH && pw.length <= PASSWORD_MAX_LENGTH,
  };
}
