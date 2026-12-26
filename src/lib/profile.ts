import { z } from "zod";

export const profileDetails = z.object({
  name: z.string().trim().min(1,"errors.name").max(100,"errors.name"),
  phone: z.string().trim().max(32,"badPhone")
    .transform(value => value.replace(/[ ()-]/g, ""))
    .refine(value => !value || /^\+?[0-9]{7,15}$/.test(value), "badPhone"),
});