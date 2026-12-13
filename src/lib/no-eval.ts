import { z } from "zod";

// The app's security policy forbids eval; tell zod not to try it. Imported before anything else
// so it runs before any schema is built.
z.config({ jitless: true });
