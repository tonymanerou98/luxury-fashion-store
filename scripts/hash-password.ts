// Usage: npm run admin:hash -- "ditt-sterke-passord"
import { hashPassword } from "../src/lib/password";

const password = process.argv[2];
if (!password || password.length < 10) {
  console.error("Oppgi et passord på minst 10 tegn: npm run admin:hash -- \"passord\"");
  process.exit(1);
}
console.log(`ADMIN_PASSWORD_HASH=${hashPassword(password)}`);
